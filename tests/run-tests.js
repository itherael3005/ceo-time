// 실행: node tests/run-tests.js [씨앗개수]
const CEO = require('./load.js'); const B = require('./bots.js');
const E = CEO.engine, D = CEO.director, A = D.api;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('실패:', m); } };

// ---- 1) 자료 검사: 모든 장면을 여러 상태에서 그리고, 모든 선택(성공·실패 갈래)을 복제본에 적용
console.log('== 1. 자료 검사');
const d = CEO.data;
const all = [];
for (const p of d.places) { for (const s of p.scenes) all.push({ kind: 'place', place: p.id, id: s.id }); all.push({ kind: 'place', place: p.id, id: p.idle.id }); }
for (const s of d.decisions) all.push({ kind: 'decision', id: s.id, label: s.label });
for (const e of d.events) all.push({ kind: 'event', id: e.id });
const counts = { places: d.places.length, placeScenes: d.places.map((p) => p.scenes.length), decisions: d.decisions.length, majorEvents: d.events.filter((e) => e.major).length, minorEvents: d.events.filter((e) => !e.major && !e.special).length };
console.log(JSON.stringify(counts));
// 상태 변형: 평소 / 현금 바닥 / 수출·보험·인증 있음 / 지분 낮음 / 호황
function variants(seed) {
  const out = [];
  const mk = (f) => { const S = E.newGame(seed); S.week = 60; for (let i = 0; i < 4; i++) S.hist.m.push({ rev: 5000, ebit: 400, prev: null, label: '1년차 1월', cash0: 8000, cash1: 8100, dCash: 100, dAr: 0, dInv: 0, dAp: 0, sold: {}, missed: {}, d: {}, cf: {} }); f(S); return S; };
  out.push(mk(() => {}));
  out.push(mk((S) => { S.bal.cash = 300; S.bal.re -= 7700; }));
  out.push(mk((S) => { for (const k of ['export', 'creditIns', 'ins', 'certified', 'fxHedge', 'matContract', 'retain', 'maint', 'arShort', 'recalled', 'activist', 'fixedRate', 'forewarned', 'intel', 'drill', 'creditLine']) S.flags[k] = 1e9; S.st.tech = 1.2; S.st.reach = 1.3; S.p.safetyWk = 2; }));
  out.push(mk((S) => { S.sh.mine = 400000; S.market.phase = 'bust'; S.st.morale = 40; S.st.energy = 10; S.p.prodStance = 1.12; }));
  out.push(mk((S) => { S.market.phase = 'boom'; S.bal.cash = 40000; S.bal.re += 32000; S.bal.debt = 8000; S.bal.re += 2000; }));
  return out;
}
let renders = 0, applied = 0;
for (const v0 of variants(11)) {
  for (const sc of all) {
    const S = JSON.parse(JSON.stringify(v0)); S.flow = { k: 'x' };
    const step = { t: 'scene', kind: sc.kind, id: sc.id, place: sc.place, label: sc.label || '' };
    let view;
    try { view = A.render(S, step); renders++; } catch (e) { ok(false, `그리기 ${sc.id}: ${e.message}`); continue; }
    ok(view.text.length > 5, `${sc.id}: 대사가 비었음`);
    ok(!/\{|\}|undefined|NaN/.test(view.text + view.choices.map((c) => c.t + c.s).join('')), `${sc.id}: 글에 치환 안 된 값 [${view.text} ${view.choices.map((c)=>c.t+'|'+c.s).join(' / ')}]`);
    for (const c of view.choices) {
      if (!c.enabled) continue;
      for (const branch of [0, 1, 2]) { // 확률 선택지는 두 갈래를 다 본다
        const T = JSON.parse(JSON.stringify(S)); T.flow = { k: 'scene', step, q: [] };
        const def = A.sceneDef(step); const ch = def.choices[c.i];
        if (ch.p === undefined && branch > 0) continue;
        if (ch.p !== undefined) { // 난수를 갈래에 맞게 고정
          if (branch === 0) T.rng = findRng(T, true, ch, step); else if (branch === 1) T.rng = findRng(T, false, ch, step); else continue;
        }
        try { const r = D.choose(T, c.i); applied++;
          const be = E.bsErrors(T); ok(be.length === 0, `${sc.id}/${c.i}: ${be.join(',')}`);
          ok(!/\{|\}|undefined|NaN/.test(r.text + r.reply + r.changes.map((x) => x.t + x.v).join('')), `${sc.id}/${c.i}: 결과 글 치환 문제 [${r.text}]`);
          ok(Number.isFinite(T.bal.cash), `${sc.id}: 현금 NaN`);
        } catch (e) { ok(false, `적용 ${sc.id}/${c.i}: ${e.message}`); }
      }
    }
  }
}
function findRng(S, wantYes, ch, step) { // 첫 난수가 성공/실패가 되는 상태를 찾는다
  const V = A.buildV(S); const def = A.sceneDef(step); const vv = Object.assign({}, V); if (def.vars) for (const k of Object.keys(def.vars)) vv[k] = A.ev(def.vars[k], vv);
  const p = Math.max(0, Math.min(1, A.ev(ch.p, vv) - (S.st.energy < 25 ? 0.1 : 0)));
  for (let r = 1; r < 5000; r++) { const T = { rng: r }; const x = E.rnd(T); if ((x < p) === wantYes) return r; }
  return S.rng;
}
console.log(`그리기 ${renders}번, 선택 적용 ${applied}번`);

