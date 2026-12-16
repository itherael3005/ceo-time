// 진행자: 장면 고르기, 조건·대사 식 계산, 효과 적용, 임원 회의와 급한 보고 일정, 한 주의 흐름.
// 장면 글은 data/*.js 에 있고, 여기는 그 자료를 읽어 돌리기만 한다. (조건 식은 new Function 으로 계산: 자료는 우리 파일)
(function (G) {
const C = G.CEO = G.CEO || {};
const E = C.engine;
const { ops, num, eok, clamp } = E;

const NAMES = ['한결전자', '새봄가전', '다온리빙', '으뜸테크', '하늬전자', '보람가전', '이든리빙', '나래전자', '푸른살림', '해솔전자'];

// ---------- 식 계산 ----------
const cache = new Map();
function compile(expr) {
  let f = cache.get(expr);
  if (!f) { f = new Function('V', 'with(V){return (' + expr + ');}'); cache.set(expr, f); }
  return f;
}
function ev(expr, V) {
  if (typeof expr === 'number' || typeof expr === 'boolean') return expr;
  try { return compile(String(expr))(V); } catch (e) { throw new Error('식 오류 [' + expr + '] ' + e.message); }
}
function tpl(str, V) {
  if (str === undefined || str === null) return '';
  return String(str).replace(/\{([^{}]+)\}/g, (m, ex) => {
    const x = ev(ex, V);
    if (typeof x === 'number') return num(x);
    return x === undefined || x === null ? '' : String(x);
  });
}

function buildV(S) {
  const b = S.bal, v = E.valuation(S);
  const f = {};
  for (const k of Object.keys(S.flags)) if (S.flags[k] > S.week) f[k] = true;
  const last = S.hist.m[S.hist.m.length - 1];
  const wi = S.week % 48;
  const V = {
    cash: b.cash / 100, ar: b.ar / 100, inv: b.inv / 100, ppe: b.ppe / 100, ap: b.ap / 100, debt: b.debt / 100,
    equity: (b.capital + b.re + E.ni(S.per.q.pl)) / 100,
    val: v.value / 100, stake: E.stake(S) * 100, runway: E.runway(S),
    rev1: last ? last.rev / 100 : 150 / 12 * 4, ebit1: last ? last.ebit / 100 : 0,
    util: S.lastUtil || 0.8, week: S.week, wk: (S.week % 4) + 1, mon: Math.floor(wi / 4) + 1, yr: Math.floor(S.week / 48) + 1,
    mkt: S.market.phase, f, p: S.p, st: S.st, energy: S.st.energy, nprod: S.prod.length,
    room: E.creditRoom(S) / 100, rate: E.rate(S) * 100, cap: S.cap,
    myval: v.value / 100 * E.stake(S),
    listOk: E.listing(S, v).ok,
    n: num, rndCost: E.K.rndLv[clamp(S.p.rndLevel, 0, 3)] / 100,
    dem: (pct) => E.priceDemandPct(S, pct),
    adCost: E.adSpend(S) / 100,
    min: Math.min, max: Math.max, round: Math.round,
    listed: !!S.pub, ipv: () => C.corp.ipoView(S), bdv: () => C.corp.boardView(S),
    lines: (S.lines || []).length, oldLines: E.look(S).old, kx: E.capIdx(S), cpi: E.cpi(S),
  };
  // 재고가 몇 주치인가
  const ed = S.prod.reduce((a, p) => a + S.ed[p.id] * p.slot, 0) || 1;
  const stockSlots = S.prod.reduce((a, p) => a + p.units * p.slot, 0);
  V.stockWk = stockSlots / ed;
  V.fixedWk = E.weeklyFixed(S) / 100;
  const L = E.listing(S, v); V.listN = L.items.filter((i) => i.ok).length; V.listMiss = L.items.filter((i) => !i.ok).map((i) => i.t).join(', ');
  // 회사 단계와 상태(장면 조건에 씀)
  V.stage = S.pub ? 'public' : (S.ipo || v.value >= 600000 || (V.listN >= 5 && v.value >= 400000)) ? 'prep' : (v.value >= 180000 || V.yr >= 3) ? 'growth' : 'early';
  V.lowcash = V.runway < 3 || V.cash < 30;
  V.overstaff = S.p.staff > 1.08 && V.util < 0.8;
  V.rival = S.st.comp < 0.96 || !!f.rival;
  V.highrate = V.rate > 7;
  V.pxp = S.pub ? (S.pub.px / S.pub.px0 - 1) * 100 : 0;
  V.px = S.pub ? S.pub.px : 0;
  return V;
}
// 같은 장면이라도 글을 돌려 쓴다: {alt:[...]} 줄은 (씨앗, 주, 장면)으로 정해진 하나를 고른다(그릴 때마다 같음)
function hash(a, b, s) { let h = (a ^ Math.imul(b + 1, 2654435761)) >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }

// 이 장면을 전에 몇 번 골랐나(말 판을 돌리는 순서. 게임 난수를 쓰지 않는다)
const timesSeen = (S, id) => (S.counters && S.counters.seenIds && S.counters.seenIds[id]) || 0;
// 원래 글과 data/variants.js 의 말 판을 차례로 돈다. {if,lines} 는 조건이 맞을 때만 낀다.
function pickLines(S, id, base, V) {
  const more = ((C.data.variants || {})[id] || []).filter((x) => Array.isArray(x) || ev(x.if, V)).map((x) => (Array.isArray(x) ? x : x.lines));
  const pool = [base].concat(more), n = timesSeen(S, id);
  return { lines: pool[n % pool.length], turn: Math.floor(n / pool.length) };
}

// ---------- 효과 ----------
const LBL = {
  'p.arDays': ['외상 기간', '일'], 'p.prodStance': ['생산 기조', ''], 'p.priceIdx': ['판매가', ''], 'p.adLevel': ['광고 단계', ''], 'p.rndLevel': ['연구개발 단계', ''],
  'p.safetyWk': ['안전 재고', '주치'], 'p.staff': ['인력 규모', ''], 'p.conc': ['큰 거래처 쏠림', ''],
  'st.brand': ['브랜드', ''], 'st.reach': ['판로', ''], 'st.tech': ['기술력', ''], 'st.morale': ['직원 사기', ''], 'st.energy': ['대표 체력', ''],
  'st.bankTrust': ['은행 신뢰', ''], 'st.invTrust': ['투자자 신뢰', ''], 'st.custTrust': ['거래처 신뢰', ''], 'st.comp': ['경쟁 압력', ''],
};
const MODL = { apWeeks: '대금 지급 기간', demand: '판매', mat: '원자재값', proc: '가공비', prodCap: '생산 능력', price: '판매가', payroll: '인건비', arSlow: '외상 회수 속도', mfg: '공장 고정비', ad: '광고 효과 비용' };
const FLAGL = { drill: '사고 대응 훈련', forewarned: '경쟁 대비', epr: '포장재 대응', fireSafe: '방재 설비', chipStock: '칩 선매입', preCert: '사전 시험', pbPrep: '자사 판촉', priorArt: '선행기술 조사', selfCheck: '자체 재측정', rival: '경쟁사 진입', reg: '규제 대응 완료', secure: '보안 점검', ipoPitch: '증권사 수수료 할인', unionAngry: '노조 불만', creditIns: '신용보험', ins: '제조물 보험', fxHedge: '환율 고정', matContract: '원자재 장기계약', retain: '핵심 인력 성과급', maint: '설비 정비 강화', fixedRate: '고정금리', certified: '안전 인증', intel: '경쟁사 정보', export: '해외 판로', listingPrep: '상장 준비팀', creditLine: '한도 약정' };

// 도장 장면을 붙일 '계약·제도' 깃발(보험·계약·인증·제도 도입)
const CONTRACT = new Set(['creditIns', 'ins', 'fxHedge', 'matContract', 'retain', 'maint', 'fixedRate', 'certified', 'creditLine', 'export', 'listingPrep', 'reg', 'epr', 'fireSafe', 'secure', 'drill', 'intel', 'forewarned']);
function getPath(S, path) { const [a, k] = path.split('.'); return [S[a], k]; }
const M = (x) => Math.round(x * 100);

// X: { shows: 결과 칩 글, anims: 과정 장면, text: 결과 글을 바꿔 쓸 때 }
function applyFx(S, fx, V, X) {
  const shows = X.shows;
  for (const f of fx || []) {
    if (f.if !== undefined) { applyFx(S, ev(f.if, V) ? f.then : f.else, V, X); continue; }
    const val = (k) => ev(f[k], V);
    switch (f.op) {
      case 'ipo': case 'board': case 'sell': C.corp.act(S, f, X); break;
      case 'inv': C.invest.act(S, f, X); break;
      case 'convert': { const x = ops.convert(S, M(val('amt')), val('pct')); if (x) { shows.push('빚 ' + eok(x) + ' → 주식'); E.mark(S, '전환사채 ' + eok(x) + ' 주식 전환'); X.anims.push({ a: 'stamp', t: '전환', s: '빚 ' + eok(x) + ' → 주식' }); } break; }
      case 'dividend': { const x = ops.dividend(S, M(val('amt'))); if (x) { shows.push('배당 ' + eok(x)); X.anims.push({ a: 'stamp', t: '배당', s: '배당 ' + eok(x) }); } break; }
      case 'renew': { // 가장 오래된 라인을 새것으로
        const on = S.lines.filter((l) => l.on).sort((a, b) => a.w - b.w)[0];
        if (on) { on.w = S.week; on.k = 'new'; shows.push('낡은 라인 1개 교체'); E.mark(S, '낡은 라인 교체'); X.anims.push({ a: 'build', n: on.s, renew: true }); }
        break;
      }
      case 'later': S.later.push({ id: f.id, week: S.week + (f.weeks || 8) }); break;
      case 'px': if (S.pub) { const m = val('mul'); S.pub.px = Math.max(100, Math.round(S.pub.px * m)); shows.push('주가 ' + (m >= 1 ? '+' : '') + num((m - 1) * 100) + '%'); } break;
      case 'cashout': { // 내 주식 일부를 팖: 회사 장부와 무관, 내 통장으로
        const pct = val('pct') / 100, n = Math.min(S.sh.mine, Math.round(S.sh.total * pct));
        const amt = Math.round(E.mcap(S) * (n / S.sh.total) * (1 - (f.disc || 0)));
        S.sh.mine -= n; S.me.cash += amt; E.mark(S, '내 지분 ' + num(pct * 100) + '% 매각 ' + eok(amt));
        shows.push('내 통장 +' + eok(amt)); X.anims.push({ a: 'stamp', t: '매도', s: '내 지분 ' + num(pct * 100) + '% 매각' }); break;
      }
      case 'borrow': { const x = ops.borrow(S, M(val('amt')), f.add); if (x) X.anims.push({ a: 'loan', amt: x / 100 }); break; }
      case 'repay': { const x = ops.repay(S, M(val('amt'))); if (x) X.anims.push({ a: 'loan', amt: x / 100, repay: true }); break; }
      case 'equity': ops.equity(S, M(val('amt')), val('pct')); E.mark(S, '투자 유치 ' + num(val('amt')) + '억 (지분 ' + num(val('pct')) + '% 내줌)'); X.anims.push({ a: 'stamp', t: '계약', s: '투자 ' + num(val('amt')) + '억 · 지분 ' + num(val('pct')) + '%' }); break;
      case 'options': ops.options(S, val('pct')); shows.push('스톡옵션 ' + num(val('pct')) + '% 발행'); break;
      case 'buyback': ops.buyback(S, M(val('amt')), val('pct')); X.anims.push({ a: 'stamp', t: '소각', s: '자사주 ' + num(val('pct')) + '% 소각' }); break;
      case 'spend': ops.spend(S, M(val('amt') * costF(S, f)), f.to, f.key); break;
      case 'gain': ops.gain(S, M(val('amt'))); break;
      case 'capex': ops.capex(S, M(val('amt') * costF(S, f)), f.slots !== undefined ? val('slots') : 0); if (f.slots && val('slots') > 0) { shows.push('생산 능력 +' + num(val('slots')) + '칸(' + E.K.buildWeeks + '주 뒤 가동)'); E.mark(S, (val('slots') >= 6000 ? '해외 공장 인수' : val('slots') >= 3000 ? '새 생산 라인 착공' : '중고 라인 도입') + ' (' + num(val('amt')) + '억)'); X.anims.push({ a: 'build', n: val('slots') }); } else if (val('amt') >= 2) X.anims.push({ a: 'build', n: 0, s: '설비 투자 ' + num(Math.round(val('amt') * costF(S, f) * 10) / 10) + '억' }); break;
      case 'wo': { const x = ops.writeoffAR(S, M(val('amt'))); if (x) shows.push('받을 돈 ' + eok(x) + ' 손실'); break; }
      case 'wd': { const x = ops.writedownInv(S, M(val('amt'))); if (x) shows.push('재고 ' + eok(x) + ' 폐기'); break; }
      case 'set': case 'add': case 'mul': {
        const [o, k] = getPath(S, f.k); const old = o[k]; const x = val('v');
        let nv = f.op === 'set' ? x : f.op === 'add' ? old + x : old * x;
        if (f.min !== undefined) nv = Math.max(f.min, nv);
        if (f.max !== undefined) nv = Math.min(f.max, nv);
        o[k] = nv;
        // 과정 장면: 가격은 매장, 인력은 사무실, 기술 도약은 연구소
        if (f.k === 'p.priceIdx' && nv !== old) X.anims.push({ a: 'shop', up: nv > old });
        else if (f.k === 'p.staff' && Math.abs(nv - old) >= 0.01) X.anims.push({ a: 'hire', out: nv < old, n: Math.round(Math.abs(nv - old) * 100) });
        else if (f.k === 'st.tech' && nv > old) X.anims.push({ a: 'lab', ok: nv - old >= 0.025 });
        else if (f.k === 'st.reach' && nv - old >= 0.03) X.anims.push({ a: 'stamp', t: '계약', s: '판로 +' + num((nv - old) * 100) + '%' });
        const l = LBL[f.k];
        if (l && !f.quiet && nv !== old) {
          if (f.k === 'p.priceIdx') shows.push('판매가 ' + (nv > old ? '+' : '') + num((nv / old - 1) * 100) + '%');
          else if (f.k === 'p.prodStance') shows.push('생산 기조 ' + (nv < 1 ? '줄임' : nv > 1 ? '늘림' : '표준'));
          else if (f.k === 'p.adLevel') shows.push('광고비 주 ' + eok(E.K.adLv[clamp(nv, 0, 4)], 1));
          else if (f.k === 'p.rndLevel') shows.push('연구개발비 주 ' + eok(E.K.rndLv[clamp(nv, 0, 3)], 1));
          else if (typeof nv === 'number' && Math.abs(nv) < 5 && f.k !== 'p.arDays' && f.k !== 'p.safetyWk') shows.push(l[0] + ' ' + (nv > old ? '▲' : '▼'));
          else shows.push(l[0] + ' ' + num(old) + ' → ' + num(nv) + l[1]);
        }
        break;
      }
      case 'mod': {
        const w = f.weeks === undefined ? 8 : f.weeks;
        const mul = val('mul');
        S.mods.push({ k: f.k, prod: f.prod, mul, until: w === 0 ? 1e9 : S.week + w });
        if (f.k === 'price') X.anims.push({ a: 'shop', up: mul > 1 });
        else if (f.k === 'prodCap' && mul > 1) X.anims.push({ a: 'build', n: 0, s: '생산 능력 +' + num((mul - 1) * 100) + '%' + (w ? ' (' + w + '주)' : '') });
        if (!f.quiet) shows.push((MODL[f.k] || f.k) + ' ' + (mul >= 1 ? '+' : '') + num((mul - 1) * 100) + '%' + (w === 0 ? '' : ' (' + w + '주)'));
        break;
      }
      case 'flag': { const w = f.weeks === undefined ? 0 : f.weeks; S.flags[f.k] = w === 0 ? 1e9 : S.week + w;
        if (CONTRACT.has(f.k) && !f.quiet) X.anims.push({ a: 'stamp', t: '계약', s: FLAGL[f.k] + (w ? ' ' + w + '주' : '') }); if (FLAGL[f.k] && !f.quiet) shows.push(FLAGL[f.k] + (w ? ' ' + w + '주' : '')); break; }
      case 'unflag': delete S.flags[f.k]; break;
      case 'rate': if (!E.flagOn(S, 'fixedRate')) { S.p.rateAdj += val('d'); shows.push('금리 ' + (val('d') >= 0 ? '+' : '') + num(val('d') * 100) + '%p'); } break;
      case 'market': S.market = { phase: f.phase, since: S.week }; shows.push('시장 ' + E.K.phaseName[f.phase]); break;
      case 'product': {
        if (!S.prod.some((p) => p.id === f.id)) {
          const p = E.clone(E.PRODUCTS[f.id]); p.units = 0; p.val = 0; p.tech = 1; p.base = Math.round(p.base * 0.7);
          S.prod.push(p); S.ed[p.id] = p.base * S.st.reach * S.st.brand;
          shows.push('신제품 ' + p.name + ' 출시'); E.mark(S, '신제품 ' + p.name + ' 출시'); X.anims.push({ a: 'launch', name: p.name });
        }
        break;
      }
      case 'chance': { const p = clamp(val('p'), 0, 1); applyFx(S, E.rnd(S) < p ? f.yes : f.no, V, X); break; }
      case 'note': S.notes.push(tpl(f.t, V)); break;
      default: throw new Error('모르는 효과 ' + f.op);
    }
  }
}

// ---------- 장면 찾기·그리기 ----------
const D = C.director = {};
const DATA = () => C.data;

function placeOf(id) { return DATA().places.find((p) => p.id === id); }
function sceneDef(step, S) { // S 는 그때그때 만드는 장면(신규 투자)에만 필요
  const d = DATA();
  if (step.kind === 'place') { const pl = placeOf(step.place); return pl.scenes.find((s) => s.id === step.id) || pl.idle; }
  if (step.kind === 'decision') return d.decisions.find((s) => s.id === step.id);
  if (step.kind === 'event') return d.events.find((e) => e.id === step.id).scene;
  if (step.kind === 'forecast') return step.def;
  if (step.kind === 'ipo' || step.kind === 'board') return d.corp.find((s) => s.id === step.id);
  if (step.kind === 'invest') return C.invest.def(S, step);
  throw new Error('모르는 장면 종류');
}

// 나올 수 있는 장면: 조건이 맞고, 쿨다운이 지났고, 최근 본 16개 안에 없는 것
function eligible(S, list, V, cool) {
  return list.filter((s) => {
    if (s.cond && !ev(s.cond, V)) return false;
    const last = S.lastScene[s.id];
    if (last !== undefined && S.week - last < (s.cool || cool)) return false;
    if (S.seen.includes(s.id)) return false;
    return true;
  });
}
// 한 번도 안 본 장면은 더 잘 뽑히게(처음 보는 장면이 먼저 돈다)
const fresh = (S, s) => (S.counters.seenIds[s.id] ? 1 : 1.8);
function wpick(S, list, V, wf) {
  const ws = list.map((s) => Math.max(0, +ev(wf(s), V) || 0) * fresh(S, s));
  let t = ws.reduce((a, b) => a + b, 0);
  if (t <= 0) return list[Math.floor(E.rnd(S) * list.length)];
  let r = E.rnd(S) * t;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

function pickPlaceScene(S, placeId) {
  const pl = placeOf(placeId), V = buildV(S);
  let list = eligible(S, pl.scenes, V, 20);
  const lastHere = S.lastPlace && S.lastPlace[placeId];
  if (list.length > 1 && lastHere) list = list.filter((s) => s.id !== lastHere);
  if (!list.length) {
    // 쿨다운에 다 걸리면: 10주 넘게 안 본 것 중 가장 오래된 것, 없으면 '별일 없음'(글이 여러 벌)
    const ok = pl.scenes.filter((s) => (!s.cond || ev(s.cond, V)) && S.week - (S.lastScene[s.id] === undefined ? -99 : S.lastScene[s.id]) >= 10)
      .sort((a, b) => (S.lastScene[a.id] || -99) - (S.lastScene[b.id] || -99));
    if (ok.length) return ok[0];
    return pl.idle;
  }
  const pri = Math.max(...list.map((s) => s.pri || 0));
  if (pri > 0) list = list.filter((s) => (s.pri || 0) === pri);
  return wpick(S, list, V, (s) => s.w === undefined ? 1 : s.w);
}

// 5판(C): 자료에 숫자로 박힌 비용(spend·capex)은 그 주의 물가·원자재·경기로 다시 계산한다. 식으로 된 금액(매출 비례 등)은 이미 그 주 값이라 그대로.
function costF(S, f) {
  if (typeof f.amt !== 'number') return 1;
  if (f.op === 'capex') return E.capIdx(S);
  return f.to === 'cogs' ? Math.sqrt(E.cpi(S) * E.matEff(S)) : E.cpi(S);
}
function walkFx(c, fn) { const go = (fx) => { for (const f of fx || []) { fn(f); if (f.then) go(f.then); if (f.else) go(f.else); if (f.yes) go(f.yes); if (f.no) go(f.no); } }; go(c.fx); if (c.y) go(c.y.fx); if (c.n) go(c.n.fx); }
function hasOp(c, op) { let h = false; walkFx(c, (f) => { if (f.op === op) h = true; }); return h; }
function costMap(S, choices) { // 원래 금액 → 이번 주 금액
  const m = new Map();
  for (const c of choices || []) walkFx(c, (f) => { if ((f.op === 'spend' || f.op === 'capex' || f.op === 'borrow') && typeof f.amt === 'number') { const k = f.op === 'borrow' ? 1 : costF(S, f); if (Math.abs(k - 1) > 0.005 && !m.has(f.amt)) m.set(f.amt, f.amt * k); } });
  return m;
}
function scaleText(s, m) {
  if (!m || !m.size || !s) return s;
  return s.replace(/(\d+(?:\.\d+)?)억/g, (all, x) => (m.has(+x) ? num(Math.round(m.get(+x) * 10) / 10) + '억' : all));
}
function renderLines(lines, V, salt) {
  const out = [];
  for (const l of lines || []) {
    if (typeof l === 'string') out.push(tpl(l, V));
    else if (l.alt) { if (!l.if || ev(l.if, V)) out.push(tpl(l.alt[salt % l.alt.length], V)); }
    else if (!l.if || ev(l.if, V)) out.push(tpl(l.t, V));
  }
  return out;
}

function energyPenalty(S) { return S.st.energy < 25 ? 0.10 : 0; }

function render(S, step) {
  const def = sceneDef(step, S);
  const V0 = buildV(S);
  const V = Object.assign({}, V0);
  if (def.vars) for (const k of Object.keys(def.vars)) V[k] = ev(def.vars[k], V);
  if (step.kind === 'forecast') return renderForecast(S, step, V);
  const pen = energyPenalty(S);
  const cmap = costMap(S, def.choices), mr = E.matEff(S) / E.cpi(S) - 1;
  const choices = def.choices.map((c, i) => {
    const shown = !c.show || ev(c.show, V);
    const enabled = !c.c || ev(c.c, V);
    const cm = costMap(S, [c]);
    let sub = scaleText(tpl(c.s || '', V), cm);
    if (hasOp(c, 'capex') && Math.abs(mr) >= 0.05) sub += ' · 원자재 ' + (mr > 0 ? '비쌀 때 ▲' : '쌀 때 ▼') + num(Math.abs(mr) * 100) + '%';
    if (c.p !== undefined) {
      const p = clamp(ev(c.p, V) - pen, 0, 1);
      sub = (sub ? sub + ' · ' : '') + (c.pl || '성사 확률') + ' ' + Math.round(p * 100) + '%' + (pen ? ' (체력 저하 −10%p)' : '');
    }
    return { i, t: scaleText(tpl(c.t, V), cm), s: sub, enabled, why: enabled ? '' : tpl(c.why || '조건이 맞지 않습니다', V), shown };
  }).filter((c) => c.shown);
  const who = def.who || ['비서실', '👩‍💻'];
  const sid = def.id || step.id || '';
  const said = pickLines(S, sid, def.lines, V);
  return { kind: step.kind, id: def.id || step.id, place: step.place, label: step.label || def.label, bg: def.bg || (step.kind === 'place' ? placeOf(step.place).bg : '🏢'), who: { name: tpl(who[0], V), emoji: who[1] }, text: scaleText(renderLines(said.lines, V, hash(S.seed, 0, sid) + said.turn).join(' '), cmap), choices, warn: pen ? '체력이 바닥에 가깝습니다. 확률이 −10%p 깎입니다. 쉬는 것도 방법입니다.' : '' };
}

function renderForecast(S, step, V) {
  const def = step.def;
  const choices = def.choices.map((c, i) => ({ i, t: c.t, s: c.s || '', enabled: true, why: '' }));
  return { kind: 'forecast', id: 'forecast', label: '다음 달 점검', bg: '🗓️', who: { name: '재무이사', emoji: '👩‍💼' }, text: def.text, choices, warn: '' };
}

// ---------- 선택 처리 ----------
D.choose = function (S, idx) {
  const fl = S.flow; if (fl.k !== 'scene') return null;
  const step = fl.step, def = sceneDef(step, S);
  const V0 = buildV(S); const V = Object.assign({}, V0);
  if (def.vars && step.kind !== 'forecast') for (const k of Object.keys(def.vars)) V[k] = ev(def.vars[k], V);
  const ch = def.choices[idx];
  if (!ch) throw new Error('없는 선택');
  if (ch.c && !ev(ch.c, V)) return null;
  const before = E.snapshot(S), look0 = E.look(S);
  const b0 = { stake: E.stake(S), cash: S.bal.cash };
  let out, p = null, rolled = null;
  if (step.kind === 'forecast') { out = { r: ch.r, fx: ch.fx }; }
  else if (ch.p !== undefined) {
    p = clamp(ev(ch.p, V) - energyPenalty(S), 0, 1);
    rolled = E.rnd(S) < p;
    out = rolled ? ch.y : ch.n;
  } else out = ch;
  const X = { shows: [], anims: [], text: null }, shows = X.shows;
  applyFx(S, out.fx || [], V, X);
  if (ch.anim) X.anims.unshift(Object.assign({}, ch.anim)); // 자료에서 직접 정한 과정 장면이 먼저
  const after = E.snapshot(S);
  // 장면 기록
  S.lastScene[def.id || step.id] = S.week; S.lastScene[step.id] = S.week;
  S.seen.push(def.id || step.id); if (S.seen.length > 16) S.seen.shift();
  S.counters.seenIds[def.id || step.id] = (S.counters.seenIds[def.id || step.id] || 0) + 1;
  if (step.kind === 'place') { S.lastPlace = S.lastPlace || {}; S.lastPlace[step.place] = step.id; }
  if (step.kind === 'event') { S.lastEv[step.id] = S.week; const e = DATA().events.find((x) => x.id === step.id); if (e.bad) { S.badStreak++; S.badAt = S.week; } else S.badStreak = 0; }
  if (out.bad) S.yb.bad++;
  S.counters.scenes++;
  const text = X.text || tpl(out.r || '', V);
  const reply = out.reply ? tpl(out.reply, V) : '';
  const changes = [];
  const dc = (S.bal.cash - b0.cash) / 100;
  if (Math.abs(dc) >= 0.05) changes.push({ t: '현금', v: (dc > 0 ? '+' : '') + num(dc) + '억', bad: dc < 0 });
  const ds = (E.stake(S) - b0.stake) * 100;
  if (Math.abs(ds) >= 0.05) changes.push({ t: '내 지분', v: (ds > 0 ? '+' : '') + num(ds) + '%p → ' + num(E.stake(S) * 100) + '%', bad: ds < 0 });
  const dv = (after.value - before.value) / 100;
  if (Math.abs(dv) >= 1) changes.push({ t: '회사 가치', v: (dv > 0 ? '+' : '') + num(dv) + '억', bad: dv < 0 });
  // 쌓이는 상태의 전→후(라인·직원·제품·거래처·기술 단계)
  const look1 = E.look(S), lk = lookDiff(look0, look1);
  if (X.lookNote) for (const c of lk) if (c.t === '라인') c.t = X.lookNote + ' · 라인'; // 실패인데 라인이 늘면 까닭을 붙인다
  for (const c of lk) changes.unshift(c);
  for (const s of shows) changes.push({ t: s, v: '', bad: /−|손실|폐기|▼|악화/.test(s) });
  const title = step.kind === 'event' ? '급한 보고' : step.kind === 'forecast' ? '대비' : (step.label || def.label || '');
  if (lk.length && X.anims.length) X.anims[0].delta = lk[0].t + ' ' + lk[0].v;
  const res = { text, reply, changes, bad: !!out.bad || !!(S.over && S.over.kind !== 'ipo'), p: p === null ? null : Math.round(p * 100), rolled, choice: tpl(ch.t, V), title, anims: X.anims };
  S.mlog.push({ title: res.title + (step.kind === 'place' ? '' : ''), what: tpl(ch.t, V), text: summarize(res, text), bad: res.bad });
  S.flow = { k: 'result', res, q: fl.q };
  return res;
};
function lookDiff(a, b) {
  const out = [], row = (t, x, y, unit, extra) => { if (x !== y) out.push({ t, v: num(x) + ' → ' + num(y) + unit + (extra || ''), bad: y < x, look: true }); };
  row('라인', a.lines, b.lines, '개', b.building > a.building ? '(공사 중 ' + b.building + ')' : '');
  row('직원', a.head, b.head, '명'); row('제품', a.prod, b.prod, '개'); row('거래처', a.cust, b.cust, '곳'); row('기술', a.lv, b.lv, '단계');
  return out;
}
D.lookDiff = lookDiff;
function summarize(res, text) {
  const parts = res.changes.filter((c) => c.t === '현금' || c.t === '내 지분').map((c) => c.t + ' ' + c.v.split(' →')[0]);
  const sh = res.changes.filter((c) => !['현금', '내 지분', '회사 가치'].includes(c.t)).map((c) => c.t + (c.v ? ' ' + c.v : '')).slice(0, 2);
  const s = parts.concat(sh).join(' · ');
  return s || (text || '').slice(0, 24);
}

// ---------- 임원 회의 ----------
function monthReport(S) {
  const V = buildV(S);
  const m = S.hist.m[S.hist.m.length - 1];
  const lines = [], table = [];
  if (!m) {
    lines.push('대표님, 취임 첫 임원 회의입니다. 회사 상태부터 말씀드리겠습니다.');
    lines.push(`현금 ${num(V.cash)}억, 빌린 돈 ${num(V.debt)}억, 받을 돈 ${num(V.ar)}억입니다. 이대로면 한 달 고정 지출 ${num(V.fixedWk * 4)}억 기준 ${num(V.runway)}개월은 버팁니다.`);
    return { lines, table, title: '첫 임원 회의' };
  }
  const prev = m.prev;
  const rg = prev && prev.rev ? (m.rev / prev.rev - 1) * 100 : null;
  lines.push(`${m.label.split(' ')[1]} ${['보고입니다.', '숫자입니다.', '실적 말씀드립니다.'][hash(S.seed, S.week, 'mo') % 3]} 매출 ${eok(m.rev)}${rg === null ? '' : '(전월 대비 ' + (rg >= 0 ? '+' : '') + num(rg) + '%)'}, 영업이익 ${eok(m.ebit)}입니다.`);
  const dc = m.dCash / 100;
  const notable = [];
  if (m.dAr > 200) notable.push(`외상이 ${eok(m.dAr)} 늘어 현금이 묶였습니다`);
  else if (m.dAr < -200) notable.push(`외상을 ${eok(-m.dAr)} 거둬들였습니다`);
  if (m.dInv > 200) notable.push(`재고가 ${eok(m.dInv)} 늘었습니다`);
  else if (m.dInv < -200) notable.push(`재고를 ${eok(-m.dInv)} 줄였습니다`);
  if (m.dAp < -200) notable.push(`매입 대금을 ${eok(-m.dAp)} 더 갚았습니다`);
  const miss = Object.values(m.missed).reduce((a, b) => a + b, 0), sold = Object.values(m.sold).reduce((a, b) => a + b, 0);
  if (sold > 0 && miss / (sold + miss) > 0.05) notable.push(`물량이 모자라 주문의 ${num(miss / (sold + miss) * 100)}%를 놓쳤습니다`);
  if (m.d.baddebt) notable.push(`거래처 부도로 ${eok(m.d.baddebt)} 손실을 반영했습니다`);
  if (m.d.invloss) notable.push(`재고 평가손실 ${eok(m.d.invloss)}`);
  lines.push(`현금은 ${eok(m.cash0)}에서 ${eok(m.cash1)}으로 ${dc >= 0 ? '늘었' : '줄었'}습니다(${dc >= 0 ? '+' : ''}${num(dc)}억).${notable.length ? ' ' + notable.slice(0, 2).join(', ') + '.' : ''}`);
  if (V.runway < 3) lines.push('버틸 수 있는 달이 석 달이 안 됩니다. 자금 계획이 급합니다.');
  else if (V.util > 0.92) lines.push('공장이 거의 다 찼습니다. 주문이 늘면 놓칠 수 있습니다.');
  else { // 단계마다 다른 한마디(같은 달 보고가 똑같이 읽히지 않게)
    const h = hash(S.seed, S.week, 'mr');
    const T = {
      early: ['아직 작은 회사입니다. 현금이 제일 중요합니다.', '거래처 몇 곳이 매출 대부분입니다.', '이 규모에선 한 번의 사고가 큽니다.'],
      growth: ['회사가 커지면서 고정비도 같이 늘고 있습니다.', '사람이 늘어 결재가 느려졌다는 말이 나옵니다.', '경쟁사들이 우리를 의식하기 시작했습니다.'],
      prep: [`상장 요건은 ${V.listN}/6입니다.`, '투자자들이 분기 숫자를 더 자세히 봅니다.', '내부통제 점검 일정이 잡혀 있습니다.'],
      public: [`주가는 ${E.num(V.px)}원, 공모가 대비 ${V.pxp >= 0 ? '+' : ''}${E.num(V.pxp)}%입니다.`, '기관 투자자 미팅 요청이 쌓였습니다.', '공시 일정이 다가옵니다.'],
    }[V.stage];
    lines.push(T[h % T.length]);
  }
  table.push(['매출', eok(m.rev), rg === null ? '' : (rg >= 0 ? '+' : '') + num(rg) + '%', rg !== null && rg < 0]);
  table.push(['영업이익', eok(m.ebit), prev ? (m.ebit - prev.ebit >= 0 ? '+' : '') + eok(m.ebit - prev.ebit) : '', prev && m.ebit < prev.ebit]);
  table.push(['현금 변화', (dc >= 0 ? '+' : '') + num(dc) + '억', '현재 ' + eok(S.bal.cash), dc < 0]);
  return { lines, table, title: m.label + ' 보고', notable };
}

const hazard = (S, e, V) => {
  let h = +ev(e.h, V);
  if (e.bad) h *= [1, 0.6, 0.3][Math.min(S.badStreak, 2)] * (S.week - S.badAt < 6 ? 0.5 : 1);
  return clamp(h, 0, 0.6);
};

function buildForecast(S) {
  const V = buildV(S), d = DATA();
  const intel = E.flagOn(S, 'intel');
  const mStart = Math.floor(S.week / 4) * 4;
  const next0 = mStart + 4; // 다음 달 1주(회의)
  S.sched = S.sched.filter((x) => x.week >= S.week);
  const have = new Set(S.sched.map((x) => x.week));
  const cands = [];
  for (const e of d.events) {
    if (!e.major) continue;
    if (e.cond && !ev(e.cond, V)) continue;
    if (S.lastEv[e.id] !== undefined && S.week - S.lastEv[e.id] < (e.cool || 20)) continue;
    if (S.sched.some((x) => x.id === e.id)) continue;
    const p = hazard(S, e, V);
    const hit = E.rnd(S) < p;
    cands.push({ e, p, hit });
  }
  let n = 0; const sched = [];
  for (const c of cands.filter((c) => c.hit).sort((a, b) => b.p - a.p)) {
    if (n >= 2) { c.hit = false; continue; }
    const free = [1, 2, 3].map((o) => next0 + o).filter((w) => !have.has(w));
    if (!free.length) { c.hit = false; continue; }
    const w = free[Math.floor(E.rnd(S) * free.length)];
    have.add(w); S.sched.push({ id: c.e.id, week: w }); sched.push(c); n++;
  }
  // 알려 줄 것: 확률이 큰 순
  let list = cands.filter((c) => c.p >= 0.05).sort((a, b) => b.p - a.p).slice(0, intel ? 4 : 3);
  const items = list.map((c) => {
    let pp = c.p;
    if (intel) pp = c.hit ? 0.7 : Math.min(c.p, 0.05);
    return { id: c.e.id, name: c.e.fore, bad: !!c.e.bad, p: pp, intel, e: c.e };
  });
  return items;
}

function forecastStep(S, items) {
  const intel = E.flagOn(S, 'intel');
  const V = buildV(S);
  const h = hash(S.seed, 0, 'fc'), n = timesSeen(S, 'forecast'); // 첫마디·끝마디는 순서대로(바로 앞 달과 안 겹침)
  const open = ['다음 달 점검입니다.', '다음 달에 걸리는 것들입니다.', '한 달 앞을 보면,', '이번 달 위험 목록입니다.', '조사팀이 넘긴 다음 달 전망입니다.', '월초 점검표부터 보시죠.', '다음 달 달력에 표시한 것들입니다.', '실무진이 걱정하는 일들입니다.'][(h + n) % 8];
  const ask = ['대비하시겠습니까?', '손을 써 둘까요?', '어떻게 할까요?', '하나 막아 둘까요?', '미리 돈을 쓸까요?', '어느 쪽을 챙길까요?'][((h >>> 4) + n) % 6];
  let text = open + ' ' + items.map((it) => `${it.name}(${Math.round(it.p * 100)}%)`).join(', ') + '.' + (intel ? ' 경쟁사 조사 덕에 예측이 좁혀졌습니다.' : '') + ' ' + ask;
  const choices = [];
  const seen = new Set();
  for (const it of items) {
    for (const pr of (it.e.prep || [])) {
      if (pr.cond && !ev(pr.cond, V)) continue;
      if (seen.has(pr.id)) continue; seen.add(pr.id);
      choices.push({ t: tpl(pr.t, V), s: tpl(pr.s || '', V), r: tpl(pr.r || '', V), fx: pr.fx });
      if (choices.length >= 3) break;
    }
    if (choices.length >= 3) break;
  }
  choices.push({ t: '지켜본다', s: '대비 없이 간다', r: '대비 없이 가기로 했습니다.', fx: [] });
  return { t: 'scene', kind: 'forecast', id: 'forecast', label: '다음 달 점검', def: { text, choices } };
}

function pickDecisions(S, n) {
  const V = buildV(S), d = DATA();
  let list = eligible(S, d.decisions, V, 10);
  const out = [];
  for (let i = 0; i < n && list.length; i++) {
    const s = wpick(S, list, V, (x) => x.w === undefined ? 1 : x.w);
    out.push(s); list = list.filter((x) => x !== s);
  }
  return out;
}

// ---------- 급한 보고(일정에 없던 일) ----------
function minorEvent(S) {
  const V = buildV(S), d = DATA();
  const list = d.events.filter((e) => !e.major && !e.special && !e.chain && (!e.cond || ev(e.cond, V)) && !(S.lastEv[e.id] !== undefined && S.week - S.lastEv[e.id] < (e.cool || 24)));
  if (!list.length) return null;
  return wpick(S, list, V, (e) => e.w === undefined ? 1 : e.w);
}

// ---------- 흐름 ----------
D.start = function (S) { D.startWeek(S); return S; };

D.startWeek = function (S) {
  if (S.over) { S.flow = { k: 'over' }; return; }
  S.lookPrev = S.look0 || E.look(S); S.look0 = E.look(S); // 본사 화면의 '+1'은 지난주 시작과 견준 것
  const w = S.week;
  const annual = w % 48 === 0 && w > 0;
  const pre = []; // 지분이 30% 밑으로 떨어졌으면 그 주 맨 앞에 긴급 이사회(해마다 표결이 있는 주는 그것으로 갈음)
  if (S.board.due === 'emergency' && !S.pub) { if (!annual) pre.push({ t: 'scene', kind: 'board', id: 'board_em' }); S.board.due = null; }
  if (S.st.energy <= 0) {
    S.flow = { k: 'run', q: pre.concat([{ t: 'scene', kind: 'event', id: 'burnout', label: '쓰러짐' }, { t: 'endWeek' }]) };
    return D.pop(S);
  }
  if (w % 4 === 0) {
    const q = pre.concat([{ t: 'report' }]);
    if (annual) q.push({ t: 'scene', kind: 'board', id: S.pub ? 'agm' : 'board' });
    const pitch = C.invest.maybePitch(S); if (pitch) q.push(pitch); // 신규 투자 안건(확률)
    q.push(...C.invest.dueSteps(S));
    const items = buildForecast(S);
    if (items.length) q.push(forecastStep(S, items));
    for (const dd of pickDecisions(S, 2)) q.push({ t: 'scene', kind: 'decision', id: dd.id, label: '임원 회의 · ' + dd.label });
    q.push({ t: 'endWeek' });
    S.flow = { k: 'run', q };
    D.pop(S);
  } else if (pre.length) {
    S.flow = { k: 'run', q: pre.concat([{ t: 'hq' }]) };
    D.pop(S);
  } else {
    S.flow = { k: 'hq' };
  }
};

D.chooseTile = function (S, placeId) {
  if (S.flow.k !== 'hq') return;
  const q = [];
  if (placeId === 'ipo') { // 상장 추진: 그 주를 한 단계에 쓴다
    if (!C.corp.tileOn(S)) return;
    if (!S.ipo) C.corp.startIpo(S);
    q.push({ t: 'scene', kind: 'ipo', id: C.corp.STEPS[S.ipo.step] });
  } else {
    const pl = placeOf(placeId);
    const sc = pickPlaceScene(S, placeId);
    q.push({ t: 'scene', kind: 'place', place: placeId, id: sc.id, label: pl.name });
  }
  S.st.energy = clamp(S.st.energy - (placeId === 'rest' ? 0 : 5), 0, 100);
  q.push(...C.invest.dueSteps(S)); // 진행 중 투자의 실사·안착 결과
  // 앞선 선택이 돌아오는 '이어지는 사건'
  const V0 = buildV(S);
  for (const x of S.later.filter((x) => x.week <= S.week)) {
    const e = DATA().events.find((e) => e.id === x.id);
    if (e && (!e.cond || ev(e.cond, V0))) q.push({ t: 'scene', kind: 'event', id: x.id, label: '급한 보고' });
  }
  S.later = S.later.filter((x) => x.week > S.week);
  // 이번 주에 잡힌 급한 보고
  for (const x of S.sched.filter((x) => x.week === S.week)) {
    const e = DATA().events.find((e) => e.id === x.id);
    if (!e.cond || ev(e.cond, buildV(S))) q.push({ t: 'scene', kind: 'event', id: x.id, label: '급한 보고' });
  }
  S.sched = S.sched.filter((x) => x.week !== S.week);
  if (!q.some((s) => s.kind === 'event') && E.rnd(S) < 0.13) {
    const e = minorEvent(S);
    if (e) q.push({ t: 'scene', kind: 'event', id: e.id, label: '급한 보고' });
  }
  q.push({ t: 'endWeek' });
  S.flow = { k: 'run', q };
  D.pop(S);
};

D.pop = function (S) {
  for (let guard = 0; guard < 50; guard++) {
    if (S.over && S.flow.k !== 'over') { S.flow = { k: 'over' }; return; }
    const q = S.flow.q || [];
    const step = q.shift();
    if (!step) { D.startWeek(S); return; }
    if (step.t === 'scene') { S.flow = { k: 'scene', step, q }; return; }
    if (step.t === 'hq') { S.flow = { k: 'hq' }; return; }
    if (step.t === 'report') { S.flow = { k: 'report', rep: monthReport(S), q }; return; }
    if (step.t === 'month') { S.flow = { k: 'month', view: S.monthView, q }; return; }
    if (step.t === 'quarter') { S.flow = { k: 'quarter', rpt: S.rpt[S.rpt.length - 1], q }; return; }
    if (step.t === 'endWeek') {
      const info = E.advanceWeek(S);
      S.lastInfo = info;
      const extra = [];
      if (info.month) {
        const m = info.month;
        S.monthView = { label: m.label, log: S.mlog.slice(), cash0: m.cash0, cash1: m.cash1, rev: m.rev, ebit: m.ebit, rec: m };
        S.mlog = [];
        extra.push({ t: 'month' });
      }
      if (info.quarter) { extra.push({ t: 'quarter' }); S.peak = Math.max(S.peak || 0, info.quarter.val.value); }
      // 회사 가치 1조를 처음 넘은 주(불러온 판 포함): 기념 장면을 한 번만 끼운다. 깃발을 큐에 넣을 때 세워 두 번 뜨지 않는다.
      if (!S.over && !E.flagOn(S, 'hit1jo') && E.valuation(S).value >= 1000000) { S.flags.hit1jo = 1e9; extra.push({ t: 'scene', kind: 'event', id: 'ev_milestone_1jo', label: '1조 돌파' }); }
      S.flow = { k: 'run', q: extra.concat(q) };
      continue;
    }
  }
};

D.next = function (S) { // 결과·보고·월 정리·성적표 화면에서 '다음'
  const k = S.flow.k;
  if (k === 'result' || k === 'report' || k === 'month' || k === 'quarter') {
    S.flow = { k: 'run', q: S.flow.q };
    D.pop(S);
  }
};

D.newCompany = function (S) {
  const h = S.history.slice();
  const end = C.corp.ending(S);
  h.push({ n: S.co.n, name: S.co.name, weeks: S.week, kind: S.over ? S.over.kind : 'end', text: S.over ? S.over.text : '', quarters: S.hist.q.length, peak: Math.max(S.peak || 0, end.cap || 0), final: end.cap, stake: Math.round(E.stake(S) * 100), listed: !!S.pub, grade: end.grade, wealth: end.wealth });
  const seed = (S.seed * 1664525 + 1013904223 + S.rng) >>> 0;
  const N = E.newGame(seed, { n: S.co.n + 1, name: NAMES[S.co.n % NAMES.length], history: h });
  D.start(N);
  return N;
};

// 상장 엔딩 뒤 '상장사 사장으로 계속'
D.continueListed = function (S) {
  if (!S.over || S.over.kind !== 'ipo') return;
  S.over = null; S.flow = { k: 'run', q: [{ t: 'endWeek' }] }; D.pop(S);
};

// 시작·불러오기 보정
D.begin = function (S) { if (!S.flow || S.flow.k === 'start') D.start(S); return S; };

C.director.api = { ev, tpl, buildV, render, applyFx, sceneDef, placeOf, pickPlaceScene, monthReport, hazard, NAMES, eligible };
if (typeof module !== 'undefined') module.exports = C.director;
})(typeof window !== 'undefined' ? window : globalThis);
