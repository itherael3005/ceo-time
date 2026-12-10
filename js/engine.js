// 경제·장부 엔진. 화면과 무관한 순수 계산. 금액은 모두 정수 '백만 원'(M). 100M = 1억.
// 모든 돈의 움직임은 post()(복식부기) 한 곳을 지난다. 그래서 재무상태표가 항상 맞고, 현금 변동을 두 방식으로 검산할 수 있다.
(function (G) {
'use strict';
const C = G.CEO = G.CEO || {};

const K = {
  apWeeks: 5, commRate: 0.05, taxRate: 0.22, depRate: 1 / 240,
  baseRate: 0.052, payroll: 55, mfgFixed: 50, capBase: 23000, mfgPerSlot: 50 / 21000,
  adLv: [10, 25, 40, 60, 90], rndLv: [8, 25, 40, 60],
  season: [0.92, 0.90, 0.95, 1.0, 1.0, 0.97, 0.95, 0.98, 1.05, 1.06, 1.12, 1.10],
  phaseDem: { boom: 1.07, normal: 1.0, bust: 0.88 }, // 불황 분기 판매 −12%(2판 −10%, 3판 −14%, 6판에서 신규 투자와 함께 맞춤)
  phaseMult: { boom: 1.2, normal: 1.0, bust: 0.72 },
  phaseName: { boom: '호황', normal: '보통', bust: '불황' },
  mktGrowth: 0.03,
  prem: { ins: 4, creditIns: 2, fxHedge: 1, retain: 6, maint: 3, certified: 1, matContract: 6 }, // 주당 유지비(백만 원)
  cushion: 300,
  oustStake: 0.30, // 이 밑으로 지분이 떨어지면 긴급 이사회(재신임 표결)가 열린다
  // 3판: 상장 문턱과 현금 압박(게임 값)
  list: { val: 600000, stake: 0.25, growth: 5 }, // 상장 추진: 회사 가치 6,000억 + 지분 25% + 매출 성장 5% (+ 세전이익·자기자본·흑자·버틸 달)
  rescueTrust: 0.12,   // 긴급 대출 한 번마다 은행 신뢰 −0.12
  bailoutMax: 2,       // 구제 투자는 한 회사에 두 번까지(6판: 신규 투자로 현금이 더 흔들려 1→2)
  bailoutVal: 300000,  // 적자 회사라도 회사 가치 3,000억 이상이면 구제 투자를 받음
  // 4판: 눈에 보이는 회사 상태(게임 값)
  lineSlots: 4600, buildWeeks: 4, oldWeeks: 300, headBase: 150, custBase: 30,
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sum = (a) => a.reduce((s, x) => s + x, 0);

// ---------- 난수(씨앗 기반, 상태는 저장에 들어감) ----------
function rnd(S) {
  let t = S.rng = (S.rng + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const norm = (S) => (rnd(S) + rnd(S) + rnd(S) - 1.5) * 2;

// ---------- 표시 ----------
function eok(m, d) { // M -> '84.0억' / '1,480억' / '1.23조'
  const e = m / 100;
  const a = Math.abs(e);
  const sgn = e < 0 ? '-' : '';
  if (a >= 10000) return sgn + (a / 10000).toFixed(2) + '조';
  if (a >= 1000) return sgn + Math.round(a).toLocaleString('ko-KR') + '억';
  if (a >= 100) return sgn + a.toFixed(d === undefined ? 0 : d) + '억';
  return sgn + a.toFixed(d === undefined ? 1 : d) + '억';
}
const num = (x) => {
  const a = Math.abs(x);
  if (a >= 100) return Math.round(x).toLocaleString('ko-KR');
  const r = Math.round(x * 10) / 10;
  return (Number.isInteger(r) ? String(r) : r.toFixed(1));
};

// ---------- 기간 장부(주·월·분기) ----------
function newPer(S) {
  return {
    pl: { rev: 0, cogs: 0, sga: 0, intx: 0, other: 0, tax: 0 },
    cf: { cust: 0, supp: 0, opex: 0, int: 0, tax: 0, othop: 0, capex: 0, debt: 0, equity: 0 },
    d: {}, dep: 0, imp: 0, start: Object.assign({}, S.bal), sold: {}, missed: {}, units: {},
  };
}
const eachPer = (S, f) => { for (const k of ['w', 'm', 'q']) f(S.per[k]); };
const PLACC = { rev: -1, other: -1, cogs: 1, sga: 1, intx: 1, tax: 1 };

function post(S, lines, tag) {
  let s = 0;
  for (const l of lines) { if (!Number.isInteger(l[1])) throw new Error('정수가 아닌 금액 ' + JSON.stringify(lines)); s += l[1]; }
  if (s !== 0) throw new Error('차대가 맞지 않음 ' + JSON.stringify(lines));
  for (const [a, x] of lines) {
    if (a === 'cash' || a === 'ar' || a === 'inv' || a === 'ppe' || a === 'ia') S.bal[a] += x;
    else if (a === 'ap' || a === 'debt' || a === 'capital' || a === 're') S.bal[a] -= x;
    else if (PLACC[a] !== undefined) eachPer(S, (p) => { p.pl[a] += PLACC[a] * x; });
    else throw new Error('모르는 계정 ' + a);
    if (a === 'cash') {
      if (!tag) throw new Error('현금 줄에 꼬리표 없음');
      eachPer(S, (p) => { p.cf[tag] += x; });
    }
  }
}
function det(S, key, amt) { eachPer(S, (p) => { p.d[key] = (p.d[key] || 0) + amt; }); }
function payExp(S, acct, amt, tag, key) { // 현금으로 내는 비용
  amt = Math.round(amt); if (amt === 0) return;
  post(S, [[acct, amt], ['cash', -amt]], tag);
  if (key) det(S, key, amt);
}
const ni = (pl) => pl.rev - pl.cogs - pl.sga - pl.intx + pl.other - pl.tax;
const pretax = (pl) => pl.rev - pl.cogs - pl.sga - pl.intx + pl.other;

// ---------- 시작 상태 ----------
const PRODUCTS = {
  fryer: { id: 'fryer', name: '미니 에어프라이어', emoji: '🍟', price: 80, ref: 80, mat: 42, proc: 11, slot: 1, base: 10000, eps: 3.0 },
  vac: { id: 'vac', name: '무선 핸디 청소기', emoji: '🧹', price: 150, ref: 150, mat: 85, proc: 20, slot: 2.5, base: 3000, eps: 3.5 },
  fan: { id: 'fan', name: '스마트 서큘레이터', emoji: '🌀', price: 110, ref: 110, mat: 60, proc: 14, slot: 1.8, base: 2200, eps: 3.2 },
  robot: { id: 'robot', name: '주방 로봇', emoji: '🍳', price: 180, ref: 180, mat: 95, proc: 25, slot: 3, base: 1500, eps: 3.3 },
  hum: { id: 'hum', name: '살균 가습기', emoji: '💧', price: 95, ref: 95, mat: 50, proc: 12, slot: 1.5, base: 2600, eps: 3.1 },
};

function newGame(seed, opt) {
  opt = opt || {};
  const S = {
    v: 2, seed: seed >>> 0, rng: (seed >>> 0) ^ 0x9E3779B9, week: 0,
    co: { n: opt.n || 1, name: opt.name || '한결전자', startWeek: 0 },
    bal: { cash: 0, ar: 0, inv: 0, ppe: 0, ia: 0, ap: 0, debt: 0, capital: 0, re: 0 }, // ia: 투자·인수 자산(영업권 포함)
    prod: [clone(PRODUCTS.fryer), clone(PRODUCTS.vac)],
    sh: { total: 1000000, mine: 560000 },
    cap: K.capBase,
    p: { arDays: 60, prodStance: 1, priceIdx: 1, adLevel: 2, rndLevel: 1, safetyWk: 0, staff: 1, conc: 0.18, spread: 0.008, rateAdj: 0, lossCarry: 0, rescued: 0 },
    st: { brand: 1, reach: 1, tech: 1, morale: 72, energy: 85, bankTrust: 1, invTrust: 1, custTrust: 1, comp: 1 },
    mods: [], flags: {}, market: { phase: 'normal', since: 0 },
    ed: {}, qh: [], rpt: [], hist: { m: [], q: [] },
    sched: [], lastEv: {}, lastScene: {}, badStreak: 0, badAt: -99,
    log: [], notes: [], mlog: [], flow: { k: 'start' }, over: null, negEq: 0, counters: { ev: {}, scenes: 0 },
    history: opt.history || [],
  };
  migrate(S);
  mark(S, '취임. 회사 가치 약 1,000억, 내 지분 56%');
  // 시작 장부: 균형이 정확히 맞도록 한 항목(이익잉여금)으로 맞춘다
  const wrev = sum(S.prod.map((p) => Math.round(p.base * p.price / 1000)));
  const arW = S.p.arDays / 7;
  let inv = 0;
  for (const p of S.prod) { p.units = Math.round(p.base * 2.5); p.val = Math.round(p.units * (p.mat + p.proc) / 1000); inv += p.val; S.ed[p.id] = p.base; p.tech = 1; }
  const wmat = sum(S.prod.map((p) => Math.round(p.base * p.mat / 1000)));
  S.bal.cash = 8000; S.bal.ar = Math.round(wrev * arW); S.bal.inv = inv; S.bal.ppe = 15000;
  S.bal.ap = Math.round(wmat * K.apWeeks); S.bal.debt = 10000; S.bal.capital = 12000;
  S.bal.re = S.bal.cash + S.bal.ar + S.bal.inv + S.bal.ppe - S.bal.ap - S.bal.debt - S.bal.capital;
  S.per = { w: newPer(S), m: newPer(S), q: newPer(S) };
  // 지난 8분기(합성 과거): 매출이 분기마다 3%씩 자라 왔다고 둔다. 시작 값이므로 게임 설정이다.
  const q0 = warmQuarter(S);
  for (let i = -8; i < 0; i++) {
    const f = Math.pow(1.03, i + 1);
    S.qh.push({ label: '시작 전', rev: Math.round(q0.rev * f), ebit: Math.round(q0.ebit * f), pretax: Math.round(q0.pretax * f), ni: Math.round(q0.ni * f) });
  }
  // 시장 국면은 첫 분기마다 굴림
  S.market.phase = 'normal';
  S.board.v0 = valuation(S).value; // 첫 재신임 평가의 기준
  return S;
}

// 1판 저장(v1)을 2판 구조로 채운다. 새 판도 이것으로 기본값을 넣는다.
function migrate(S) {
  S.me = S.me || { cash: 0 };          // 내 개인 통장(구주 매출·매각 대금). 회사 장부와 따로
  S.tl = S.tl || [];                   // 회사 연혁(엔딩 화면용)
  S.pub = S.pub || null;               // 상장 뒤: 주가 등
  S.ipo = S.ipo || null;               // 상장 절차 진행 상태
  S.board = S.board || { promise: null, due: null, emergStake: null };
  S.yb = S.yb || { bad: 0, scandal: 0 }; // 올해 나쁜 결과 수(이사회 평가에 씀)
  S.later = S.later || [];             // 이어지는 사건 일정 [{id, week}]
  S.seen = S.seen || [];               // 최근 본 장면(반복 줄이기)
  S.counters = S.counters || { ev: {}, scenes: 0 };
  S.counters.board = S.counters.board || { votes: 0, fails: 0 };
  S.counters.seenIds = S.counters.seenIds || {};
  S.mile = S.mile || 0;
  S.bal.ia = S.bal.ia || 0; S.invs = S.invs || []; // 6판(B): 신규 투자
  S.idx = S.idx || { cpi: 1, mat: 1, inf: 0.025, lock: null, cpiY: 1 }; // 옛 저장은 1.0에서 시작
  if (!S.lines) { // 2·3판 저장: 지금 생산 칸을 기존 라인으로 나눠 채운다
    const n = Math.max(1, Math.round(S.cap / K.lineSlots)), each = Math.floor(S.cap / n);
    S.lines = []; for (let i = 0; i < n; i++) S.lines.push({ s: i === n - 1 ? S.cap - each * (n - 1) : each, w: (S.week || 0) - 200, ready: -1, on: true, k: 'base' });
  }
  S.v = 2;
  return S;
}
function indexWeek(S, w) {
  const I = S.idx;
  if (w > 0 && w % 48 === 0) { // 새해: 올해 물가 상승률을 굴린다(대개 2~3.5%, 가끔 고물가·저물가)
    const r = rnd(S); I.inf = r < 0.12 ? 0.045 + 0.02 * rnd(S) : r < 0.25 ? 0.005 + 0.01 * rnd(S) : 0.018 + 0.017 * rnd(S);
    I.cpiY = I.cpi;
    S.notes.push('올해 물가는 ' + num(I.inf * 100) + '% 안팎 오를 것으로 봅니다' + (I.inf > 0.04 ? '(고물가)' : I.inf < 0.015 ? '(안정)' : '') + '. 인건비·경비가 따라 오릅니다.');
  }
  I.cpi *= 1 + I.inf / 48;
  I.mat *= Math.exp(0.02 * Math.log(I.cpi / I.mat) + 0.012 * norm(S)); // 원자재는 물가 쪽으로 끌리며 흔들림
  if (w > 0 && w % 12 === 0) { const r = rnd(S); if (r < 0.07) { I.mat *= 1.12; S.notes.push('원자재 시세가 크게 뛰었습니다(+12%).'); } else if (r < 0.13) { I.mat *= 0.9; S.notes.push('원자재 시세가 크게 내렸습니다(−10%).'); } }
  if (flagOn(S, 'matContract')) { if (!I.lock) I.lock = I.mat; } else I.lock = null;
}
function mark(S, text) { // 같은 주에 같은 줄이 또 오면 한 줄로 합쳐 '×2'로 적는다
  const last = S.tl[S.tl.length - 1];
  if (last && last.week === S.week && (last.base || last.text) === text) { last.base = text; last.n = (last.n || 1) + 1; last.text = text + ' ×' + last.n; return; }
  S.tl.push({ week: S.week, text }); if (S.tl.length > 60) S.tl.splice(1, 1);
}
// 눈에 보이는 회사 상태(본사 한눈 보기·결과 칩·성적표가 같은 값을 쓴다)
function look(S) {
  const L = S.lines || [];
  return {
    lines: L.length, building: L.filter((l) => !l.on).length, old: L.filter((l) => l.on && S.week - l.w >= K.oldWeeks).length,
    head: Math.round(K.headBase * S.p.staff * (1 + 0.6 * (Math.max(1, volIdx(S)) - 1))),
    prod: S.prod.length, cust: Math.round(K.custBase * S.st.reach), exp: flagOn(S, 'export'),
    lv: Math.max(1, 1 + Math.floor((S.st.tech - 1) * 20 + 1e-9)), debt: S.bal.debt, inv: (S.invs || []).filter((x) => x.stage !== 'done').length,
  };
}

// 시작 설정용: 같은 회사를 12주 돌려 한 분기 숫자를 얻는다(복제본, 잡음 없음)
function warmQuarter(S0) {
  const S = clone(S0); S.noNoise = true;
  const saveCap = S.week;
  for (let i = 0; i < 12; i++) advanceWeek(S, { quiet: true });
  const q = S.qh.length ? S.qh[S.qh.length - 1] : null;
  return q || { rev: 0, ebit: 0, pretax: 0, ni: 0 };
}

// ---------- 보조 ----------
const volIdx = (S) => { let a = 0, b = 0; for (const p of S.prod) { a += (S.ed[p.id] || 0) * p.price; b += (E_BASE[p.id] || p.base) * p.price; } return b ? a / b : 1; };
const E_BASE = { fryer: 10000, vac: 3000, fan: 2200, hum: 2600, robot: 1500 };
const payrollNow = (S) => cpi(S) * K.payroll * S.p.staff * (1 + 0.6 * (Math.max(1, volIdx(S)) - 1)) * modGet(S, 'payroll');
const flagOn = (S, k) => (S.flags[k] || 0) > S.week;
function modGet(S, k, prod) {
  let m = 1;
  for (const x of S.mods) if (x.k === k && x.until > S.week && (!x.prod || x.prod === prod)) m *= x.mul;
  return m;
}
function expire(S) {
  S.mods = S.mods.filter((x) => x.until > S.week);
  for (const k of Object.keys(S.flags)) if (S.flags[k] <= S.week) delete S.flags[k];
}
const adSpend = (S) => cpi(S) * K.adLv[clamp(S.p.adLevel, 0, 4)] * modGet(S, 'ad');
// 5판(C): 물가·원자재 지수. 물가는 해마다 다른 폭으로 오르고, 원자재는 따로 오르내린다. 장기계약 중엔 계약할 때 값으로 묶인다.
const cpi = (S) => (S.idx ? S.idx.cpi : 1);
const matEff = (S) => (S.idx ? (S.idx.lock || S.idx.mat) : 1);
const capIdx = (S) => (0.5 * cpi(S) + 0.5 * matEff(S)) * { boom: 1.05, normal: 1, bust: 0.95 }[S.market.phase]; // 설비값 = 인건비 반 + 자재 반, 호황엔 설비 업체가 바쁨
const rndNow = (S) => cpi(S) * K.rndLv[clamp(S.p.rndLevel, 0, 3)];
const premNow = (S) => { let p = 0; for (const k of Object.keys(K.prem)) if (flagOn(S, k)) p += K.prem[k]; return cpi(S) * p; };
const rate = (S) => Math.max(0.03, K.baseRate + S.p.rateAdj + S.p.spread);
const creditRoom = (S) => Math.max(0, Math.round((0.6 * (S.bal.ar + S.bal.inv) + 0.5 * S.bal.ppe) * S.st.bankTrust - S.bal.debt));
const stake = (S) => S.sh.mine / S.sh.total;
const weeklyFixed = (S) => {
  return Math.round(S.cap * K.mfgPerSlot * cpi(S)) + Math.round(payrollNow(S)) + Math.round(adSpend(S)) + Math.round(rndNow(S)) + Math.round(premNow(S)) + Math.round(S.bal.debt * rate(S) / 48);
};
const runway = (S) => (S.bal.cash <= 0 ? 0 : S.bal.cash / (4 * weeklyFixed(S)));

function priceNow(S, p) { return p.price * S.p.priceIdx * modGet(S, 'price', p.id) * Math.pow(cpi(S), 0.95); } // 시장 정가는 물가를 95%쯤 따라간다(나머지는 손님 반응을 보며 판매가 결정으로)
function demandOf(S, p, noisy) {
  const st = S.st;
  const m = Math.floor((S.week % 48) / 4);
  const refEff = p.ref * (1 + 0.12 * (st.brand - 1)) * cpi(S); // 손님이 '적당하다'고 느끼는 값도 물가를 따라 오른다
  const pr = priceNow(S, p) / refEff;
  const adM = 1 + 0.16 * Math.log(1 + adSpend(S) / 25);
  const organic = Math.pow(1 + K.mktGrowth / 48, S.week);
  let d = p.base * organic * Math.pow(st.reach * st.brand * st.tech, 0.5) * adM * Math.pow(pr, -p.eps) * K.season[m] * K.phaseDem[S.market.phase] * st.comp * modGet(S, 'demand', p.id) * (flagOn(S, 'export') ? 1.0 : 1.0);
  if (noisy && !S.noNoise) d *= 1 + 0.04 * norm(S);
  return Math.max(0, d);
}
// 가격을 pct% 바꿨을 때 판매량이 몇 % 바뀌는지(첫 제품 기준 안내용)
function priceDemandPct(S, pct) {
  const p = S.prod[0];
  return (Math.pow(1 + pct / 100, -p.eps) - 1) * 100;
}

// ---------- 돈의 움직임(효과에서 부르는 것) ----------
const ops = {
  borrow(S, m, add) { // 돈 빌림. add: 이 대출에만 붙는 가산금리(소수). 평균 가산금리에 섞는다
    m = Math.round(m); if (m <= 0) return 0;
    post(S, [['cash', m], ['debt', -m]], 'debt');
    const d0 = S.bal.debt - m;
    S.p.spread = (d0 * S.p.spread + m * (S.p.spread + (add || 0))) / S.bal.debt;
    return m;
  },
  repay(S, m) { m = Math.min(Math.round(m), S.bal.debt, Math.max(0, S.bal.cash)); if (m <= 0) return 0; post(S, [['debt', m], ['cash', -m]], 'debt'); return m; },
  equity(S, m, pct) { // 새 투자자가 m(M)을 넣고 투자 후 지분 pct%를 가짐
    m = Math.round(m); const f = pct / 100;
    const n = Math.round(S.sh.total * f / (1 - f));
    post(S, [['cash', m], ['capital', -m]], 'equity');
    S.sh.total += n; return n;
  },
  options(S, pct) { S.sh.total += Math.round(S.sh.total * pct / 100); }, // 스톡옵션: 현금 없이 주식 수만 늘어남(내 지분 희석)
  buyback(S, m, pct) { // 회사가 주식을 사서 소각
    m = Math.min(Math.round(m), Math.max(0, S.bal.cash)); const n = Math.round(S.sh.total * pct / 100);
    post(S, [['capital', m], ['cash', -m]], 'equity'); S.sh.total -= n; return m;
  },
  convert(S, m, pct) { // 전환사채가 주식으로: 빚이 자본으로 바뀌고(현금 없음) 새 주식이 생김
    m = Math.min(Math.round(m), S.bal.debt); if (m <= 0) return 0; const f = pct / 100;
    post(S, [['debt', m], ['capital', -m]]); S.sh.total += Math.round(S.sh.total * f / (1 - f)); return m;
  },
  // 6판(B) 신규 투자: 돈이 나가면 투자 자산, 실패하면 손상(현금 없는 손실), 공장·설비가 되면 설비로 옮기고, 지분을 팔면 회수
  invest(S, m) { m = Math.min(Math.round(m), Math.max(0, S.bal.cash)); if (m <= 0) return 0; post(S, [['ia', m], ['cash', -m]], 'capex'); return m; },
  impair(S, m) { m = Math.min(Math.round(m), S.bal.ia); if (m <= 0) return 0; post(S, [['other', m], ['ia', -m]]); eachPer(S, (p) => { p.imp = (p.imp || 0) + m; }); det(S, 'impair', m); return m; },
  iaToPPE(S, m) { m = Math.min(Math.round(m), S.bal.ia); if (m <= 0) return 0; post(S, [['ppe', m], ['ia', -m]]); S.p.invBook = (S.p.invBook || 0) + m; return m; },
  exitInv(S, book, price) { book = Math.min(Math.round(book), S.bal.ia); price = Math.round(price); if (book <= 0) return 0;
    if (price < book) { ops.impair(S, book - price); book = price; }
    if (book > 0) post(S, [['cash', book], ['ia', -book]], 'capex');
    if (price > book) ops.gain(S, price - book); return price; },
  dividend(S, m) { // 배당: 자본에서 현금으로 나감(이 게임은 자본을 한 칸으로 단순화)
    m = Math.min(Math.round(m), Math.max(0, S.bal.cash)); if (m <= 0) return 0;
    post(S, [['capital', m], ['cash', -m]], 'equity'); return m;
  },
  spend(S, m, to, key) { m = Math.round(m); if (m <= 0) return; payExp(S, to === 'cogs' ? 'cogs' : 'sga', m, 'opex', key || 'etc'); },
  gain(S, m) { m = Math.round(m); post(S, [['cash', m], ['other', -m]], 'othop'); det(S, 'gain', m); },
  capex(S, m, slots) { // 설비 투자. 생산 칸이 붙으면 '라인' 하나가 생기고 공사 기간 뒤에 가동된다
    m = Math.round(m); post(S, [['ppe', m], ['cash', -m]], 'capex');
    slots = Math.round(slots || 0); if (slots <= 0) return;
    const k = slots >= 6000 ? 'overseas' : slots < 3000 ? (slots < 1500 ? 'bad' : 'used') : 'new';
    S.lines.push({ s: slots, w: S.week, ready: S.week + K.buildWeeks, on: false, k });
  },
  writeoffAR(S, m) { m = Math.min(Math.round(m), S.bal.ar); if (m <= 0) return 0; post(S, [['sga', m], ['ar', -m]]); det(S, 'baddebt', m); return m; },
  writedownInv(S, m) { // 재고 평가손실. 제품별 재고 금액 비율대로 줄인다
    m = Math.min(Math.round(m), S.bal.inv); if (m <= 0) return 0;
    let left = m; const tot = S.bal.inv;
    S.prod.forEach((p, i) => {
      let x = i === S.prod.length - 1 ? left : Math.round(m * p.val / tot);
      x = Math.min(x, p.val, left); p.val -= x; left -= x;
    });
    const done = m - left; post(S, [['cogs', done], ['inv', -done]]); det(S, 'invloss', done); return done;
  },
};

// ---------- 한 주 ----------
function advanceWeek(S, o) {
  o = o || {};
  const w = S.week, P = S.p, st = S.st, b = S.bal;
  S.per.w = newPer(S);
  expire(S);
  const info = { week: w, rev: 0, sold: {}, missed: {}, util: 0, rescue: null };
  // 시장 국면: 분기 첫 주에 굴림
  if (w > 0 && w % 12 === 0 && !S.noNoise) {
    const ph = S.market.phase, r = rnd(S);
    let nx = ph;
    if (ph === 'normal') nx = r < 0.17 ? 'boom' : r < 0.31 ? 'bust' : 'normal';
    else if (ph === 'boom') nx = r < 0.40 ? 'normal' : r < 0.46 ? 'bust' : 'boom';
    else nx = r < 0.40 ? 'normal' : 'bust';
    if (nx !== ph) { S.market = { phase: nx, since: w }; S.notes.push('시장 국면이 ' + K.phaseName[ph] + '에서 ' + K.phaseName[nx] + '으로 바뀌었습니다.'); }
  }
  for (const l of S.lines) if (!l.on && l.ready <= w) { l.on = true; S.cap += l.s; S.notes.push('새 라인이 가동을 시작했습니다(라인 ' + S.lines.filter((x) => x.on).length + '개).'); }
  if (!S.noNoise) indexWeek(S, w);
  if (S.p.invBook) S.p.invBook = Math.round(S.p.invBook * (1 - 1 / 96));
  st.comp += (1 - st.comp) * 0.03;
  st.tech = clamp(st.tech + 0.0004 * P.rndLevel - 0.003 * (st.tech - 1), 0.8, 3);
  st.brand = clamp(st.brand - 0.004 * (st.brand - 1), 0.5, 3);
  st.reach = clamp(st.reach - 0.0012 * (st.reach - 1), 0.5, 4);
  st.morale = clamp(st.morale + (72 - st.morale) * 0.02, 0, 100);

  // 1) 외상 회수·매입대금 지급(주초 잔액 기준)
  const arW = Math.max(1, P.arDays / 7) * modGet(S, 'arSlow');
  const col = Math.min(b.ar, Math.round(b.ar / arW));
  if (col > 0) post(S, [['cash', col], ['ar', -col]], 'cust');
  const pay = Math.min(b.ap, Math.round(b.ap / (K.apWeeks * modGet(S, 'apWeeks'))));
  if (pay > 0) post(S, [['ap', pay], ['cash', -pay]], 'supp');

  // 2) 생산
  const dem = {}; let wantTot = 0; const want = {};
  for (const p of S.prod) {
    const dn = demandOf(S, p, true); dem[p.id] = dn;
    S.ed[p.id] = S.ed[p.id] * 0.8 + demandOf(S, p, false) * 0.2;
    const ed = S.ed[p.id];
    let x = ed * P.prodStance + Math.max(0, ed * (2 + P.safetyWk) - p.units) * 0.3;
    x = Math.max(0, x); want[p.id] = x; wantTot += x * p.slot;
  }
  const capNow = S.cap * modGet(S, 'prodCap');
  const scale = wantTot > capNow ? capNow / wantTot : 1;
  let used = 0;
  for (const p of S.prod) {
    const q = Math.round(want[p.id] * scale);
    if (q <= 0) continue;
    used += q * p.slot;
    const mat = Math.round(q * p.mat * matEff(S) * modGet(S, 'mat') / 1000);
    const proc = Math.round(q * p.proc * cpi(S) * modGet(S, 'proc') / 1000);
    post(S, [['inv', mat + proc], ['ap', -mat], ['cash', -proc]], 'supp');
    p.units += q; p.val += mat + proc;
    eachPer(S, (pp) => { pp.units[p.id] = (pp.units[p.id] || 0) + q; });
  }
  info.util = used / S.cap; S.lastUtil = info.util;
  // 3) 판매
  let rev = 0;
  for (const p of S.prod) {
    const want0 = Math.round(dem[p.id]);
    const sold = Math.min(p.units, want0);
    const missed = want0 - sold;
    const price = priceNow(S, p);
    const r = Math.round(sold * price / 1000);
    const cost = sold >= p.units ? p.val : Math.round(p.val * sold / p.units);
    post(S, [['ar', r], ['rev', -r]]);
    if (cost > 0) post(S, [['cogs', cost], ['inv', -cost]]);
    p.units -= sold; p.val -= cost;
    rev += r; info.sold[p.id] = sold; info.missed[p.id] = missed;
    eachPer(S, (pp) => { pp.sold[p.id] = (pp.sold[p.id] || 0) + sold; pp.missed[p.id] = (pp.missed[p.id] || 0) + missed; });
  }
  info.rev = rev;
  // 4) 비용
  payExp(S, 'cogs', Math.round(S.cap * K.mfgPerSlot * cpi(S) * modGet(S, 'mfg')), 'opex', 'mfg');
  const dep = Math.round(b.ppe * K.depRate);
  if (dep > 0) { post(S, [['cogs', dep], ['ppe', -dep]]); det(S, 'dep', dep); eachPer(S, (p) => { p.dep += dep; }); }
  payExp(S, 'sga', payrollNow(S), 'opex', 'payroll');
  payExp(S, 'sga', adSpend(S), 'opex', 'ad');
  payExp(S, 'sga', rndNow(S), 'opex', 'rnd');
  const prem = premNow(S);
  payExp(S, 'sga', prem, 'opex', 'prem');
  payExp(S, 'sga', rev * K.commRate, 'opex', 'comm');
  payExp(S, 'intx', b.debt * rate(S) / 48, 'int', 'int');

  // 5) 분기 끝이면 세금
  if (w % 12 === 11) {
    const pt = pretax(S.per.q.pl);
    const taxable = Math.max(0, pt - P.lossCarry);
    P.lossCarry = pt < 0 ? P.lossCarry - pt : Math.max(0, P.lossCarry - pt);
    const tax = Math.round(taxable * K.taxRate);
    if (tax > 0) payExp(S, 'tax', tax, 'tax', 'tax');
  }
  // 6) 현금 바닥이면 긴급 조달
  if (b.cash < 0) info.rescue = rescue(S);
  info.cash = b.cash;
  const errs = audit(S, S.per.w, '주'); if (errs.length) throw new Error('회계 검사 실패(주 ' + w + '): ' + errs.join(' / '));
  S.week++;
  const monthEnd = w % 4 === 3, qEnd = w % 12 === 11;
  if (monthEnd) info.month = closeMonth(S, o);
  if (qEnd) info.quarter = closeQuarter(S, o);
  if (S.pub) pxWeek(S, qEnd);
  checkOver(S);
  return info;
}

// ---------- 긴급 조달 ----------
function rescue(S) {
  const b = S.bal; const out = {};
  let short = -b.cash;
  const room = creditRoom(S);
  const take = Math.min(room, short + K.cushion);
  if (take > 0) {
    ops.borrow(S, take, 0.03); out.loan = take;
    S.st.bankTrust = clamp(S.st.bankTrust - K.rescueTrust, 0.5, 1.5); // 긴급 대출을 쓸수록 다음 한도가 준다
    S.notes.push('현금이 모자라 은행에서 긴급 대출 ' + eok(take) + '을 받았습니다(금리 가산, 은행 신뢰 하락).');
  }
  if (b.cash >= 0) { S.p.rescued++; return out; }
  // 구제 투자자는 '살아날 회사'에만, 두 번까지만 돈을 댄다: 최근 4분기 영업이익이 흑자이거나 회사 가치가 기준 이상
  const v = valuation(S);
  S.p.bailouts = S.p.bailouts || 0;
  if (S.p.bailouts < K.bailoutMax && (S.p.bailouts === 0 || v.ebit4 > 0 || v.value >= K.bailoutVal)) { // 첫 번째는 누구나, 두 번째는 살아날 회사만
    S.p.bailouts++;
    const amt = -b.cash + 3000;
    const pre = 0.4 * v.value;
    const pct = amt / (pre + amt) * 100;
    ops.equity(S, amt, pct); out.equity = amt; out.pct = pct; S.p.rescued++;
    mark(S, '구제 투자 ' + eok(amt) + ' (지분 ' + num(pct) + '% 내줌)');
    S.notes.push('은행도 막혀 구제 투자를 받았습니다: ' + eok(amt) + ', 지분 ' + num(pct) + '%를 내줬습니다(내 지분 ' + num(stake(S) * 100) + '%).');
    return out;
  }
  S.over = { kind: 'bankrupt', text: '현금이 바닥났고 은행도 투자자도 돈을 대주지 않았습니다' + (S.p.bailouts >= K.bailoutMax ? '(구제 투자는 이미 두 번 받았습니다)' : '(적자 회사라 구제 투자자가 없었습니다)') + '. 회사는 법정관리로 넘어갔습니다.' };
  out.bankrupt = true; return out;
}
// 해임은 한 길뿐이다: 이사회(상장 뒤엔 주주총회) 표결. 지분이 30% 밑으로 떨어지면 긴급 이사회를 잡아 둔다.
function checkOver(S) {
  if (S.over || S.pub) return;
  const s = stake(S), b = S.board;
  if (s < K.oustStake && !b.due && (b.emergStake === null || s < b.emergStake - 0.03)) b.due = 'emergency';
}

// ---------- 상장 뒤 주가 ----------
// 주가는 '회사 가치 ÷ 주식 수'(적정가)로 천천히 끌려가고, 매주 흔들리며, 분기 실적이 나오면 한 번 뛴다.
const fairPx = (S) => valuation(S).value * 1e6 / S.sh.total;
const mcap = (S) => (S.pub ? Math.round(S.pub.px * S.sh.total / 1e6) : valuation(S).value);
function pxWeek(S, qEnd) {
  const P = S.pub; if (!P) return;
  const drift = { boom: 0.002, normal: 0, bust: -0.003 }[S.market.phase];
  let x = Math.log(Math.max(1, fairPx(S)) / P.px) * 0.07 + drift + 0.03 * norm(S);
  if (qEnd && S.qh.length >= 2) {
    const a = S.qh[S.qh.length - 1].ni, b = S.qh[S.qh.length - 2].ni;
    x += clamp((a - b) / Math.max(Math.abs(b), 1000) * 0.06, -0.09, 0.09);
  }
  P.prev = P.px; P.px = Math.max(100, Math.round(P.px * Math.exp(x)));
  P.hi = Math.max(P.hi, P.px); P.lo = Math.min(P.lo, P.px);
}

// ---------- 검사 ----------
function audit(S, per, label) {
  const e = []; const b = S.bal, s = per.start;
  const assets = b.cash + b.ar + b.inv + b.ppe + (b.ia || 0), liab = b.ap + b.debt;
  const nq = ni(S.per.q.pl);
  if (assets !== liab + b.capital + b.re + nq) e.push(`재무상태표 불일치 자산 ${assets} ≠ 부채 ${liab} + 자본 ${b.capital + b.re + nq}`);
  if (S.prod.reduce((a, p) => a + p.val, 0) !== b.inv) e.push('재고 계정과 제품별 재고 합이 다름');
  const dCash = b.cash - s.cash;
  const cf = per.cf;
  const direct = sum(Object.values(cf));
  if (direct !== dCash) e.push(`${label}: 현금 변동 ${dCash} ≠ 들어온 돈-나간 돈 ${direct}`);
  const NI = ni(per.pl);
  const cfoI = NI + per.dep + (per.imp || 0) - (b.ar - s.ar) - (b.inv - s.inv) + (b.ap - s.ap);
  const cfoD = cf.cust + cf.supp + cf.opex + cf.int + cf.tax + cf.othop;
  const cfiI = -((b.ppe - s.ppe) + per.dep + ((b.ia || 0) - (s.ia || 0)) + (per.imp || 0)), cfiD = cf.capex;
  const cffI = (b.debt - s.debt) + (b.capital - s.capital), cffD = cf.debt + cf.equity;
  if (cfoI !== cfoD) e.push(`${label}: 영업현금 이익조정 ${cfoI} ≠ 직접 ${cfoD}`);
  if (cfiI !== cfiD) e.push(`${label}: 투자현금 ${cfiI} ≠ ${cfiD}`);
  if (cffI !== cffD) e.push(`${label}: 재무현금 ${cffI} ≠ ${cffD}`);
  if (cfoI + cfiI + cffI !== dCash) e.push(`${label}: 이익조정 방식 합 ${cfoI + cfiI + cffI} ≠ 현금 변동 ${dCash}`);
  return e;
}

function bsErrors(S) {
  const b = S.bal, e = [];
  const assets = b.cash + b.ar + b.inv + b.ppe + (b.ia || 0), liab = b.ap + b.debt;
  if (assets !== liab + b.capital + b.re + ni(S.per.q.pl)) e.push('재무상태표 불일치');
  if (S.prod.reduce((a, p) => a + p.val, 0) !== b.inv) e.push('재고 불일치');
  for (const k of ['cash', 'ar', 'inv', 'ppe', 'ia', 'ap', 'debt', 'capital']) if (!Number.isInteger(b[k])) e.push(k + ' 정수 아님');
  if (b.ar < 0 || b.inv < 0 || b.ap < 0 || b.debt < 0) e.push('음수 잔액');
  return e;
}

// ---------- 회사 가치 ----------
function valuation(S) {
  const h = S.qh, n = h.length;
  const t4 = h.slice(n - 4), p4 = h.slice(n - 8, n - 4);
  const rev4 = sum(t4.map((x) => x.rev)), ebit4 = sum(t4.map((x) => x.ebit));
  const prev4 = sum(p4.map((x) => x.rev));
  const growth = prev4 > 0 ? (rev4 / prev4 - 1) * 100 : 0;
  const g = clamp(growth, -20, 60);
  const evEbit = clamp(13 + 0.32 * g, 7, 28);
  const psr = clamp(1.22 + 0.032 * g, 0.5, 3.0);
  const pm = K.phaseMult[S.market.phase] * (0.9 + 0.1 * S.st.invTrust);
  const margin = rev4 > 0 ? ebit4 / rev4 : 0;
  const wP = clamp(margin / 0.10, 0, 1);
  const evP = Math.max(0, ebit4) * evEbit * pm, evS = rev4 * psr * pm;
  const ev = wP * evP + (1 - wP) * evS;
  const value = Math.max(0, Math.round(ev + S.bal.cash - S.bal.debt + (S.bal.ia || 0) + (S.p.invBook || 0))); // 투자 자산은 장부가로, 투자로 생긴 설비는 아직 이익에 안 잡힌 만큼(약 2년에 걸쳐 줄어듦) 더함
  return { value, ev: Math.round(ev), evP: Math.round(evP), evS: Math.round(evS), wP, rev4, ebit4, growth, evEbit: evEbit * (pm), psr: psr * pm, evEbit0: evEbit, psr0: psr, pm, margin, cash: S.bal.cash, debt: S.bal.debt };
}

// ---------- 월·분기 마감 ----------
const ebitOf = (pl) => pl.rev - pl.cogs - pl.sga;

function closeMonth(S, o) {
  const per = S.per.m, errs = audit(S, per, '월');
  if (errs.length) throw new Error('회계 검사 실패(월): ' + errs.join(' / '));
  const b = S.bal, s = per.start;
  const rec = {
    week: S.week, label: monthLabel(S.week - 1), rev: per.pl.rev, cogs: per.pl.cogs, sga: per.pl.sga, ebit: ebitOf(per.pl), pretax: pretax(per.pl),
    cash0: s.cash, cash1: b.cash, dCash: b.cash - s.cash, ar: b.ar, dAr: b.ar - s.ar, inv: b.inv, dInv: b.inv - s.inv, ap: b.ap, dAp: b.ap - s.ap, debt: b.debt,
    sold: Object.assign({}, per.sold), missed: Object.assign({}, per.missed), d: Object.assign({}, per.d), cf: Object.assign({}, per.cf), dep: per.dep,
  };
  const prev = S.hist.m[S.hist.m.length - 1];
  rec.prev = prev ? { rev: prev.rev, ebit: prev.ebit } : null;
  S.hist.m.push(rec); if (S.hist.m.length > 24) S.hist.m.shift();
  S.per.m = newPer(S);
  return rec;
}

function closeQuarter(S, o) {
  const per = S.per.q, errs = audit(S, per, '분기');
  if (errs.length) throw new Error('회계 검사 실패(분기): ' + errs.join(' / '));
  const b = S.bal, s = per.start, pl = per.pl, cf = per.cf;
  const NI = ni(pl);
  const rq = { label: quarterLabel(S.week - 1), rev: pl.rev, ebit: ebitOf(pl), pretax: pretax(pl), ni: NI };
  const prevVal = valuation(S).value; // 마감 전 값(새 분기 숫자 반영 전)
  S.qh.push({ label: rq.label, rev: rq.rev, ebit: rq.ebit, pretax: rq.pretax, ni: rq.ni });
  if (S.qh.length > 40) S.qh.shift();
  const val = valuation(S);
  const equity = b.capital + b.re + NI;
  const cfo = cf.cust + cf.supp + cf.opex + cf.int + cf.tax + cf.othop;
  const rpt = {
    label: rq.label, week: S.week,
    bs: { cash: b.cash, ar: b.ar, inv: b.inv, ppe: b.ppe, ia: b.ia, assets: b.cash + b.ar + b.inv + b.ppe + b.ia, debt: b.debt, ap: b.ap, liab: b.debt + b.ap, equity },
    bs0: { cash: s.cash, ar: s.ar, inv: s.inv, ppe: s.ppe, ia: s.ia || 0, debt: s.debt, ap: s.ap },
    pl: { rev: pl.rev, cogs: pl.cogs, gp: pl.rev - pl.cogs, sga: pl.sga, ebit: ebitOf(pl), intx: pl.intx, other: pl.other, pretax: pretax(pl), tax: pl.tax, ni: NI, d: Object.assign({}, per.d) },
    cf: { cfo, cfi: cf.capex, cff: cf.debt + cf.equity, d: Object.assign({}, cf), dCash: b.cash - s.cash, dep: per.dep, ar: -(b.ar - s.ar), inv: -(b.inv - s.inv), ap: b.ap - s.ap },
    idx: { cpi: cpi(S), mat: matEff(S) }, val, stake: stake(S), myValue: Math.round(mcap(S) * stake(S)), mcap: S.pub ? mcap(S) : null, phase: S.market.phase, runway: runway(S),
    sold: Object.assign({}, per.sold), missed: Object.assign({}, per.missed),
  };
  const last = S.rpt[S.rpt.length - 1];
  const pq = S.qh[S.qh.length - 2] || { rev: pl.rev, ni: NI, ebit: ebitOf(pl) };
  rpt.look = look(S);
  rpt.prev = last ? { val: last.val.value, myValue: last.myValue, rev: last.pl.rev, ni: last.pl.ni, ebit: last.pl.ebit, cash: last.bs.cash, stake: last.stake, look: last.look, cogsR: last.pl.rev ? last.pl.cogs / last.pl.rev : null } : { val: prevVal, myValue: Math.round(prevVal * 0.56), rev: pq.rev, ni: pq.ni, ebit: pq.ebit, cash: s.cash, stake: 0.56 };
  rpt.listing = listing(S, val);
  rpt.grade = grade(rpt);
  S.rpt.push(rpt); if (S.rpt.length > 12) S.rpt.shift();
  S.hist.q.push({ label: rq.label, rev: rq.rev, ni: NI, val: val.value, cash: b.cash, grade: rpt.grade });
  const MILE = [200000, 300000, 500000, 1000000, 2000000, 5000000];
  while (S.mile < MILE.length && val.value >= MILE[S.mile]) { mark(S, rq.label + ' 회사 가치 ' + eok(MILE[S.mile]) + ' 돌파'); S.mile++; }
  // 마감: 분기 손익을 이익잉여금으로
  b.re += NI;
  if (equity < 0) S.negEq++; else S.negEq = 0;
  if (S.negEq >= 2 && !S.over) S.over = { kind: 'bankrupt', text: '자본이 두 분기 연속 마이너스(자본잠식)가 되어 채권단이 경영을 넘겨받았습니다.' };
  S.per.q = newPer(S);
  return rpt;
}

function listing(S, val) {
  const h = S.qh, n = h.length;
  const pre4 = sum(h.slice(n - 4).map((x) => x.pretax));
  const eq = S.bal.capital + S.bal.re + ni(S.per.q.pl);
  const last2 = h.slice(n - 2).every((x) => x.ni > 0);
  const items = [
    { t: '최근 4분기 세전이익 ' + eok(12000 * cpi(S)) + ' 이상', now: eok(pre4), ok: pre4 >= 12000 * cpi(S) },
    { t: '자기자본 ' + eok(40000 * cpi(S)) + ' 이상', now: eok(eq), ok: eq >= 40000 * cpi(S) },
    { t: '연 매출 성장률 ' + K.list.growth + '% 이상', now: num(val.growth) + '%', ok: val.growth >= K.list.growth },
    { t: '내 지분 ' + Math.round(K.list.stake * 100) + '% 이상(경영권)', now: num(stake(S) * 100) + '%', ok: stake(S) >= K.list.stake },
    { t: '최근 두 분기 연속 흑자', now: last2 ? '예' : '아니오', ok: last2 },
    { t: '버틸 수 있는 달 4개월 이상', now: num(runway(S)) + '개월', ok: runway(S) >= 4 },
  ];
  return { items, ok: items.every((x) => x.ok), capOk: val.value >= listVal(S), vcap: val.value };
}
// 상장 문턱·목표는 실질 기준: 처음 금액 × 그 해 물가(화면에 그 해 금액과 이유를 보인다)
function listVal(S) { return Math.round(K.list.val * cpi(S)); }
function goalVal(S, base) { return Math.round(base * cpi(S));
}
function grade(r) {
  let s = 0;
  const dv = r.prev.val > 0 ? r.val.value / r.prev.val - 1 : 0;
  s += dv > 0.08 ? 2 : dv > 0 ? 1 : dv > -0.05 ? 0 : -1;
  s += r.pl.ni > 0 ? 1 : -1;
  s += r.runway >= 6 ? 1 : r.runway >= 3 ? 0 : -1;
  return s >= 4 ? 'A' : s >= 2 ? 'B' : s >= 0 ? 'C' : s >= -2 ? 'D' : 'F';
}

function monthLabel(w) { const m = Math.floor((w % 48) / 4); return (Math.floor(w / 48) + 1) + '년차 ' + (m + 1) + '월'; }
function weekLabel(w) { const wi = w % 48; return (Math.floor(w / 48) + 1) + '년차 ' + (Math.floor(wi / 4) + 1) + '월 ' + ((w % 4) + 1) + '주'; }
function quarterLabel(w) { const q = Math.floor((w % 48) / 12); return (Math.floor(w / 48) + 1) + '년차 ' + (q + 1) + '분기'; }

// 경영 지표 요약(화면·조건용)
function snapshot(S) {
  const v = valuation(S);
  return { cash: S.bal.cash, stake: stake(S), value: v.value, runway: runway(S), val: v };
}

C.engine = { bsErrors, K, rnd, norm, clone, clamp, sum, eok, num, newGame, advanceWeek, post, ops, audit, valuation, runway, stake, creditRoom, flagOn, modGet, demandOf, priceDemandPct, priceNow, adSpend, rate, weeklyFixed, snapshot, listing, monthLabel, quarterLabel, ni, pretax, ebitOf, PRODUCTS, checkOver, rescue, migrate, mark, mcap, fairPx, look, weekLabel, cpi, matEff, capIdx, listVal, goalVal };
if (typeof module !== 'undefined') module.exports = C.engine;
})(typeof window !== 'undefined' ? window : globalThis);