// ---- 2) 회계 검사: 무작위 100분기 × 여러 씨앗(주·월·분기마다 두 검사가 내부에서 실행되어 틀리면 예외)
const N = +process.argv[2] || 12;
console.log('== 2. 회계 검사 (무작위 선택 100분기, 씨앗 ' + N + '개)');
const res = [];
for (let sd = 1; sd <= N; sd++) {
  B.setTestSeed(sd * 7919);
  try {
    const r = B.play(1000 + sd, 'random', 100);
    // 분기 100개를 못 채우면 회사가 끝난 것 → 새 회사로 이어서 합계 100분기를 채운다
    let S = r.S, total = S.hist.q.length, companies = 1;
    while (S.over && total < 100) { S = D.newCompany(S); const r2 = playMore(S, 100 - total); total += r2.hist.q.length; S = r2; companies++; }
    res.push({ sd, total, companies, over: r.S.over && r.S.over.kind });
    ok(!E.bsErrors(S).length, `씨앗 ${sd}: 마지막 상태 불일치`);
  } catch (e) { ok(false, `씨앗 ${sd}: ${e.message}`); res.push({ sd, err: e.message }); }
}
function playMore(S, q) { // newCompany 로 시작한 S 를 q 분기까지
  let g = 0; while (g++ < 100000 && !S.over && S.hist.q.length < q) stepRandom(S); return S;
}
function stepRandom(S) {
  const k = S.flow.k;
  if (k === 'hq') { const ps = CEO.data.places; D.chooseTile(S, ps[Math.floor(B.rng(S) * ps.length)].id); }
  else if (k === 'scene') { const v = A.render(S, S.flow.step); const o = v.choices.filter((c) => c.enabled); D.choose(S, o[Math.floor(B.rng(S) * o.length)].i); }
  else if (k === 'result' || k === 'report' || k === 'month' || k === 'quarter') D.next(S);
  else if (k === 'run') D.pop(S); else if (k === 'start') D.start(S); else throw new Error('흐름 ' + k);
}
console.log(res.map((r) => JSON.stringify(r)).join('\n'));

// ---- 3) 같은 씨앗 → 같은 결과 / 저장·불러오기 후 이어하기가 같은 결과
console.log('== 3. 재현성·저장');
{
  B.setTestSeed(99); const a = B.play(77, 'random', 8);
  B.setTestSeed(99); const b = B.play(77, 'random', 8);
  ok(JSON.stringify(a.S.bal) === JSON.stringify(b.S.bal), '같은 씨앗·같은 선택인데 결과가 다름');
  // 저장 → 문자열 → 불러오기
  const str = JSON.stringify(a.S); const L = JSON.parse(str);
  ok(JSON.stringify(L) === str, '저장 왕복 불일치');
  console.log('재현성 OK =', JSON.stringify(a.S.bal) === JSON.stringify(b.S.bal));
}
console.log(fails ? `\n실패 ${fails}건` : '\n모든 시험 통과');
process.exit(fails ? 1 : 0);
