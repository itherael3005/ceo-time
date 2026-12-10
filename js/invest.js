// 신규 투자 계산: 안건(확률) → 실사(평가 A·B·C가 나옴) → 집행(돈이 나감, 투자 자산) → 안착 → 결과(성공·보통·실패, 확률).
// 돈은 모두 engine.ops 를 지난다: 집행 = 투자 자산, 공장·설비가 되면 설비로 옮김, 실패 = 손상 손실, 지분 매각 = 회수.
// 금액은 회사 가치에 비례하고 그 주의 물가·원자재(설비 비중만큼)를 따른다.
(function (G) {
'use strict';
const C = G.CEO = G.CEO || {};
const E = C.engine;
const { clamp, eok, num } = E;
const T = () => C.data.invest;
const typeOf = (id) => T().find((x) => x.id === id);
const OUT = { A: [0.35, 0.45, 0.2], B: [0.18, 0.5, 0.32], C: [0.08, 0.37, 0.55] }; // 평가별 성공·보통·실패 확률
const PITCH_P = 0.18; // 임원 회의마다 안건이 올라올 확률(진행 중 투자가 2개 미만일 때)
const active = (S) => (S.invs || []).filter((x) => x.stage !== 'done');
const r1 = (m) => Math.round(m / 10) * 10; // 금액은 0.1억 단위

function amountOf(S, t) { // 이번 주 기준 총 투자액(백만 원)
  const v = E.valuation(S).value;
  const k = t.phys * E.capIdx(S) + (1 - t.phys) * E.cpi(S);
  const eq = Math.max(0, S.bal.capital + S.bal.re); // 한 건이 자기자본의 35%를 넘지 않게(실패 손상이 자본잠식으로 번지지 않게)
  return r1(Math.max(t.floor * 100, Math.min(v * t.pct, eq * 0.35) / E.cpi(S)) * k); // 실질 금액 × (설비 비중은 설비값 지수, 나머지는 물가)
}
function gradeOf(S, t) { // 실사 평가: 종류마다 다른 회사 상태가 좌우
  const st = S.st, f = (k) => E.flagOn(S, k);
  const b = { newbiz: (st.tech - 1) * 1.5, overseas: (st.reach - 1) * 0.4 + (f('export') ? 0.1 : 0), mna: (S.pub || S.ipo ? 0.1 : 0) + (st.bankTrust - 1) * 0.3, startup: 0, logistics: (st.reach - 1) * 0.4, smart: (st.tech - 1) + (f('maint') ? 0.05 : 0) }[t.id] || 0;
  const m = { boom: 0.05, normal: 0, bust: -0.05 }[S.market.phase];
  const pA = clamp(0.3 + b + m, 0.1, 0.6), pC = clamp(0.3 - b - m, 0.1, 0.6), r = E.rnd(S);
  return r < pA ? 'A' : r < pA + pC ? 'C' : 'B';
}
function weights(S) { // 어떤 안건이 올라오나: 회사 상태에 맞는 것
  const st = S.st, v = E.valuation(S).value, f = (k) => E.flagOn(S, k);
  return T().map((t) => ({ t, w: { newbiz: st.tech >= 1.05 || S.prod.length >= 3 ? 2 : 1, overseas: f('export') ? 1 : 2, mna: v >= 300000 ? 2 : 0.5, startup: 1.5, logistics: st.reach >= 1.1 ? 2 : 1, smart: (S.lastUtil || 0) > 0.85 ? 2 : 1 }[t.id] * ((S.invs || []).some((x) => x.type === t.id && x.stage !== 'done') ? 0 : 1) }));
}

// 임원 회의 때 안건이 올라올지
function maybePitch(S) {
  if (active(S).length >= 2 || S.pitch) return null;
  const V = E.valuation(S).value;
  if (S.week < 48 && V < 150000) return null;
  if (E.rnd(S) >= PITCH_P) return null;
  const ws = weights(S), tot = ws.reduce((a, x) => a + x.w, 0); if (tot <= 0) return null;
  let r = E.rnd(S) * tot, pick = ws[0].t; for (const x of ws) { r -= x.w; if (r <= 0) { pick = x.t; break; } }
  S.pitch = { type: pick.id, A: amountOf(S, pick), week: S.week, alt: Math.floor(E.rnd(S) * 2) };
  return { t: 'scene', kind: 'invest', id: 'pitch' };
}
// 이번 주에 볼 진행 보고(실사 결과, 안착 결과)
function dueSteps(S) {
  const out = [];
  (S.invs || []).forEach((x, i) => {
    if (x.stage === 'done' || x.due > S.week || x.queued) return;
    if (x.stage === 'review' || x.stage === 'settle') { x.queued = true; out.push({ t: 'scene', kind: 'invest', id: x.stage === 'review' ? 'review' : 'outcome', ref: i }); }
  });
  return out;
}

// 장면 정의를 그때그때 만든다(금액·확률이 그 주 값)
function def(S, step) {
  if (step.id === 'pitch') {
    const P = S.pitch, t = typeOf(P.type), fee = r1(Math.max(100, P.A * 0.03));
    return { id: 'inv_pitch_' + t.id, label: '투자 검토 · ' + t.name, who: t.pitch.who, bg: t.emoji,
      lines: [t.pitch.alt[P.alt % t.pitch.alt.length] + ' 총 ' + eok(P.A) + ' 규모입니다.'],
      choices: [
        { t: '실사를 맡긴다', s: '실사비 ' + eok(fee) + ' · ' + t.wReview + '주 뒤 평가 · 평가는 ' + t.by + '에 좌우', r: '실사팀이 꾸려졌습니다.', fx: [{ op: 'inv', act: 'review', fee }] },
        { t: '넘긴다', s: '변화 없음', r: '이번 안건은 넘겼습니다.', fx: [{ op: 'inv', act: 'pass' }] }] };
  }
  const x = S.invs[step.ref], t = typeOf(x.type);
  if (step.id === 'review') {
    const p = OUT[x.grade], A = x.A, half = r1(A / 2);
    return { id: 'inv_review_' + t.id, label: '투자 검토 · 실사 결과', who: t.review.who, bg: t.emoji,
      lines: [t.review[x.grade], '평가 ' + x.grade + ': 성공 ' + Math.round(p[0] * 100) + '% · 보통 ' + Math.round(p[1] * 100) + '% · 실패 ' + Math.round(p[2] * 100) + '%. 총 ' + eok(A) + ', ' + t.wSettle + '주 뒤 결과. ' + t.gain + '.'],
      choices: [
        { t: '집행한다', s: '현금 −' + eok(A), c: 'cash - ' + A / 100 + ' >= fixedWk * 8', why: '집행하면 두 달치 고정비도 안 남습니다', r: '돈이 나갔습니다. 이제 기다립니다.', fx: [{ op: 'inv', act: 'go', i: step.ref, k: 1 }] },
        { t: '대출을 끼고 집행한다', s: '빌린 돈 +' + eok(A) + ' · 이자 늘어남 · 은행 신뢰 −3%', c: 'room >= ' + A / 100, why: '은행 한도가 모자랍니다', r: '대출을 받아 집행했습니다.', fx: [{ op: 'inv', act: 'go', i: step.ref, k: 1, loan: true }] },
        // 반만 넣으면 돈으로 돌아오는 성과(원가·가공비·판로·매각액)는 반, 라인·정비·기술 같은 것은 그대로(글을 동작에 맞춤)
        { t: '반만 넣는다', s: '현금 −' + eok(half) + ' · 돈으로 돌아오는 성과는 반', c: 'cash - ' + half / 100 + ' >= fixedWk * 8', why: '집행하면 두 달치 고정비도 안 남습니다', r: '규모를 줄여 집행했습니다.', fx: [{ op: 'inv', act: 'go', i: step.ref, k: 0.5 }] },
        { t: '접는다', s: '이미 낸 실사비만 들고 끝', r: '이번 투자는 접었습니다.', fx: [{ op: 'inv', act: 'drop', i: step.ref }] }] };
  }
  // 안착 결과: 굴린 결과에 따라 고를 것이 다르다
  const o = x.out, paid = x.paid, add = r1(paid * 0.3), lk = lossK(t.id), su = t.id === 'startup';
  const lines = [t.outcome[o]];
  let choices;
  if (o === 'good' && su) choices = [ // 스타트업 성공은 곧 지분 매각
    { t: '지분을 팔고 성과를 알린다', s: '약 ' + eok(r1(paid * 2.5)) + ' 회수(산 값의 2.5배) · 투자자 신뢰 +3% · 브랜드 +1%', r: '지분을 팔았습니다. 경제지에 기사가 실렸습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref, pr: true }] },
    { t: '조용히 지분을 판다', s: '약 ' + eok(r1(paid * 2.5)) + ' 회수(산 값의 2.5배)', r: '조용히 지분을 팔아 차익을 거뒀습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref }] }];
  else if (o === 'good') choices = [
    { t: '성과를 알린다', s: '투자 성과 그대로 + 투자자 신뢰 +3% · 브랜드 +1%', r: t.name + ' 성과를 발표했습니다. 경제지에 기사가 실렸습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref, pr: true }] },
    { t: '조용히 키운다', s: '투자 성과 그대로 · 홍보 효과 없음', r: t.name + '은(는) 알리지 않고 키우기로 했습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref }] }];
  else if (o === 'mid' && su) choices = [ // 스타트업 보통: 지금 팔거나, 한 번 더 기다리거나(한 번만)
    { t: '지금 판다', s: '약 ' + eok(r1(paid * 1.1)) + ' 회수(산 값의 1.1배)', r: '산 값보다 조금 높게 지분을 팔았습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref }] },
    ...(x.held ? [] : [{ t: '더 들고 간다', s: '12주 뒤 결과를 한 번 더 봄 · 성공 25% · 보통 35% · 실패 40%', r: '지분을 더 들고 가기로 했습니다.', fx: [{ op: 'inv', act: 'hold', i: step.ref }] }])];
  else if (o === 'mid') choices = [
    { t: '그대로 운영한다', s: '보통 성과(효과가 성공의 절반쯤)', r: '그대로 갑니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref }] },
    { t: '중도에 정리하고 돈을 뺀다', s: '투자 자산을 팔아 약 ' + eok(r1(paid * 0.85)) + ' 회수 · 성과 없음', r: '중도에 정리했습니다.', fx: [{ op: 'inv', act: 'sellout', i: step.ref }] }];
  else {
    const first = su ? { t: '손실로 정리한다', s: '지분 ' + eok(paid) + ' 전액 손상 · 투자자 신뢰 −2%' }
      : t.id === 'mna' ? { t: '영업권 손상을 반영한다', s: '손상 약 ' + eok(r1(paid * lk)) + ' · 나머지는 투자 자산으로 · 인수한 공장은 남음(낡은 라인 1개) · 투자자 신뢰 −2%' }
      : { t: '손실을 인정한다', s: '손상 약 ' + eok(r1(paid * lk)) + ' · 남은 ' + eok(r1(paid * (1 - lk))) + '는 설비로' + (t.id === 'overseas' ? ' · 수출은 24주 더' : '') + ' · 투자자 신뢰 −2%' };
    choices = [
      Object.assign(first, { r: '손실을 장부에 반영했습니다.', fx: [{ op: 'inv', act: 'settle', i: step.ref }] }),
      { t: '더 넣어 살려 본다', s: '추가 ' + eok(add) + ' · 40% 확률로 보통까지 회복 · 실패하면 추가분까지 손상 계산 · 투자자 신뢰 −2%', c: 'cash >= ' + (add / 100 + 5), why: '현금이 모자랍니다', r: '추가 자금을 넣었습니다.', fx: [{ op: 'inv', act: 'rescue', i: step.ref, add }] }];
  }
  return { id: 'inv_out_' + t.id, label: '투자 결과 · ' + t.name, who: t.outcome.who, bg: t.emoji, lines, choices };
}
const lossK = (id) => ({ newbiz: 0.7, overseas: 0.6, mna: 0.5, startup: 1, logistics: 0.4, smart: 0.3 }[id]);

// 결과 효과(성공 1, 보통 0.5 정도, 반만 넣었으면 그 반)
function apply(S, x, o, X) {
  const t = typeOf(x.type), k = x.k, paid = x.paid, ops = E.ops;
  const perm = (key, mul) => S.mods.push({ k: key, mul: 1 + (mul - 1) * k, until: 1e9 });
  const shows = X.shows;
  if (o === 'bad') {
    const loss = ops.impair(S, paid * lossK(t.id));
    shows.push('손상 손실 ' + eok(loss)); S.yb.imp = (S.yb.imp || 0) + 1;
    S.st.invTrust = clamp(S.st.invTrust - 0.02, 0.5, 1.5);
    if (t.id !== 'startup' && t.id !== 'mna') ops.iaToPPE(S, paid - loss); // 남은 것은 설비로
    if (t.id === 'overseas') S.flags.export = S.week + 24;
    if (t.id === 'mna') { addLine(S, true); X.lookNote = '인수한 공장은 남음'; }
    return;
  }
  const g = o === 'good' ? 0.8 : 0.4; // 6판 맞춤: 성공이 회사에 얹히는 크기를 1 → 0.8로
  S.st.bankTrust = clamp(S.st.bankTrust + 0.02 * g, 0.5, 1.5);
  switch (t.id) {
    case 'newbiz': ops.iaToPPE(S, paid); addProduct(S, 'robot', (o === 'good' ? 0.8 : 0.45) * k); break;
    case 'overseas': ops.iaToPPE(S, paid); S.flags.export = 1e9; S.st.reach = clamp(S.st.reach + 0.12 * g * k, 0.5, 4); shows.push('해외 판로 +' + num(12 * g * k) + '%'); break;
    case 'mna': addLine(S, false); perm('mat', 1 - 0.06 * g); shows.push('원자재값 −' + num(6 * g * k) + '%(계속)'); break;
    case 'startup': { const m = o === 'good' ? 2.5 : 1.1, got = ops.exitInv(S, paid, paid * m); shows.push('지분 매각 ' + eok(got)); if (o === 'good') S.st.tech = clamp(S.st.tech + 0.04, 0.5, 3); break; }
    case 'logistics': ops.iaToPPE(S, paid); perm('arSlow', 1 - 0.15 * g); perm('price', 1 + 0.02 * g); S.st.reach = clamp(S.st.reach + 0.04 * g * k, 0.5, 4); shows.push('대금 회수 빨라짐 · 직판 마진'); break;
    case 'smart': ops.iaToPPE(S, paid); perm('proc', 1 - 0.12 * g); if (o === 'good') S.flags.maint = 1e9; shows.push('가공비 −' + num(12 * g * k) + '%(계속)'); break;
    default: break;
  }
}
function addLine(S, old) { S.lines.push({ s: E.K.lineSlots, w: old ? S.week - E.K.oldWeeks : S.week, ready: S.week, on: true, k: 'acq' }); S.cap += E.K.lineSlots; }
function addProduct(S, id, f) {
  if (S.prod.some((p) => p.id === id)) { S.mods.push({ k: 'demand', mul: 1 + 0.06 * f, until: 1e9 }); return; }
  const p = E.clone(E.PRODUCTS[id]); p.units = 0; p.val = 0; p.tech = 1; p.base = Math.round(p.base * f);
  S.prod.push(p); S.ed[p.id] = p.base * S.st.reach * S.st.brand; E.mark(S, '신제품 ' + p.name + ' 출시(신사업)');
}

function act(S, f, X) {
  const ops = E.ops;
  if (f.act === 'pass') { S.pitch = null; return; }
  if (f.act === 'review') {
    const P = S.pitch, t = typeOf(P.type);
    ops.spend(S, f.fee, 'sga', 'invest');
    S.invs.push({ type: t.id, name: t.name, emoji: t.emoji, A: P.A, start: S.week, stage: 'review', due: S.week + t.wReview, grade: gradeOf(S, t), paid: 0, k: 1 });
    S.pitch = null; X.anims.push({ a: 'invest', e: t.emoji, mode: 'review', s: t.name + ' 실사 시작' });
    E.mark(S, '투자 검토 시작: ' + t.name); return;
  }
  const x = S.invs[f.i], t = typeOf(x.type); x.queued = false;
  if (f.act === 'drop') { x.stage = 'done'; x.res = 'drop'; E.mark(S, '투자 접음: ' + t.name); return; }
  if (f.act === 'go') {
    const m = r1(x.A * f.k);
    if (f.loan) { ops.borrow(S, m); S.st.bankTrust = clamp(S.st.bankTrust - 0.03, 0.5, 1.5); }
    x.paid = ops.invest(S, m); x.k = f.k; x.stage = 'settle'; x.go = S.week; x.due = S.week + t.wSettle;
    const p = OUT[x.grade], r = E.rnd(S); x.out = r < p[0] ? 'good' : r < p[0] + p[1] ? 'mid' : 'bad'; // 결과는 지금 굴려 두고 안착 때 보인다
    X.anims.push({ a: 'invest', e: t.emoji, mode: 'pay', amt: x.paid / 100, s: t.name + ' 집행 ' + eok(x.paid) });
    X.shows.push('투자 자산 +' + eok(x.paid));
    E.mark(S, '투자 집행: ' + t.name + ' ' + eok(x.paid) + (f.k < 1 ? '(반)' : '')); return;
  }
  if (f.act === 'rescue') {
    const add = ops.invest(S, f.add); x.paid += add;
    x.out = E.rnd(S) < 0.4 ? 'mid' : 'bad';
    X.shows.push(x.out === 'mid' ? '살렸습니다(보통)' : '살리지 못했습니다');
    X.text = x.out === 'mid' ? '추가 자금이 통했습니다. 보통 수준까지 올라왔습니다.' : '추가 자금도 소용없었습니다. 손상 손실로 반영합니다.';
  }
  if (f.act === 'sellout') { const got = ops.exitInv(S, x.paid, x.paid * 0.85); X.shows.push('회수 ' + eok(got)); x.stage = 'done'; x.res = 'sold'; E.mark(S, '투자 정리: ' + t.name + ' (' + eok(got) + ' 회수)'); X.anims.push({ a: 'invest', e: t.emoji, mode: 'sold', s: '중도 정리 · ' + eok(got) + ' 회수' }); return; }
  if (f.act === 'hold') { // 스타트업 보통: 12주 더 들고 가서 한 번 더 본다(한 번만)
    x.held = true; x.stage = 'settle'; x.due = S.week + 12; const r = E.rnd(S); x.out = r < 0.25 ? 'good' : r < 0.6 ? 'mid' : 'bad';
    X.anims.push({ a: 'invest', e: t.emoji, mode: 'review', s: '12주 더 지켜봄' }); E.mark(S, '스타트업 지분 더 보유'); return;
  }
  // settle(또는 rescue 뒤): 결과 반영
  apply(S, x, x.out, X);
  if (f.pr && x.out === 'good') { S.st.invTrust = clamp(S.st.invTrust + 0.03, 0.5, 1.5); S.st.brand = clamp(S.st.brand + 0.01, 0.5, 3); }
  x.stage = 'done'; x.res = x.out;
  X.anims.push({ a: 'invest', e: t.emoji, mode: x.out, s: t.name + ' · ' + { good: '성공', mid: '보통', bad: '실패' }[x.out] });
  E.mark(S, '투자 결과: ' + t.name + ' ' + { good: '성공', mid: '보통', bad: '실패(손상)' }[x.out]);
}

// '우리 회사' 카드의 진행 막대
function progress(S) {
  return active(S).map((x) => {
    const t = typeOf(x.type), total = t.wReview + t.wSettle;
    const done = x.stage === 'review' ? S.week - x.start : t.wReview + (S.week - x.go);
    return { emoji: x.emoji, name: x.name, pct: clamp(done / total, 0.02, 1), stage: x.stage === 'review' ? '실사 · ' + (x.due <= S.week ? '평가 나옴' : (x.due - S.week) + '주 뒤') : (x.type === 'startup' ? '회수 대기 · ' : '안착 · ') + Math.max(0, x.due - S.week) + '주 뒤 결과', paid: x.paid };
  });
}
// 이사회 점수: 올해 손상 수와 무리한 투자(진행 중 투자액이 자기자본의 절반을 넘음)
function boardAdj(S) {
  const eq = S.bal.capital + S.bal.re, act = active(S).reduce((a, x) => a + (x.paid || 0), 0);
  return -0.3 * ((S.yb && S.yb.imp) || 0) - (eq > 0 && act > eq * 0.5 ? 0.4 : 0);
}

C.invest = { maybePitch, dueSteps, def, act, progress, boardAdj, active, amountOf, OUT };
if (typeof module !== 'undefined') module.exports = C.invest;
})(typeof window !== 'undefined' ? window : globalThis);
