// 회사 지배구조 계산: 상장 절차 5단계, 이사회 재신임(상장 뒤엔 주주총회), 매각, 엔딩 등급.
// 장면 글은 data/corp.js. 여기는 숫자만 다룬다. 모든 회사 돈은 engine.ops 를 지난다(장부가 맞게).
(function (G) {
'use strict';
const C = G.CEO = G.CEO || {};
const E = C.engine;
const { clamp, eok, num } = E;
const sig = (x) => 1 / (1 + Math.exp(-x));

// ---------- 상장 ----------
// 주관사 성격(게임 값): 수수료, 기관 수요 배수, 희망가 밴드 배수, 예비심사 통과 가산, 계약 때 드는 착수금(억)
const UW = {
  big: { name: '대형 증권사', fee: 0.030, dem: 1.30, band: 1.00, bonus: 0.08, cost: 2 },
  mid: { name: '중형 증권사', fee: 0.022, dem: 1.00, band: 1.06, bonus: 0, cost: 1.5 },
  small: { name: '소형 증권사', fee: 0.015, dem: 0.75, band: 1.00, bonus: -0.05, cost: 1 },
};
const STEPS = ['ipo_uw', 'ipo_review', 'ipo_book', 'ipo_price', 'ipo_day'];
const STEPN = ['주관사 고르기', '예비심사', '수요예측', '공모가 결정', '상장일'];
const OFFER = 0.15;  // 공모 규모 = 공모가 기준 상장 전 가치의 15% (게임 값)
const SPLIT = 20;    // 상장 전 액면분할(주식 수 20배, 지분율은 그대로)

function canStart(S) {
  if (S.pub || S.ipo || S.over) return false;
  const v = E.valuation(S); return v.value >= E.listVal(S) && E.listing(S, v).ok;
}
const ready = (S) => !!S.ipo && S.week >= S.ipo.wait;
const tileOn = (S) => canStart(S) || ready(S);
function band(S) {
  const fp = E.fairPx(S), b = S.ipo && S.ipo.uw ? S.ipo.uw.band : 1;
  return { fair: fp, lo: Math.round(fp * 0.72 * b / 100) * 100, hi: Math.round(fp * 0.85 * b / 100) * 100 };
}
function startIpo(S) {
  S.sh.total *= SPLIT; S.sh.mine *= SPLIT;
  S.ipo = { step: 0, wait: S.week, start: S.week };
  S.ipo.v0 = E.valuation(S).value; // 연혁 줄은 주관사를 고를 때 한 줄로 남긴다
}
// 장면 글에 쓰는 값(단위: 억, 원)
function ipoView(S) {
  const I = S.ipo || {}, B = band(S), sh = S.sh.total, st = E.stake(S);
  const est = (px, old) => { const pre = px * sh / 1e6, O = pre * OFFER, nw = O * (1 - old); const n = nw * 1e6 / px, k = O * old * 1e6 / px; return { O: O / 100, cash: nw / 100, me: O * old / 100, stake: (S.sh.mine - k) / (sh + n) * 100 }; };
  const mid = Math.round((B.lo + B.hi) / 2);
  return {
    step: I.step || 0, n: (I.step || 0) + 1, name: STEPN[I.step || 0], uw: I.uw ? I.uw.name : '', fee: I.uw ? I.uw.fee * 100 : 0,
    lo: B.lo, hi: B.hi, over: Math.round(B.hi * 1.1 / 100) * 100, fair: Math.round(B.fair), mid,
    e0: est(mid, 0), e20: est(mid, 0.2), e40: est(mid, 0.4),
    demand: I.demand || 0, old: (I.old || 0) * 100, px: I.px || 0, bonus: I.uw ? I.uw.bonus : 0,
    eLo: est(B.lo, I.old || 0), eHi: est(B.hi, I.old || 0), eOver: est(Math.round(B.hi * 1.1 / 100) * 100, I.old || 0),
    stake: st * 100, val: E.valuation(S).value / 100,
  };
}
const won = (x) => Math.round(x).toLocaleString('ko-KR') + '원';

function ipoAct(S, f, X) {
  const I = S.ipo;
  switch (f.act) {
    case 'uw': {
      const u = Object.assign({ k: f.k }, UW[f.k]);
      if (E.flagOn(S, 'ipoPitch')) u.fee -= 0.005;
      E.ops.spend(S, u.cost * 100, 'sga', 'ipo');
      I.uw = u; I.step = 1; I.wait = S.week + 4; // 실사·서류 준비
      E.mark(S, '상장 추진 시작 · 주관사 ' + u.name + ' (회사 가치 ' + eok(I.v0 || E.valuation(S).value) + ')');
      X.anims.push({ a: 'stamp', t: '주관 계약', s: u.name });
      X.shows.push('주관사 ' + u.name + ' · 수수료 ' + num(u.fee * 100) + '%');
      break;
    }
    case 'pass': I.step = 2; I.wait = S.week + 4; // 증권신고서·수요예측 일정 E.mark(S, '거래소 예비심사 통과'); X.anims.push({ a: 'stamp', t: '승인', s: '예비심사' }); break;
    case 'hold':
      I.wait = S.week + 6; S.st.invTrust = clamp(S.st.invTrust - 0.03, 0.5, 1.5);
      E.mark(S, '예비심사 보완 요구(6주 지연)'); X.anims.push({ a: 'stamp', t: '보완', s: '예비심사', bad: true }); X.shows.push('상장 일정 6주 밀림'); break;
    case 'book': {
      I.old = f.old;
      const ph = { boom: 1.5, normal: 1, bust: 0.5 }[S.market.phase];
      I.demand = Math.round(clamp(450 * I.uw.dem * ph * Math.pow(S.st.invTrust, 2) * (1 - 0.8 * f.old) * Math.exp(0.35 * E.norm(S)), 15, 1800));
      I.step = 3; I.wait = S.week + 1;
      E.mark(S, '수요예측 기관 경쟁률 ' + num(I.demand) + ':1');
      X.anims.push({ a: 'demand', n: I.demand }); X.shows.push('기관 경쟁률 ' + num(I.demand) + ':1');
      break;
    }
    case 'price': {
      const B = band(S);
      const px = f.band === 'over' ? Math.round(B.hi * 1.1 / 100) * 100 : f.band === 'hi' ? B.hi : B.lo;
      const sh = S.sh.total, pre = px * sh / 1e6, O = Math.round(pre * OFFER);
      const oldAmt = Math.round(O * I.old), newAmt = O - oldAmt;
      E.ops.equity(S, newAmt, newAmt / (pre + newAmt) * 100);
      E.ops.spend(S, O * I.uw.fee, 'sga', 'ipo');
      const k = Math.round(oldAmt * 1e6 / px); S.sh.mine -= k; S.me.cash += oldAmt;
      I.px = px; I.O = O; I.ratio = px / B.fair; I.step = 4; I.wait = S.week + 2; // 일반 청약·납입
      E.mark(S, '공모가 ' + won(px) + ' 확정, 공모 ' + eok(O) + (oldAmt ? ' (내 주식 ' + eok(oldAmt) + ' 매출)' : ''));
      X.anims.push({ a: 'stamp', t: '확정', s: '공모가 ' + won(px) });
      X.shows.push('회사로 들어온 돈 ' + eok(newAmt)); if (oldAmt) X.shows.push('내 통장 +' + eok(oldAmt));
      break;
    }
    case 'list': {
      const r = clamp(1 + 0.18 * Math.log(I.demand / 250) + (0.80 - I.ratio) * 1.2 + 0.08 * E.norm(S) + (f.bonus || 0), 0.55, 2.6);
      const open = Math.max(100, Math.round(I.px * r / 10) * 10);
      S.pub = { px0: I.px, open, px: open, prev: I.px, hi: open, lo: open, since: S.week, demand: I.demand, uw: I.uw.name };
      S.co.listedAt = S.week; S.ipo = null;
      const cap = E.mcap(S);
      E.mark(S, '상장. 공모가 ' + won(I.px) + ' → 시초가 ' + won(open) + ' (' + (r >= 1 ? '+' : '') + num((r - 1) * 100) + '%), 시가총액 ' + eok(cap));
      X.anims.push({ a: 'bell', px0: I.px, open });
      X.text = '상장 첫날입니다. 시초가는 ' + won(open) + ', 공모가보다 ' + (r >= 1 ? num((r - 1) * 100) + '% 높게' : num((1 - r) * 100) + '% 낮게') + ' 출발했습니다. 시가총액 ' + eok(cap) + '.';
      S.over = { kind: 'ipo', text: X.text };
      break;
    }
    default: throw new Error('모르는 상장 단계 ' + f.act);
  }
}

// ---------- 이사회 재신임 / 주주총회 ----------
// 이사 7명: 내 쪽(지분에 따라 3·2·1·0명), 사외이사 2명, 나머지는 투자자 쪽. 과반(4표)이면 재신임.
function seats(S) {
  const s = E.stake(S);
  const mine = s >= 0.5 ? 3 : s >= 0.38 ? 2 : s >= 0.30 ? 1 : 0;
  return { mine, indep: 2, inv: 7 - mine - 2 };
}
function perf(S) {
  const v = E.valuation(S), b = S.board;
  const n = S.qh.length, ni4 = S.qh.slice(n - 4).reduce((a, x) => a + x.ni, 0);
  const dv = b.v0 ? v.value / b.v0 - 1 : 0;
  const rw = E.runway(S);
  let sc = 0.3 + 0.04 * clamp(v.growth, -30, 40) + (ni4 > 0 ? 0.5 : -0.7) + (rw >= 12 ? 0.5 : rw >= 4 ? 0.3 : rw < 2 ? -0.6 : 0) + 1.5 * clamp(dv, -0.4, 0.6) - 0.06 * Math.max(0, S.yb.bad - 5) + (S.st.morale - 60) / 80;
  sc += C.invest ? C.invest.boardAdj(S) : 0; // 올해 투자 손상·무리한 투자
  let pr = null;
  if (b.promise) {
    const p = b.promise;
    const ok = p.kind === 'growth' ? v.rev4 >= p.rev * 1.15 : v.margin >= p.m + 0.02;
    pr = { t: p.kind === 'growth' ? '작년에 약속한 매출 15% 성장' : '작년에 약속한 이익률 2%p 개선', ok };
    sc += ok ? 0.4 : -0.6; // 6판: 못 지킨 약속 −1.0 → −0.6(해마다 약속·미달이 되풀이되면 조심하는 경영도 잘리던 것)
  }
  return { g: v.growth, ni4: ni4 / 100, dv: dv * 100, rw, bad: S.yb.bad, pr, sc, v };
}
function boardView(S) {
  const s = seats(S), p = perf(S), P = S.pub;
  const mood = p.sc > 1.2 ? '분위기는 우호적입니다' : p.sc > 0.4 ? '분위기는 반반입니다' : '분위기가 싸늘합니다';
  return Object.assign({}, s, { g: p.g, ni4: p.ni4, dv: p.dv, bad: p.bad, pr: p.pr ? p.pr.t + ': ' + (p.pr.ok ? '달성' : '미달') : '', mood, stake: E.stake(S) * 100,
    pxp: P ? (P.px / P.px0 - 1) * 100 : 0, px: P ? won(P.px) : '', float: (1 - E.stake(S)) * 100 });
}
function vote(S, f, X) {
  const p = perf(S), d = f.d || {}, emerg = f.kind === 'em';
  const base = p.sc + (d.all || 0) - (emerg ? 0.9 : 0); // 긴급 이사회는 이미 대표를 의심하는 자리
  S.counters.board.votes++;
  let pass, line;
  if (S.pub) { // 주주총회: 내 표 + 나머지 주주(참석 60%)의 찬성 비율
    const s = E.stake(S), fl = 1 - s;
    const pxp = clamp(S.pub.px / S.pub.px0 - 1, -0.5, 0.5);
    const q = clamp(sig(1.4 * (base + (d.float || 0)) + 0.3 + 3 * pxp) + 0.08 * E.norm(S), 0.02, 0.98);
    const yes = (s + 0.6 * fl * q) / (s + 0.6 * fl);
    pass = yes > 0.5;
    X.anims.push({ a: 'vote', yes: Math.round(yes * 1000) / 10, no: Math.round((1 - yes) * 1000) / 10, pct: true, pass, t: '대표 재선임안' });
    line = '주주총회 대표 재선임안: 찬성 ' + num(yes * 100) + '%, 반대 ' + num((1 - yes) * 100) + '%.';
  } else {
    const s = seats(S), votes = [];
    for (let i = 0; i < s.mine; i++) votes.push({ who: '내 쪽 이사', y: true });
    for (let i = 0; i < s.indep; i++) votes.push({ who: '사외이사', y: E.rnd(S) < sig(1.4 * (base + (d.indep || 0)) + 0.6) });
    for (let i = 0; i < s.inv; i++) votes.push({ who: '투자자 쪽 이사', y: E.rnd(S) < sig(1.4 * (base + (d.inv || 0)) - 0.1) });
    const y = votes.filter((x) => x.y).length; pass = y >= 4;
    X.anims.push({ a: 'vote', votes, yes: y, no: 7 - y, pass, t: emerg ? '긴급 이사회' : '대표 재신임안' });
    line = (emerg ? '긴급 이사회' : '이사회') + ' 재신임 표결: 찬성 ' + y + ', 반대 ' + (7 - y) + '.';
  }
  // 약속은 다음 해 평가로 넘어간다. 해마다 하는 평가는 지난 약속을 정산하고 올해 기록을 비운다.
  if (f.promise) S.board.promise = f.promise === 'growth' ? { kind: 'growth', rev: p.v.rev4 } : { kind: 'margin', m: p.v.margin };
  else if (!emerg) S.board.promise = null;
  if (!emerg) { S.board.v0 = p.v.value; S.yb = { bad: 0, scandal: 0 }; }
  S.board.emergStake = E.stake(S); S.board.due = null; // 지분이 여기서 3%p 더 줄면 다시 긴급 이사회
  const lg = S.counters.board.log = S.counters.board.log || [];
  lg.push({ w: S.week, em: emerg, pass, sc: Math.round(p.sc * 100) / 100, g: Math.round(p.g), ni: p.ni4 > 0, dv: Math.round(p.dv), rw: Math.round(p.rw * 10) / 10, bad: p.bad, mo: Math.round(S.st.morale), pr: p.pr ? p.pr.ok : null }); if (lg.length > 30) lg.shift();
  if (pass) {
    X.text = line + ' 재신임됐습니다.' + (f.promise ? ' 약속은 내년 평가에 들어갑니다.' : '');
    E.mark(S, (S.pub ? '주주총회' : emerg ? '긴급 이사회' : '이사회') + ' 재신임 (' + line.split(': ')[1].replace(/\.$/, '') + ')');
  } else {
    S.counters.board.fails++;
    X.text = line + ' 부결입니다.';
    S.over = { kind: 'fired', text: line + ' ' + (S.pub ? '주주들이 대표 재선임을 거부했습니다.' : '이사회가 대표를 바꾸기로 했습니다.') };
    E.mark(S, '대표 해임 (' + line.split(': ')[1].replace(/\.$/, '') + ')');
  }
}

// ---------- 매각 ----------
function sell(S, f, X) {
  const v = E.mcap(S), price = Math.round(v * f.mul), mine = Math.round(price * E.stake(S));
  S.me.cash += mine;
  X.text = '회사를 ' + eok(price) + '에 넘겼습니다. 내 몫은 ' + eok(mine) + '입니다.';
  S.over = { kind: 'sold', text: X.text };
  E.mark(S, '회사 매각 ' + eok(price) + ' (내 몫 ' + eok(mine) + ')');
  X.anims.push({ a: 'stamp', t: '매각', s: eok(price) });
}

// ---------- 엔딩 등급: 내 몫(지분 가치 + 손에 쥔 돈) ----------
function ending(S) {
  const k = S.over ? S.over.kind : '';
  const hold = k === 'bankrupt' || k === 'sold' ? 0 : Math.round(E.mcap(S) * E.stake(S));
  const wealth = hold + S.me.cash, real = wealth / E.cpi(S); // 등급은 물가를 뺀 실질 금액으로
  const g = real >= 1000000 ? 'S' : real >= 500000 ? 'A' : real >= 200000 ? 'B' : real >= 70000 ? 'C' : real >= 10000 ? 'D' : 'F';
  return { hold, cash: S.me.cash, wealth, grade: g, cap: E.mcap(S) };
}

function act(S, f, X) {
  if (f.op === 'ipo') ipoAct(S, f, X);
  else if (f.op === 'board') vote(S, f, X);
  else if (f.op === 'sell') sell(S, f, X);
}

C.corp = { UW, STEPS, STEPN, canStart, ready, tileOn, startIpo, ipoView, band, seats, perf, boardView, ending, act, won };
if (typeof module !== 'undefined') module.exports = C.corp;
})(typeof window !== 'undefined' ? window : globalThis);
