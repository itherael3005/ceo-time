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
for (const id of ['board', 'board_em']) all.push({ kind: 'board', id });
const counts = { places: d.places.length, placeScenes: d.places.map((p) => p.scenes.length), decisions: d.decisions.length, majorEvents: d.events.filter((e) => e.major).length, minorEvents: d.events.filter((e) => !e.major && !e.special && !e.chain).length, chainEvents: d.events.filter((e) => e.chain).length, totalPlaceScenes: d.places.reduce((a, p) => a + p.scenes.length, 0) };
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
  // 상장사: 주가가 공모가 아래, 행동주의·노조 불만 등
  out.push(mk((S) => { S.sh.total *= 20; S.sh.mine *= 20; S.pub = { px0: 50000, open: 52000, px: 41000, prev: 42000, hi: 52000, lo: 40000, since: 40, demand: 300, uw: '대형 증권사' }; S.flags.unionAngry = 1e9; S.flags.rival = 1e9; S.p.staff = 1.2; S.lastUtil = 0.6; }));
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
        const def = A.sceneDef(step, S); const ch = def.choices[c.i];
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
  const V = A.buildV(S); const def = A.sceneDef(step, S); const vv = Object.assign({}, V); if (def.vars) for (const k of Object.keys(def.vars)) vv[k] = A.ev(def.vars[k], vv);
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
// ---- 4) 상장 절차·엔딩·상장 뒤 구간, 이사회 부결·매각 엔딩
console.log('== 4. 상장·엔딩');
const Cp = CEO.corp;
function bigCo(seed) { // 1조를 넘고 요건 6개를 채운 회사(시험용으로 실적 기록을 바꿔 넣음)
  const S = E.newGame(seed); D.start(S);
  S.qh = S.qh.map((q, i) => { const f = Math.pow(1.06, i); return { label: q.label, rev: Math.round(150000 * f), ebit: Math.round(26000 * f), pretax: Math.round(25000 * f), ni: Math.round(19500 * f) }; });
  E.post(S, [['cash', 60000], ['other', -60000]], 'othop'); // 장부를 지나 현금을 넣는다(검사가 맞게)
  return S;
}
function toHq(S, g) { g = g || 0; while (S.flow.k !== 'hq' && !S.over && g++ < 500) stepPick(S, 0); }
function stepPick(S, ci) {
  const k = S.flow.k;
  if (k === 'scene') { const v = A.render(S, S.flow.step); const o = v.choices.filter((c) => c.enabled); D.choose(S, (o[ci] || o[o.length - 1]).i); }
  else if (k === 'result' || k === 'report' || k === 'month' || k === 'quarter') D.next(S);
  else if (k === 'run') D.pop(S); else if (k === 'hq') D.chooseTile(S, 'rest');
}
for (const ci of [0, 1, 2]) {
  try {
    const S = bigCo(300 + ci);
    toHq(S);
    ok(Cp.canStart(S), `상장 ${ci}: 1조·요건 상태인데 상장 추진이 안 열림 (가치 ${E.valuation(S).value})`);
    const steps = [];
    for (let g = 0; g < 400 && !S.over; g++) {
      if (S.flow.k === 'hq') {
        if (Cp.tileOn(S)) {
          D.chooseTile(S, 'ipo'); steps.push(S.flow.step.id);
          const v = A.render(S, S.flow.step);
          ok(!/\{|\}|undefined|NaN/.test(v.text + v.choices.map((c) => c.t + c.s).join('')), `상장 장면 ${S.flow.step.id} 글 [${v.text} ${v.choices.map((c) => c.t + '|' + c.s).join(' / ')}]`);
          const o = v.choices.filter((c) => c.enabled); D.choose(S, (o[ci] || o[o.length - 1]).i);
          ok(!E.bsErrors(S).length, `상장 ${ci} ${steps[steps.length - 1]}: 장부 불일치`);
        } else D.chooseTile(S, 'rest');
      } else stepPick(S, 0);
    }
    ok(S.over && S.over.kind === 'ipo', `상장 ${ci}: 상장 엔딩이 안 나옴 (${S.over && S.over.kind}) 단계 ${steps.join(',')}`);
    ok(S.pub && S.pub.px > 0, `상장 ${ci}: 주가 없음`);
    const end = Cp.ending(S);
    console.log(`상장 ${ci}: 단계 ${steps.join('>')} · 공모가 ${S.pub.px0} 시초가 ${S.pub.open} · 시총 ${E.eok(E.mcap(S))} · 내 지분 ${(E.stake(S) * 100).toFixed(1)}% · 내 통장 ${E.eok(S.me.cash)} · 등급 ${end.grade}`);
    // 상장사로 계속: 12분기
    D.continueListed(S); ok(!S.over, '계속 뒤에도 끝 상태');
    const px0 = S.pub.px, q0 = S.hist.q.length, v0 = S.counters.board.votes;
    for (let g = 0; g < 100000 && !S.over && S.hist.q.length < q0 + 12; g++) stepRandom(S);
    ok(!E.bsErrors(S).length, `상장 ${ci}: 상장 뒤 장부 불일치`);
    ok(S.over || S.pub.px !== px0, `상장 ${ci}: 상장 뒤 주가가 안 움직임`);
    ok(S.over || S.counters.board.votes > v0, `상장 ${ci}: 상장 뒤 주주총회 표결이 없음`);
    console.log(`  상장 뒤 ${S.hist.q.length - q0}분기: 주가 ${px0} → ${S.pub.px}, 주총 표결 ${S.counters.board.votes - v0}회, 끝=${S.over ? S.over.kind : '계속'}`);
    // 상장사 장면 그리기(주주총회)
    if (!S.over) { const v = A.render(S, { kind: 'board', id: 'agm' }); ok(!/\{|\}|undefined|NaN/.test(v.text + v.choices.map((c) => c.s).join('')), '주주총회 글 [' + v.text + ']'); }
    const N2 = D.newCompany(S); ok(N2.history[N2.history.length - 1].listed, '연혁에 상장 기록 없음');
  } catch (e) { ok(false, `상장 ${ci}: ${e.stack}`); }
}
{ // 이사회 부결 → 해임 엔딩 → 새 회사
  const S = E.newGame(41); D.start(S); toHq(S);
  S.sh.mine = Math.round(S.sh.total * 0.2); S.qh.slice(-4).forEach((q) => { q.ni = -5000; q.rev = 1000; });
  S.board.due = 'emergency'; S.flow = { k: 'run', q: [{ t: 'endWeek' }] }; D.pop(S); toHq(S);
  ok(S.over && S.over.kind === 'fired', '지분 20%·적자 회사가 긴급 이사회를 통과함 (' + JSON.stringify(S.counters.board) + ')');
  ok(S.tl.some((x) => /해임/.test(x.text)), '연혁에 해임 없음');
  const N = D.newCompany(S); ok(N.history.length === 1 && N.history[0].kind === 'fired' && N.flow.k !== 'over', '해임 뒤 새 회사 안 됨');
}
{ // 파산: 적자 회사가 현금이 바닥나면 은행 한도·구제 투자 모두 막혀 파산(3판 현금 압박)
  const S = E.newGame(77); D.start(S); toHq(S);
  S.qh.slice(-4).forEach((q) => { q.ebit = -3000; q.ni = -3000; });
  S.st.bankTrust = 0.5; S.p.bailouts = 1; E.post(S, [['sga', 30000], ['cash', -30000]], 'opex'); // 구제 투자를 이미 한 번 받은 적자 회사
  S.flow = { k: 'run', q: [{ t: 'endWeek' }] }; D.pop(S);
  ok(S.over && S.over.kind === 'bankrupt', '적자·한도 바닥 회사가 파산하지 않음 (' + (S.over && S.over.kind) + ')');
  ok(!E.bsErrors(S).length, '파산 장부 불일치');
}
{ // 매각 엔딩
  const S = bigCo(55); toHq(S);
  const X = { shows: [], anims: [], text: null }; Cp.act(S, { op: 'sell', mul: 1.25 }, X);
  ok(S.over.kind === 'sold' && S.me.cash > 0 && Cp.ending(S).wealth === S.me.cash, '매각 엔딩 계산');
}
// ---- 5) 신규 투자: 종류 6 × (현금·대출·반) × 결과(성공·보통·실패, 알림·정리·살리기) — 장부·현금흐름 두 방식 검산이 분기 마감까지 맞는지
console.log('== 5. 신규 투자');
{
  const IV = CEO.invest; let runs = 0;
  const goA = ['go', 'go', 'go'], ways = [{ k: 1 }, { k: 1, loan: true }, { k: 0.5 }];
  const ends = [['good', { pr: true }], ['good', {}], ['mid', {}], ['mid', { sell: true }], ['bad', {}], ['bad', { rescue: true }]];
  for (const t of CEO.data.invest) for (const w of ways) for (const [o, how] of ends) {
    try {
      const S = E.newGame(700 + runs); D.start(S); toHq(S);
      E.post(S, [['cash', 80000], ['other', -80000]], 'othop'); S.st.bankTrust = 1.5;
      S.pitch = { type: t.id, A: IV.amountOf(S, t), week: S.week, alt: 0 };
      const X = () => ({ shows: [], anims: [], text: null });
      const step = (s, idx) => { S.flow = { k: 'scene', step: s, q: [] }; const v = A.render(S, s); ok(!/\{|\}|undefined|NaN/.test(v.text + v.choices.map((c) => c.t + c.s).join('')), `투자 글 ${t.id} ${s.id} [${v.text}]`); return D.choose(S, idx); };
      step({ t: 'scene', kind: 'invest', id: 'pitch' }, 0);
      const i = S.invs.length - 1; S.invs[i].grade = 'B';
      const gi = w.loan ? 1 : w.k < 1 ? 2 : 0;
      if (!step({ t: 'scene', kind: 'invest', id: 'review', ref: i }, gi)) { runs++; continue; } // 한도가 모자라 고를 수 없는 갈래(대출 인수 등)
      ok(S.invs[i].stage === 'settle' && S.invs[i].paid > 0, `투자 ${t.id}: 집행 안 됨`);
      S.invs[i].out = o;
      const ci = o === 'good' ? (how.pr ? 0 : 1) : o === 'mid' ? (how.sell ? 1 : 0) : (how.rescue ? 1 : 0);
      step({ t: 'scene', kind: 'invest', id: 'outcome', ref: i }, ci);
      if (S.invs[i].stage === 'settle' && S.invs[i].held) { // 스타트업 '더 들고 간다' → 12주 뒤 다시 결과(이번엔 '지금 판다'만)
        S.invs[i].out = 'mid'; const v2 = A.render(S, { t: 'scene', kind: 'invest', id: 'outcome', ref: i });
        ok(v2.choices.length === 1, '스타트업 두 번째 보통에 더 들고 가기가 또 나옴');
        step({ t: 'scene', kind: 'invest', id: 'outcome', ref: i }, 0);
      }
      ok(S.invs[i].stage === 'done', `투자 ${t.id}/${o}: 안 끝남`);
      ok(!E.bsErrors(S).length && S.bal.ia >= 0, `투자 ${t.id}/${o}: 장부 ${E.bsErrors(S).join(',')} ia ${S.bal.ia}`);
      S.flow = { k: 'run', q: [] }; for (let g = 0; g < 14; g++) E.advanceWeek(S); // 주·월·분기 검산을 지나게
      runs++;
    } catch (e) { ok(false, `투자 ${t.id}/${o}: ${e.stack}`); }
  }
  console.log('투자 경로', runs, '가지 장부 검사 통과');
}
console.log(fails ? `\n실패 ${fails}건` : '\n모든 시험 통과');
process.exit(fails ? 1 : 0);
