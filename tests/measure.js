// 자동 플레이 측정: node tests/measure.js [판 수=40] [최대 분기=40] [봇=random|focus]
// 끝(파산·해임·상장·매각·생존), 1조 도달, 장면 반복을 잰다.
// '20분'은 첫 24주(임원 회의 6번 + 직접 고른 주 18번, 선택 화면 약 40개)로 본다(추정: 한 화면 25~30초).
// focus 봇은 사람처럼 네 곳(공장·은행·투자사·연구소)만 돈다.
const CEO = require('./load.js'); const B = require('./bots.js');
const N = +process.argv[2] || 40, MAXQ = +process.argv[3] || 40, POL = process.argv[4] || 'random';
const out = { ends: {}, cap1jo: 0, listed: 0, boardFail: 0, boardVotes: 0, events: 0, weeks: 0 };
const agg = { shows: 0, distinct: 0, textRep: 0, rep: {}, allShows: 0, allDistinct: 0 };
for (let i = 1; i <= N; i++) {
  B.setTestSeed(i * 31337);
  const seen = [];
  const r = B.play(5000 + i, POL, MAXQ, null, (S, view) => seen.push({ w: S.week, id: view.id, text: view.text, kind: view.kind }));
  const S = r.S; const k = S.over ? S.over.kind : 'alive';
  if (S.idx && S.hist.q.length >= 36) { (out.cpi = out.cpi || []).push(S.idx.cpi); (out.mat = out.mat || []).push(S.idx.mat); }
  out.ends[k] = (out.ends[k] || 0) + 1;
  if ((S.peak || 0) >= 1000000) out.cap1jo++;
  if (r.stats.listed) out.listed++;
  out.boardFail += r.stats.boardFail || 0; out.boardVotes += r.stats.boardVotes || 0;
  for (const x of r.stats.boardLog || []) {
    const key = (x.em ? '긴급' : '정기') + (x.pass ? '통과' : '부결'); out.bd = out.bd || {}; out.bd[key] = (out.bd[key] || 0) + 1;
    if (!x.pass && !x.em && x.w <= 48) out.firstYearFail = (out.firstYearFail || 0) + 1;
    out.scs = out.scs || []; out.scs.push(x.sc);
  }
  out.events += seen.filter((x) => x.kind === 'event').length; out.weeks += S.week;
  const early = seen.filter((x) => x.w < 24);
  agg.shows += early.length; agg.distinct += new Set(early.map((x) => x.id)).size;
  const tx = new Set();
  for (const x of early) { if (tx.has(x.text)) { agg.textRep++; agg.rep[x.kind] = (agg.rep[x.kind] || 0) + 1; } tx.add(x.text); }
  for (const x of seen) if (/^ch_/.test(x.id)) { out.chains = out.chains || {}; out.chains[x.id] = (out.chains[x.id] || 0) + 1; }
  agg.allShows += seen.length; agg.allDistinct += new Set(seen.map((x) => x.id)).size;
}
const f = (x) => (x / N).toFixed(1);
console.log(`봇 ${POL}, 판 ${N}, 최대 ${MAXQ}분기`);
console.log('끝', JSON.stringify(out.ends), '· 1조 도달', out.cap1jo, '· 상장한 판', out.listed, '· 재신임 표결', out.boardVotes, '부결', out.boardFail);
if (out.bd) { const s = out.scs.slice().sort((a, b) => a - b); console.log('표결 내역', JSON.stringify(out.bd), '· 첫 해 정기 표결 부결', out.firstYearFail || 0, '· 평가 점수 25/50/75%', s[Math.floor(s.length * 0.25)], s[Math.floor(s.length * 0.5)], s[Math.floor(s.length * 0.75)]); }
if (out.cpi) { const p = (a) => { a = a.slice().sort((x, y) => x - y); return [a[0], a[Math.floor(a.length / 2)], a[a.length - 1]].map((x) => '+' + ((x - 1) * 100).toFixed(0) + '%').join(' / '); }; console.log('36분기 넘게 간 판의 끝 물가(최소/중앙/최대)', p(out.cpi), '· 원자재', p(out.mat), '(' + out.cpi.length + '판)'); }
console.log('급한 보고 연', (out.events / out.weeks * 48).toFixed(1), '회');
console.log(`첫 24주: 본 장면 ${f(agg.shows)}개, 서로 다른 장면 ${f(agg.distinct)}종, 같은 글 다시 본 횟수 ${f(agg.textRep)} (종류별 ${JSON.stringify(agg.rep)})`);
if (out.chains) console.log('이어지는 사건: 나온 줄기', Object.keys(out.chains).length, '종, 판당', (Object.values(out.chains).reduce((a, b) => a + b, 0) / N).toFixed(1), '번');
console.log(`한 판 전체: 본 장면 ${f(agg.allShows)}개, 서로 다른 장면 ${f(agg.allDistinct)}종`);
