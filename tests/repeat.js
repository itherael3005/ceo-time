// 반복 재기: node tests/repeat.js <앱 폴더> [판 수=20] [분기=40] [--json]
// 씨앗은 compare.js 와 같다(게임 5000+i, 봇 난수 i*31337). 봇 두 가지: random(아무 데나), focus(네 곳만 도는 사람 흉내).
// '글' = 화면에 뜬 장면 대사(숫자는 # 로 바꿔 같은 글로 셈). '8주 안 재등장' = 같은 글이 직전에 나온 지 8주 이내에 또 뜸.
// '사건·일정' = 급한 보고 + 장소(일정) 장면 + 장소의 '별일 없음'.
const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const N = +process.argv[3] || 20, MAXQ = +process.argv[4] || 40;
const JSONOUT = process.argv.includes('--json');
const CEO = require(path.join(root, 'tests', 'load.js'));
const B = require(path.join(root, 'tests', 'bots.js'));

const norm = (t) => t.replace(/\d[\d,.]*/g, '#');
const MAIN = new Set(['event', 'place']);

function run(policy) {
  const tot = { games: 0, weeks: 0, main: 0, main8: 0, other: 0, other8: 0, all48: 0, years: {}, end: {} };
  const by = new Map(); // 글 → {id, kind, text, sum, max, near}
  for (let i = 1; i <= N; i++) {
    B.setTestSeed(i * 31337);
    const last = new Map(), cnt = new Map();
    const x = B.play(5000 + i, policy, MAXQ, null, (S, view) => {
      const key = norm(view.text), main = MAIN.has(view.kind), prev = last.get(key);
      const near = prev !== undefined && S.week - prev <= 8;
      last.set(key, S.week);
      if (prev !== undefined && S.week - prev <= 48) tot.all48++;
      cnt.set(key, (cnt.get(key) || 0) + 1);
      let r = by.get(key);
      if (!r) by.set(key, r = { id: view.id || view.kind, kind: view.kind, text: view.text, sum: 0, max: 0, near: 0 });
      r.sum++;
      if (near) r.near++;
      if (main) {
        tot.main++; if (near) tot.main8++;
        const y = Math.floor(S.week / 48) + 1;
        const Y = tot.years[y] || (tot.years[y] = { all: 0, fresh: 0 });
        Y.all++; if (prev === undefined) Y.fresh++;
      } else { tot.other++; if (near) tot.other8++; }
    });
    for (const [k, c] of cnt) { const r = by.get(k); r.max = Math.max(r.max, c); }
    tot.games++; tot.weeks += x.S.week;
    const k = x.S.over ? x.S.over.kind : 'alive';
    tot.end[k] = (tot.end[k] || 0) + 1;
  }
  tot.distinct = by.size;
  tot.top = [...by.values()].filter((r) => MAIN.has(r.kind)).sort((a, b) => b.sum - a.sum).slice(0, 10);
  tot.topAll = [...by.values()].sort((a, b) => b.sum - a.sum).slice(0, 10);
  tot.topNear = [...by.values()].filter((r) => r.near).sort((a, b) => b.near - a.near).slice(0, 10);
  return tot;
}

const out = {};
for (const p of ['random', 'focus']) out[p] = run(p);
if (JSONOUT) { console.log(JSON.stringify(out, null, 1)); }
else for (const p of Object.keys(out)) {
  const t = out[p];
  console.log(`\n=== ${p} 봇 · ${t.games}판 · 최대 ${MAXQ}분기 · 평균 ${(t.weeks / t.games).toFixed(0)}주 · 끝 ${JSON.stringify(t.end)}`);
  console.log(`① 8주 안 재등장: 사건·일정 ${t.main8}회 / ${t.main}장면 (${(t.main8 / t.main * 100).toFixed(1)}%) · 그 밖(회의·예고·투자 등) ${t.other8}회 / ${t.other}장면`);
  console.log('② 가장 자주 나온 사건·일정 글 10개 (20판 합 / 판당 평균 / 한 판 최대)');
  t.top.forEach((r, n) => console.log(`  ${n + 1}. ${r.sum} / ${(r.sum / t.games).toFixed(1)} / ${r.max}  [${r.kind}:${r.id}] ${r.text.slice(0, 50)}`));
  console.log('②-2 모든 장면(임원 회의·예고 포함) 가장 자주 나온 글 10개 (20판 합 / 판당 평균 / 한 판 최대)');
  t.topAll.forEach((r, n) => console.log(`  ${n + 1}. ${r.sum} / ${(r.sum / t.games).toFixed(1)} / ${r.max}  [${r.kind}:${r.id}] ${r.text.slice(0, 50)}`));
  console.log(`⑤ 1년(48주) 안에 같은 글이 다시 뜬 횟수(모든 장면) ${t.all48}회 / ${t.main + t.other}장면 (${(t.all48 / (t.main + t.other) * 100).toFixed(1)}%)`);
  console.log('③ 연도별 처음 보는 사건·일정 글 비율');
  console.log('  ' + Object.keys(t.years).map((y) => `${y}년 ${(t.years[y].fresh / t.years[y].all * 100).toFixed(0)}%(${t.years[y].fresh}/${t.years[y].all})`).join(' · '));
  console.log('④ 8주 안에 다시 뜬 글 상위(모든 장면)');
  t.topNear.forEach((r, n) => console.log(`  ${n + 1}. ${r.near}회  [${r.kind}:${r.id}] ${r.text.slice(0, 50)}`));
  console.log(`서로 다른 글 ${t.distinct}개`);
}
