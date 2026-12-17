// 화면. 계산은 engine.js, 진행은 director.js, 글은 data/*.js. 여기는 그려 주고 눌림만 받는다.
(function () {
const C = window.CEO, E = C.engine, D = C.director, A = D.api, P = C.pic;
const KEY = 'ceo-game-v1';
let S, lastView = null, lastShown = {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const eok = E.eok, num = E.num;

// ---------- 저장 ----------
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 없음 */ } }
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const j = JSON.parse(raw); if (j && (j.v === 1 || j.v === 2) && j.bal) return E.migrate(j); } } catch (e) { /* 깨진 저장은 버림 */ }
  return null;
}
const exportStr = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
function importStr(str) {
  const j = JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))));
  if (!j || (j.v !== 1 && j.v !== 2) || !j.bal || !j.prod) throw new Error('저장 글자열이 아닙니다');
  S = E.migrate(j); if (!S.flow) S.flow = { k: 'start' };
  if (S.flow.k === 'run') D.pop(S);
  save(); render();
}

// ---------- 날짜 ----------
function dateInfo(w) {
  const wi = w % 48; return { yr: Math.floor(w / 48) + 1, q: Math.floor(wi / 12) + 1, mon: Math.floor(wi / 4) + 1, wk: (w % 4) + 1 };
}

// ---------- 계기판 ----------
function setCell(id, text, unit, warn) {
  const el = $(id); el.querySelector('.n').textContent = text; el.querySelector('small').textContent = unit; el.classList.toggle('warn', !!warn);
}
function eokParts(m) { const e = m / 100; const a = Math.abs(e); const s = e < 0 ? '-' : ''; return a >= 10000 ? [s + (a / 10000).toFixed(2), '조'] : a >= 1000 ? [s + Math.round(a).toLocaleString('ko-KR'), '억'] : [s + a.toFixed(1), '억']; }
function meters() {
  const d = dateInfo(S.week), v = E.valuation(S), run = E.runway(S), st = E.stake(S) * 100;
  $('dq').textContent = d.yr + '년차 ' + d.q + '분기 · ' + S.co.name; $('dd').textContent = d.mon + '월 ' + d.wk + '주';
  [...$('weeks').children].forEach((el, i) => el.classList.toggle('on', i < d.wk));
  const c = eokParts(S.bal.cash); setCell('m-cash', c[0], c[1], run < 3);
  setCell('m-stake', st.toFixed(1), '%', st < 40);
  const cap = E.mcap(S), vv = eokParts(cap); setCell('m-val', vv[0], vv[1], false);
  $('m-val').querySelector('.k').textContent = S.pub ? '시가총액' : '회사 가치';
  setCell('m-run', run >= 12 ? '12+' : run.toFixed(1), '달', run < 3);
  const L = E.listing(S, v); const n = L.items.filter((x) => x.ok).length;
  const goal = S.pub ? E.goalVal(S, cap < E.goalVal(S, 1000000) ? 1000000 : 5000000) : E.listVal(S);
  $('goalbar').style.width = Math.min(100, cap / goal * 100) + '%';
  $('goalmk').textContent = S.pub ? '상장사 · 목표 시총 ' + eok(goal) : '목표 ' + eok(goal) + ' → 상장';
  $('goaltxt').textContent = S.pub ? '주가 ' + C.corp.won(S.pub.px) : S.ipo ? '상장 ' + (S.ipo.step + 1) + '/5' : C.corp.canStart(S) ? '상장 가능' : '요건 ' + n + '/6';
}

// ---------- 공통 조각 ----------
const S2 = (...a) => { a.cls = 'sum'; return a; };
const nextBtn = (t) => `<button class="btn" data-act="next">${t || '다음'}</button>`;
function tableRows(rows) { return rows.map((r) => `<tr class="${r.cls || ''}"><td>${esc(r[0])}</td>${r.slice(1).map((x) => `<td>${x}</td>`).join('')}</tr>`).join(''); }
function sceneLabel(view) {
  const d = dateInfo(S.week);
  if (view.kind === 'event') return '급한 보고 · 일정에 없던 일';
  if (view.kind === 'decision' || view.kind === 'forecast' || view.kind === 'board') return '1주 · ' + (view.label || '임원 회의');
  return d.wk + '주 · ' + view.label;
}

// ---------- 화면: 본부 ----------
function tileTag(V, id) {
  if (id === 'factory' && V.util > 0.9) return '가동률 높음';
  if (id === 'bank' && V.runway < 4) return '자금 필요';
  if (id === 'investor' && V.cash < 50) return '자금 필요';
  if (id === 'rest' && V.energy < 30) return '체력 낮음';
  if (id === 'holder' && V.f.activist) return '긴급';
  if (id === 'customer' && V.f.arShort) return '요구 예상';
  if (id === 'hq' && V.listOk && !S.pub) return '요건 충족';
  return '';
}
function ipoTile() {
  if (S.pub) { const P = S.pub, ch = (P.px / P.px0 - 1) * 100; return `<div class="memo">주가 ${C.corp.won(P.px)} · 공모가 대비 ${ch >= 0 ? '+' : ''}${num(ch)}% · 시가총액 ${eok(E.mcap(S))}</div>`; }
  const on = C.corp.tileOn(S);
  if (!on && !S.ipo) return '';
  const st = S.ipo ? S.ipo.step : 0, nm = C.corp.STEPN[st];
  const sub = on ? (S.ipo ? (st + 1) + '/5 · ' + nm : eok(E.listVal(S)) + ' + 요건 6개 충족 · 5단계 절차') : '다음 단계(' + nm + ')까지 ' + (S.ipo.wait - S.week) + '주';
  return `<button class="tile wide ipo" data-act="tile" data-id="ipo"${on ? '' : ' disabled'}><div class="e">🔔</div><div><div class="n">상장 추진</div><small>${esc(sub)}</small></div></button>`;
}
// ---------- '우리 회사' 한눈 보기: 쌓이는 상태(라인·직원·제품·거래처·기술)와 지난주보다 늘어난 것 ----------
function lineCls(l) { return !l.on ? 'build' : S.week - l.w >= E.K.oldWeeks ? 'old' : S.week - l.w < 12 ? 'fresh' : 'on'; }
function tileStatus(id) {
  const L = E.look(S);
  switch (id) {
    case 'factory': return `라인 ${L.lines}${L.building ? '(공사 ' + L.building + ')' : ''} · 가동 ${Math.round((S.lastUtil || 0) * 100)}%`;
    case 'hr': return `직원 ${num(L.head)}명`;
    case 'lab': return `기술 ${L.lv}단계 · 제품 ${L.prod}`;
    case 'customer': return `거래처 ${L.cust}곳${L.exp ? ' · 해외' : ''}`;
    case 'bank': return `빌린 돈 ${eok(S.bal.debt)}`;
    case 'investor': return `내 지분 ${num(E.stake(S) * 100)}%`;
    case 'press': return `브랜드 ${Math.round(S.st.brand * 100)}`;
    case 'holder': return `투자자 신뢰 ${Math.round(S.st.invTrust * 100)}`;
    case 'rest': return `체력 ${Math.round(S.st.energy)}`;
    case 'hq': { const v = E.valuation(S); return `상장 요건 ${E.listing(S, v).items.filter((x) => x.ok).length}/6`; }
    default: return null;
  }
}
// 물가·원자재 한 줄: 지금 사면 비싼지, 기다리면 싸질지 판단 거리
function idxLine() {
  const I = S.idx || { cpi: 1, mat: 1, inf: 0.025 }, c = (E.cpi(S) - 1) * 100, mr = (E.matEff(S) / E.cpi(S) - 1) * 100;
  const m = Math.abs(mr) < 5 ? '보통' : (mr > 0 ? '비쌈 ▲' : '쌈 ▼') + num(Math.abs(mr)) + '%';
  return `<div class="idxl"><span>물가 ${c >= 0 ? '+' : ''}${num(c)}% <small>(올해 ${num(I.inf * 100)}%씩)</small></span><span class="${mr >= 5 ? 'dn' : mr <= -5 ? 'up' : ''}">원자재 ${m}${I.lock ? ' · 계약으로 묶임' : ''}</span></div>` + (E.cpi(S) > 1.005 ? `<div class="idxn">${S.pub ? '시총 목표' : '상장 문턱'} ${eok(S.pub ? E.goalVal(S, 1000000) : E.listVal(S))} — 처음 ${S.pub ? '1조' : eok(E.K.list.val)}에 물가 ${num(c)}%를 얹은 금액입니다</div>` : '');
}
function hqView() {
  const V = A.buildV(S);
  const notes = S.notes.splice(0, S.notes.length);
  // 위: 우리 회사 거리 그림(라인·직원·제품·거래처·기술을 그림으로) + 숫자 이름표. 아래: 갈 곳 단추
  const L = E.look(S), Pv = S.lookPrev || L;
  const d = (k) => (L[k] > Pv[k] ? `<b class="plus">+${num(L[k] - Pv[k])}</b>` : L[k] < Pv[k] ? `<b class="minus">${num(L[k] - Pv[k])}</b>` : '');
  const hot = (k) => (L[k] !== Pv[k] ? ' hot' : '');
  const util = Math.round((S.lastUtil || 0) * 100), low = S.st.energy < 30;
  let tags = `<div class="hqtop"><div class="ptag hqidx">${idxLine()}</div><div class="hqrow">`;
  tags += `<div class="ptag t-prod${hot('prod')}"><span class="lk">제품</span> ${S.prod.map((p) => `<em>${p.emoji}</em>`).join('')} <b>${L.prod}개</b>${d('prod')}</div>`;
  tags += `<div class="ptag t-en energy${low ? ' low' : ''}"><span>대표 체력</span><div class="bar"><b style="width:${S.st.energy}%"></b></div><span>${Math.round(S.st.energy)}</span></div></div>`;
  C.invest.progress(S).forEach((x) => { tags += `<div class="ptag t-inv"><span class="lk">투자</span> <em>${x.emoji}</em><b class="ivn">${esc(x.name)}</b> <small>${esc(x.stage)}</small><span class="ivb"><b style="width:${Math.round(x.pct * 100)}%"></b></span></div>`; });
  tags += `</div><div class="ptag t-sign">🏢 우리 회사</div>`;
  tags += `<div class="ptag t-line${hot('lines')}"><div><span class="lk">공장</span> <b>라인 ${L.lines} · 가동 ${util}%</b>${d('lines')}</div><div class="lg"><i class="ln on"></i>가동 <i class="ln build"></i>공사 중 <i class="ln old"></i>낡음</div></div>`;
  tags += `<div class="ptag t-lv${hot('lv')}"><span class="lk">기술</span> <b>${L.lv}단계</b>${d('lv')}</div>`;
  tags += `<div class="ptag t-head${hot('head')}"><span class="lk">직원</span> <b>${num(L.head)}명</b>${d('head')}</div>`;
  tags += `<div class="ptag t-cust${hot('cust')}"><span class="lk">판로</span> ${'<em>🏬</em>'.repeat(Math.min(8, Math.ceil(L.cust / 8))) + (L.exp ? '<em>🌏</em>' : '')} <b>거래처 ${L.cust}곳</b>${d('cust')}</div>`;
  let h = P.company({ phase: S.market.phase, lines: S.lines.map(lineCls), util: S.lastUtil || 0, head: L.head, cust: L.cust, lv: L.lv, extra: tags });
  if (notes.length) h += notes.map((n) => `<div class="memo">비서실 메모 · ${esc(n)}</div>`).join('');
  h += '<div class="hqh"><span>이번 주 갈 곳을 고르세요</span><span>시장 ' + E.K.phaseName[S.market.phase] + '</span></div>';
  h += ipoTile();
  h += '<div class="tiles">';
  for (const p of C.data.places) {
    const tg = tileTag(V, p.id);
    h += `<button class="tile${p.id === 'rest' ? ' rest' : ''}" data-act="tile" data-id="${p.id}">${tg ? `<span class="tg">${tg}</span>` : ''}<div class="e">${p.emoji}</div><div class="n">${p.name}</div><small>${esc(tileStatus(p.id) || p.hint)}</small></button>`;
  }
  h += '</div>';
  h += `<p class="note">매달 1주차는 임원 회의 · 나머지 3주는 직접 고릅니다 · 자동 저장</p>`;
  return h;
}

// ---------- 화면: 장면 ----------
function sceneView() {
  const view = A.render(S, S.flow.step); lastView = view;
  let h = P.stage({ room: P.roomOf(view.bg, view.place, view.kind), urgent: view.kind === 'event', label: sceneLabel(view), who: view.who.emoji, name: view.who.name, html: esc(view.text), prop: view.bg || '🏢' });
  if (view.warn) h += `<div class="warnl">${esc(view.warn)}</div>`;
  h += '<div class="ch">' + view.choices.map((c) => `<button class="opt" data-act="choose" data-i="${c.i}"${c.enabled ? '' : ' disabled'}>${esc(c.t)}${c.s || !c.enabled ? `<small>${esc(c.s)}${!c.enabled ? ` <span class="why">· ${esc(c.why)}</span>` : ''}</small>` : ''}</button>`).join('') + '</div>';
  return h;
}
function resultView() {
  const r = S.flow.res, st = r.stage || {};
  let h = P.stage({ room: st.room || P.roomOf(st.bg, null, st.kind), urgent: st.kind === 'event', label: st.label || '', who: st.emoji || '🙂', name: r.reply ? st.name || '' : '', html: r.reply ? esc(r.reply) : '', prop: st.bg || '🏢' });
  h += `<div class="res${r.bad ? ' bad' : ''}">`;
  h += `<div class="you">선택 · ${esc(r.choice)}</div>`;
  if (r.p !== null) h += `<div class="rp">성사 확률 ${r.p}% → ${r.rolled ? '성공' : '실패'}</div>`;
  h += `<div>${esc(r.text)}</div>`;
  if (r.changes.length) h += '<div class="chips">' + r.changes.map((c) => `<span class="chip${c.bad ? ' bad' : ''}">${esc(c.t)}${c.v ? ' ' + esc(c.v) : ''}</span>`).join('') + '</div>';
  h += '</div>' + nextBtn(S.flow.q && S.flow.q.length ? '다음' : '다음');
  return h;
}

// ---------- 화면: 임원 회의 보고 ----------
function reportView() {
  const r = S.flow.rep, d = dateInfo(S.week);
  let h = P.stage({ room: 'meeting', label: '1주 · 임원 회의 (매달)', who: '👩‍💼', name: '재무이사 · ' + r.title, html: r.lines.map((l) => `<p>${esc(l)}</p>`).join(''), me: false, people: ['🧑‍💼', '👨‍💼'], cls: 'meet' });
  if (r.table.length) h += `<div class="panel"><table class="t"><tr><th>지난달</th><th>실제</th><th></th></tr>${r.table.map((t) => `<tr><td>${esc(t[0])}</td><td>${esc(t[1])}</td><td class="${t[3] ? 'dn' : 'up'}">${esc(t[2])}</td></tr>`).join('')}</table></div>`;
  return h + nextBtn('결정하러 가기');
}

// ---------- 화면: 월 정리 ----------
function monthView() {
  const v = S.flow.view, rec = v.rec, dc = (v.cash1 - v.cash0) / 100;
  const mx = Math.max(1, Math.abs(v.cash0), Math.abs(v.cash1)), bar = (x, c) => `<i style="height:${Math.max(4, Math.round(Math.abs(x) / mx * 90))}px;background:${c}"></i>`;
  let h = P.stage({ room: 'office', label: '월말', who: '👩‍💼', name: v.label + ' 정리', html: '이번 달에 한 일과 결과', prop: '🗓️', cls: 'mon',
    extra: `<div class="cashb ptag"><div>${bar(v.cash0, '#5E86A3')}<span>월초</span></div><div>${bar(v.cash1, dc < 0 ? '#F7B69E' : '#9FD9C5')}<span>월말</span></div><b class="${dc < 0 ? 'dn' : 'up'}">현금 ${dc >= 0 ? '+' : ''}${num(dc)}억</b></div>` });
  h += '<div class="panel"><table class="t"><tr><th>한 일</th><th>결과</th></tr>';
  if (!v.log.length) h += '<tr><td colspan="2" class="lg">기록된 일이 없습니다</td></tr>';
  h += v.log.map((l) => `<tr><td class="lg">${esc(l.title)}<br><span style="color:#fff">${esc(l.what)}</span></td><td class="${l.bad ? 'dn' : 'up'}">${esc(l.text)}</td></tr>`).join('');
  h += `<tr class="sum"><td>월말 현금</td><td>${eok(v.cash1)} <span style="color:#A9B6C0;font-weight:400">(월초 ${eok(v.cash0)})</span></td></tr></table></div>`;
  h += `<div class="panel"><h4>이번 달 숫자</h4><table class="t"><tr><td>매출</td><td>${eok(rec.rev)}</td></tr><tr><td>영업이익</td><td class="${rec.ebit < 0 ? 'dn' : ''}">${eok(rec.ebit)}</td></tr><tr><td>현금 변화</td><td class="${dc < 0 ? 'dn' : 'up'}">${dc >= 0 ? '+' : ''}${num(dc)}억</td></tr><tr><td>받을 돈 / 재고</td><td>${eok(rec.ar)} / ${eok(rec.inv)}</td></tr></table></div>`;
  const qNext = S.flow.q && S.flow.q.some((s) => s.t === 'quarter');
  return h + nextBtn(qNext ? '분기 성적표 보기' : '다음 달로 넘어가기');
}

// ---------- 화면: 분기 성적표 ----------
function quarterView() {
  const r = S.flow.rpt, dv = r.val.value - r.prev.val;
  const vals = S.hist.q.slice(-8).map((q) => q.val);
  return P.stage({ room: 'meeting', roomArg: vals, label: '분기 마감', who: '👩‍💼', name: r.label + ' 성적표', html: esc(`시장 ${E.K.phaseName[r.phase]} · 지난 분기 대비 회사 가치 ${(dv >= 0 ? '+' : '') + num(dv / 100) + '억'}`), me: false, cls: 'qpic',
    extra: `<div class="gstamp ${r.grade}">${r.grade}</div>` }) + nextBtn('다음 분기로') + reportHTML(r, true, true);
}
function reportHTML(r, withNext, noHead) {
  const v = r.val, dv = r.val.value - r.prev.val, dm = r.myValue - r.prev.myValue;
  const sgn = (x) => (x >= 0 ? '+' : '') + num(x / 100) + '억';
  let h = noHead ? '' : `<div class="grade ${r.grade}">${r.grade}</div><div class="h3">${esc(r.label)} 성적표</div><div class="sub">시장 ${E.K.phaseName[r.phase]} · 지난 분기 대비 회사 가치 ${sgn(dv)}</div><div style="clear:both"></div>`;
  h += `<div class="panel"><h4>회사 가치 — 식을 공개합니다</h4><div class="formula">
최근 4분기 영업이익 <b>${eok(v.ebit4)}</b> × ${v.evEbit.toFixed(1)}배 = ${eok(v.evP)} <span style="color:#A9B6C0">(이익 기준)</span><br>
최근 4분기 매출 <b>${eok(v.rev4)}</b> × ${v.psr.toFixed(2)}배 = ${eok(v.evS)} <span style="color:#A9B6C0">(매출 기준)</span><br>
이익률 ${num(v.margin * 100)}% → 이익 기준 ${Math.round(v.wP * 100)}% + 매출 기준 ${Math.round((1 - v.wP) * 100)}% = 영업가치 <b>${eok(v.ev)}</b><br>
회사 가치 = 영업가치 ${eok(v.ev)} + 현금 ${eok(v.cash)} − 빌린 돈 ${eok(v.debt)} = <b>${eok(v.value)}</b><br>
<span style="color:#A9B6C0">배수는 매출 성장률 ${num(v.growth)}%와 시장 국면(${E.K.phaseName[r.phase]}), 투자자 신뢰에 따라 달라집니다. 게임 안의 값입니다.</span></div></div>`;
  h += `<div class="panel"><h4>내 지분 가치</h4><table class="t"><tr><td>내 지분</td><td>${num(r.stake * 100)}%</td><td class="${r.stake < r.prev.stake ? 'dn' : 'up'}">${r.prev.stake ? (r.stake >= r.prev.stake ? '+' : '') + num((r.stake - r.prev.stake) * 100) + '%p' : ''}</td></tr><tr class="sum"><td>내 지분 가치</td><td>${eok(r.myValue)}</td><td class="${dm < 0 ? 'dn' : 'up'}">${sgn(dm)}</td></tr></table></div>`;
  if (r.look && r.prev && r.prev.look) {
    const a = r.prev.look, b = r.look, rows = [['라인', 'lines', '개'], ['직원', 'head', '명'], ['제품', 'prod', '개'], ['거래처', 'cust', '곳'], ['기술', 'lv', '단계'], ['진행 중 투자', 'inv', '건']];
    h += `<div class="panel"><h4>지난 분기 대비 달라진 것</h4><table class="t">${rows.map(([n, k, u]) => { const x = (b[k] || 0) - (a[k] || 0); return `<tr><td>${n}</td><td>${num(a[k] || 0)} → ${num(b[k] || 0)}${u}</td><td class="${x > 0 ? 'up' : x < 0 ? 'dn' : ''}">${x ? (x > 0 ? '+' : '') + num(x) : '그대로'}</td></tr>`; }).join('')}</table></div>`;
  }
  const pl = r.pl;  h += `<div class="panel"><h4>분기 손익</h4><table class="t"><tr><th></th><th>이번 분기</th><th>지난 분기</th></tr>${tableRows([
    ['매출', eok(pl.rev), eok(r.prev.rev)],
    ['매출원가', '-' + eok(pl.cogs), ''],
    ['원가율', pl.rev ? num(pl.cogs / pl.rev * 100) + '%' : '-', r.prev.cogsR ? num(r.prev.cogsR * 100) + '%' : ''],
    ['매출총이익', eok(pl.gp), ''],
    ['판매관리비', '-' + eok(pl.sga), ''],
    S2('영업이익', eok(pl.ebit), eok(r.prev.ebit)),
    ['이자', '-' + eok(pl.intx), ''],
    ...(pl.d && pl.d.impair ? [['투자 손상', '-' + eok(pl.d.impair), '']] : []), // 손상은 따로 한 줄, 나머지 기타 손익은 부호에 맞는 이름으로
    [pl.other + ((pl.d && pl.d.impair) || 0) < 0 ? '기타 손실' : '기타 수익', eok(pl.other + ((pl.d && pl.d.impair) || 0)), ''],
    ['세금', '-' + eok(pl.tax), ''],
    S2('순이익', eok(pl.ni), eok(r.prev.ni)),
  ])}</table></div>`;
  const b = r.bs, b0 = r.bs0;
  const dd = (a, c) => { const x = a - c; return x === 0 ? '' : `<span class="${x > 0 ? 'up' : 'dn'}" style="font-size:10.5px"> ${x > 0 ? '▲' : '▼'}${num(Math.abs(x) / 100)}</span>`; };
  h += `<div class="panel"><h4>간이 재무상태표 (분기말)</h4><table class="t"><tr><th>자산</th><th></th><th>부채·자본</th><th></th></tr>
<tr><td>현금</td><td>${eok(b.cash)}${dd(b.cash, b0.cash)}</td><td>빌린 돈</td><td>${eok(b.debt)}${dd(b.debt, b0.debt)}</td></tr>
<tr><td>받을 돈</td><td>${eok(b.ar)}${dd(b.ar, b0.ar)}</td><td>줄 돈</td><td>${eok(b.ap)}${dd(b.ap, b0.ap)}</td></tr>
<tr><td>재고</td><td>${eok(b.inv)}${dd(b.inv, b0.inv)}</td><td>자본</td><td>${eok(b.equity)}</td></tr>
<tr><td>설비</td><td>${eok(b.ppe)}${dd(b.ppe, b0.ppe)}</td><td></td><td></td></tr>${b.ia || b0.ia ? `<tr><td>투자 자산</td><td>${eok(b.ia || 0)}${dd(b.ia || 0, b0.ia || 0)}</td><td></td><td></td></tr>` : ''}
<tr class="sum"><td>자산 합계</td><td>${eok(b.assets)}</td><td>부채+자본</td><td>${eok(b.liab + b.equity)}</td></tr></table>
<div style="font-size:11px;color:#9FD9C5;margin-top:5px">${b.assets === b.liab + b.equity ? '✓ 자산 = 부채 + 자본 (맞음)' : '✗ 불일치'}</div></div>`;
  const cf = r.cf, d = cf.d;
  const dir = d.cust + d.supp + d.opex + d.int + d.tax + d.othop;
  h += `<div class="panel"><h4>현금은 왜 이렇게 변했나 (두 방식)</h4><table class="t"><tr><th>이익에서 조정</th><th></th></tr>${tableRows([
    ['순이익', eok(pl.ni)], ['+ 감가상각(안 나간 비용)', eok(cf.dep)], ['− 받을 돈 증가', eok(cf.ar)], ['− 재고 증가', eok(cf.inv)], ['+ 줄 돈 증가', eok(cf.ap)],
    S2('영업 현금', eok(cf.cfo)), ['투자(설비)', eok(cf.cfi)], ['재무(빌림·투자유치)', eok(cf.cff)],
    S2('현금 변화', eok(cf.cfo + cf.cfi + cf.cff))])}</table>
<table class="t" style="margin-top:8px"><tr><th>들어온 돈 − 나간 돈</th><th></th></tr>${tableRows([
    ['거래처에서 받은 돈', eok(d.cust)], ['재료·가공비로 쓴 돈', eok(d.supp)], ['인건비·광고 등', eok(d.opex)], ['이자·세금', eok(d.int + d.tax)], ['기타 수익', eok(d.othop)], ['설비 투자', eok(d.capex)], ['빌림·투자유치', eok(d.debt + d.equity)],
    S2('현금 변화', eok(cf.dCash))])}</table>
<div style="font-size:11px;color:#9FD9C5;margin-top:5px">${cf.cfo + cf.cfi + cf.cff === cf.dCash && dir + d.capex + d.debt + d.equity === cf.dCash ? '✓ 두 방식의 현금 변화가 같습니다' : '✗ 불일치'}</div></div>`;
  const L = r.listing;
  h += `<div class="panel"><h4>상장 요건 (게임 값) ${L.items.filter((x) => x.ok).length}/6</h4><div class="chk">${L.items.map((x) => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'}</span> ${esc(x.t)} · ${esc(x.now)}`).join('<br>')}</div>${S.pub ? '<div class="memo" style="margin-top:8px">상장사입니다.</div>' : L.ok && L.capOk ? '<div class="memo" style="margin-top:8px">요건과 회사 가치 문턱을 모두 넘었습니다. 본부에서 \'상장 추진\'을 고르세요.</div>' : L.ok ? '<div class="memo" style="margin-top:8px">요건은 갖췄습니다. 회사 가치 ${eok(E.listVal(S))}을 넘기면 상장을 추진할 수 있습니다.</div>' : ''}</div>`;
  if (r.mcap) h += `<div class="panel"><h4>주가</h4><table class="t"><tr><td>시가총액</td><td>${eok(r.mcap)}</td></tr><tr><td>적정가 기준 회사 가치</td><td>${eok(r.val.value)}</td></tr></table></div>`;
  return h + (withNext ? nextBtn('다음 분기로') : '');
}

// ---------- 화면: 시작·끝 ----------
function startView() {
  return P.title(S.co.name).replace('<div class="ttl">', '<div class="ttl"><div class="t0">사장이 되었습니다 · 소형 가전 회사</div>') + `<div class="intro gbox">
<label class="nmrow"><span>회사 이름을 지어 주세요.</span>
<input id="coname" maxlength="12" value="${esc(S.co.name)}"></label>
<p>소형 가전을 만들어 파는 비상장 회사의 대표입니다. 회사 가치는 약 1,000억, 내 지분은 56%입니다.</p>
<p><b>목표</b>: 회사 가치 ${eok(E.listVal(S))}을 넘기고 상장하기. 그다음은 시가총액 1조.</p>
<details><summary>규칙 더 보기</summary>
<p>시간은 주 단위로 흐릅니다. 매달 1주차는 임원 회의, 나머지 3주는 갈 곳을 직접 고릅니다. 가끔 급한 보고가 끼어들고, 앞서 고른 일이 몇 주 뒤 돌아오기도 합니다.</p>
<p>많이 팔수록 재고와 외상에 돈이 묶여, 흑자여도 현금이 마를 수 있습니다. 해마다 첫 달에 이사회가 대표 재신임을 표결합니다. 투자를 받아 지분이 줄면 내 쪽 이사도 줄어듭니다.</p>
<p style="color:#A9B6C0;font-size:12px">저장은 자동입니다. 되돌리기는 없습니다. 상장·매각·해임·파산 어느 쪽으로 끝나도 연혁에 남고 새 회사로 이어 갑니다.</p></details></div>${nextBtn('취임하기')}`;
}
const ENDK = { bankrupt: ['파산', '📉'], fired: ['해임', '🚪'], sold: ['매각', '🤝'], ipo: ['상장', '🔔'], quit: ['정리', '📦'], end: ['종료', '📦'] };
function overView() {
  const o = S.over, end = C.corp.ending(S), k = ENDK[o.kind] || ENDK.end;
  const room = { bankrupt: 'night', fired: 'hall', sold: 'city', ipo: 'studio' }[o.kind] || 'office';
  let h = P.stage({ room, label: `${k[1]} ${S.co.name} — ${k[0]}`, who: '🗞️', name: '경제 뉴스', html: esc(o.text), prop: k[1], cls: 'endpic', extra: `<div class="gstamp ${end.grade}">${end.grade}</div>` });
  h += `<div class="sub" style="margin-top:10px">${S.hist.q.length}분기 · 최고 회사 가치 ${eok(Math.max(S.peak || 0, end.cap || 0))}</div>`;
  h += o.kind === 'ipo' ? `<button class="btn" data-act="cont">상장사 사장으로 계속</button><button class="btn ghost" data-act="newco">새 회사 세우기</button>` : `<button class="btn" data-act="newco">새 회사로 다시 시작</button>`;
  h += `<div class="panel"><h4>내 몫 (등급 기준)</h4><table class="t">
<tr><td>${S.pub ? '시가총액' : '회사 가치'}</td><td>${o.kind === 'bankrupt' ? '0' : eok(end.cap)}</td></tr>
<tr><td>내 지분 ${num(E.stake(S) * 100)}%의 가치</td><td>${eok(end.hold)}</td></tr>
<tr><td>손에 쥔 돈 (구주 매출·매각 대금)</td><td>${eok(end.cash)}</td></tr>
<tr class="sum"><td>합계</td><td>${eok(end.wealth)}</td></tr></table>
<div style="font-size:11px;color:#A9B6C0;margin-top:5px">등급 S 1조 이상 · A 5,000억 · B 2,000억 · C 700억 · D 100억 (시작할 때 내 몫 약 560억)</div></div>`;
  h += `<div class="panel"><h4>회사 연혁</h4><div class="hist">${S.tl.slice(-10).map((x) => `<div class="row"><span style="color:#9EC5DC">${esc(E.weekLabel(x.week))}</span> · ${esc(x.text)}</div>`).join('')}</div></div>`;
  return h;
}

// ---------- 겹쳐 뜨는 화면 ----------
function overlay(html) { $('ovin').innerHTML = `<button class="x" data-act="close">닫기</button>${html}`; $('ov').classList.add('on'); $('ov').scrollTop = 0; }
function ovLedger() {
  const v = E.valuation(S), b = S.bal, q = S.per.q.pl;
  const eq = b.capital + b.re + E.ni(q);
  let h = `<div class="h3">장부</div><div class="sub">지금 이 순간의 재무상태 (분기 성적표는 석 달마다)</div>`;
  h += `<div class="panel"><h4>재무상태표 (현재)</h4><table class="t"><tr><th>자산</th><th></th><th>부채·자본</th><th></th></tr>
<tr><td>현금</td><td>${eok(b.cash)}</td><td>빌린 돈</td><td>${eok(b.debt)}</td></tr><tr><td>받을 돈</td><td>${eok(b.ar)}</td><td>줄 돈</td><td>${eok(b.ap)}</td></tr><tr><td>재고</td><td>${eok(b.inv)}</td><td>자본</td><td>${eok(eq)}</td></tr><tr><td>설비</td><td>${eok(b.ppe)}</td><td></td><td></td></tr>${b.ia ? `<tr><td>투자 자산</td><td>${eok(b.ia)}</td><td></td><td></td></tr>` : ''}
<tr class="sum"><td>합계</td><td>${eok(b.cash + b.ar + b.inv + b.ppe + (b.ia || 0))}</td><td>합계</td><td>${eok(b.ap + b.debt + eq)}</td></tr></table></div>`;
  h += `<div class="panel"><h4>이번 분기 누적 손익</h4><table class="t"><tr><td>매출</td><td>${eok(q.rev)}</td></tr><tr><td>매출원가</td><td>-${eok(q.cogs)}</td></tr><tr><td>판매관리비</td><td>-${eok(q.sga)}</td></tr><tr class="sum"><td>영업이익</td><td>${eok(q.rev - q.cogs - q.sga)}</td></tr></table></div>`;
  h += `<div class="panel"><h4>제품</h4><table class="t"><tr><th></th><th>가격</th><th>재고(개)</th></tr>${S.prod.map((p) => `<tr><td>${p.emoji} ${esc(p.name)}</td><td>${num(E.priceNow(S, p))}천원</td><td>${p.units.toLocaleString('ko-KR')}</td></tr>`).join('')}</table></div>`;
  h += `<div class="panel"><h4>경영 수치</h4><table class="t"><tr><td>브랜드 / 판로 / 기술력</td><td>${S.st.brand.toFixed(2)} / ${S.st.reach.toFixed(2)} / ${S.st.tech.toFixed(2)}</td></tr><tr><td>직원 사기</td><td>${Math.round(S.st.morale)}</td></tr><tr><td>외상 기간 / 안전 재고</td><td>${S.p.arDays}일 / ${S.p.safetyWk}주</td></tr><tr><td>공장 가동률(지난주)</td><td>${Math.round((S.lastUtil || 0) * 100)}%</td></tr><tr><td>은행 대출 여유</td><td>${eok(E.creditRoom(S))}</td></tr></table></div>`;
  if (S.rpt.length) h += `<button class="btn ghost" data-act="lastrpt">지난 분기 성적표 다시 보기</button>`;
  overlay(h);
}
function ovGoal() {
  const v = E.valuation(S), L = E.listing(S, v);
  let h = `<div class="h3">목표</div><div class="sub">회사 가치 ${eok(E.listVal(S))} → 상장 → 시가총액 1조</div>`;
  h += `<div class="panel"><h4>상장 요건 (게임 값) ${L.items.filter((x) => x.ok).length}/6</h4><div class="chk">${L.items.map((x) => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'}</span> ${esc(x.t)}<br><span style="color:#A9B6C0;margin-left:18px">지금 ${esc(x.now)}</span>`).join('<br>')}</div></div>`;
  h += `<div class="panel"><h4>회사 가치</h4><div class="formula">지금 ${eok(v.value)} · 상장 문턱 ${eok(E.listVal(S))}까지 ${num(Math.min(100, v.value / E.listVal(S) * 100))}%<br>문턱은 물가를 따라 오릅니다: 처음 ${eok(E.K.list.val)} → 지금 ${eok(E.listVal(S))}(물가 ${num((E.cpi(S) - 1) * 100)}%). 물가만 올라서 저절로 넘는 일이 없게 했습니다.<br>회사 가치 = 영업가치(이익 또는 매출 × 배수) + 현금 − 빌린 돈<br>영업가치는 분기마다, 현금과 빌린 돈은 매주 바뀝니다.</div></div>`;
  h += `<div class="panel"><h4>상장 절차</h4><div class="formula">회사 가치 ${eok(E.listVal(S))} + 요건 6개 → 본부에 '상장 추진'이 열림<br>주관사 고르기 → 예비심사 → 수요예측 → 공모가 결정 → 상장일. 단계마다 한 주씩 씁니다.<br>상장 뒤에는 주가가 매주 움직이고, 해마다 주주총회에서 재선임 표결을 합니다.</div></div>`;
  h += `<div class="panel"><h4>끝나는 길</h4><div class="formula">· 상장: 엔딩을 보고 상장사로 계속하거나 새 회사<br>· 해임: 해마다 첫 달 이사회 재신임(7명 중 4표). 지분이 줄면 내 쪽 이사가 줄고, 30% 밑이면 긴급 이사회<br>· 매각: 인수 제안을 받아들이면<br>· 파산: 현금이 바닥나고 아무도 돈을 대주지 않거나, 자본이 두 분기 연속 마이너스</div></div>`;
  overlay(h);
}
function ovHistory() {
  let h = `<div class="h3">연혁</div><div class="sub">지금까지의 회사들</div><div class="hist">`;
  for (const x of S.history) h += `<div class="row"><b>${esc(x.name)}</b> (${x.n}번째) · ${x.quarters}분기 · ${(ENDK[x.kind] || [x.kind])[0]}${x.listed && x.kind !== 'ipo' ? ' (상장사)' : ''}${x.grade ? ' · 등급 ' + x.grade : ''}<br><span style="color:#A9B6C0">최고 ${eok(x.peak)} · 마지막 ${eok(x.final)}${x.wealth !== undefined ? ' · 내 몫 ' + eok(x.wealth) : ''}</span></div>`;
  h += `<div class="row"><b>${esc(S.co.name)}</b> (${S.co.n}번째, 지금) · ${S.hist.q.length}분기${S.pub ? ' · 상장사' : ''}<br><span style="color:#A9B6C0">최고 ${eok(S.peak || 0)}</span></div>`;
  h += `<div class="row" style="color:#A9B6C0">${S.tl.slice(-8).map((x) => esc(E.weekLabel(x.week)) + ' ' + esc(x.text)).join('<br>')}</div>`;
  h += `</div><div class="panel"><h4>분기별 회사 가치</h4><table class="t"><tr><th></th><th>회사 가치</th><th>등급</th></tr>${S.hist.q.slice(-12).map((q) => `<tr><td>${esc(q.label)}</td><td>${eok(q.val)}</td><td>${q.grade}</td></tr>`).join('') || '<tr><td colspan="3" class="lg">아직 없음</td></tr>'}</table></div>`;
  overlay(h);
}
function ovSave() {
  const str = exportStr();
  overlay(`<div class="h3">저장</div><div class="sub">자동 저장 중입니다(이 브라우저). 다른 기기로 옮기려면 글자열을 복사하세요.</div>
<div class="panel"><h4>처음부터</h4><div style="font-size:12px;color:#A9B6C0">지금 회사(${esc(S.co.name)})는 연혁에 남기고 새 회사로 시작합니다. 되돌릴 수 없습니다.</div><button class="btn" data-act="restart">새 회사로 처음부터</button></div>
<div class="panel"><h4>내보내기</h4><textarea id="exp" readonly>${str}</textarea><button class="btn small" data-act="copy">복사</button></div>
<div class="panel"><h4>가져오기</h4><textarea id="imp" placeholder="저장 글자열을 붙여 넣으세요"></textarea><button class="btn small" data-act="import">불러오기</button><div id="impmsg" style="font-size:12px;color:#F7B69E;margin-top:6px"></div></div>
<div class="panel"><h4>과정 장면</h4><div style="font-size:12px;color:#A9B6C0">실행하면 1.5~3초 동안 장면 카드 안에서 과정을 보여 줍니다. 지금 ${C.anim.off() ? '꺼짐' : '켜짐'}.</div><button class="btn small ghost" data-act="animtoggle">${C.anim.off() ? '켜기' : '끄기'}</button></div>`);
}

// ---------- 그리기 ----------
function render() {
  C.anim.finish(); $('main').classList.remove('playing');
  const k = S.flow.k; const main = $('main');
  meters();
  let h;
  if (askResume) h = resumeView();
  else if (k === 'start') h = startView();
  else if (k === 'hq') h = hqView();
  else if (k === 'scene') h = sceneView();
  else if (k === 'result') h = resultView();
  else if (k === 'report') h = reportView();
  else if (k === 'month') h = monthView();
  else if (k === 'quarter') h = quarterView();
  else if (k === 'over') h = overView();
  else { D.pop(S); return render(); }
  main.innerHTML = h;
  $('app').className = askResume || k === 'start' ? 'title' : 'scenic';
  window.scrollTo(0, 0);
  if (k === 'quarter' && S.flow.rpt && runShown !== S.flow.rpt.label + S.co.n && !C.anim.off()) { // 성적표 위에 장면 카드를 잠깐 띄워 분기 마감 과정을 보여 준 뒤 접는다
    runShown = S.flow.rpt.label + S.co.n;
    C.anim.play({ a: 'run', label: S.flow.rpt.label }, main.querySelector('.pic'));
  }
}
let runShown = '', askResume = false;
// 첫 화면: 저장이 있으면 이어 하기 / 새 회사로 시작
function resumeView() {
  const d = dateInfo(S.week), cap = E.mcap(S);
  return P.title(S.co.name).replace('<div class="t1">사장의 시간</div>', '<div class="t1">사장의 시간</div><div class="t2">저장된 회사가 있습니다</div>') + `<div class="rsp"></div>
<button class="tile wide resume" data-act="resume"><div class="e">▶️</div><div><div class="n">이어 하기 · ${esc(S.co.name)}</div><small>${d.yr}년차 ${d.q}분기 · ${S.pub ? '시가총액' : '회사 가치'} ${eok(cap)} · 내 지분 ${num(E.stake(S) * 100)}%${S.over ? ' · 끝난 회사' : ''}</small></div></button>
<button class="tile wide" data-act="restart"><div class="e">🏭</div><div><div class="n">새 회사로 시작</div><small>지금 회사는 연혁에 남습니다${S.history.length ? ' (지금까지 ' + (S.history.length + 1) + '번째 회사)' : ''}</small></div></button>`;
}

// ---------- 눌림 ----------
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  try {
    if (act === 'resume') { askResume = false; render(); }
    else if (act === 'tile') { D.chooseTile(S, t.dataset.id); save(); render(); }
    else if (act === 'choose') {
      const view = lastView, i = +t.dataset.i;
      const res = D.choose(S, i);
      if (res) {
        res.stage = { bg: view.bg, label: sceneLabel(view), emoji: view.who.emoji, name: view.who.name, kind: view.kind, room: P.roomOf(view.bg, view.place, view.kind) }; save(); render();
        if (res.anims && res.anims.length && !C.anim.off()) { // 결과 화면의 장면 카드 안에서 과정을 먼저 보여 주고, 그동안 결과 글은 가려 둔다
          const main = $('main'); main.classList.add('playing');
          C.anim.play(Object.assign({ who: view.who.emoji, place: view.bg }, res.anims[0]), document.querySelector('#main .stage'), () => main.classList.remove('playing'));
        }
      }
    } else if (act === 'next') {
      if (S.flow.k === 'start') { const ni = $('coname'); const nm = ni ? ni.value.replace(/["'<>&]/g, '').trim().slice(0, 12) : ''; if (nm) S.co.name = nm; D.start(S); } else D.next(S);
      save(); render();
    } else if (act === 'newco') { S = D.newCompany(S); save(); render(); }
    else if (act === 'cont') { D.continueListed(S); save(); render(); }
    else if (act === 'animtoggle') { try { localStorage.setItem(C.anim.OFFKEY, C.anim.off() ? '0' : '1'); } catch (e) { /* 저장 공간 없음 */ } ovSave(); }
    else if (act === 'ledger') ovLedger();
    else if (act === 'goal') ovGoal();
    else if (act === 'history') ovHistory();
    else if (act === 'savemenu') ovSave();
    else if (act === 'close') $('ov').classList.remove('on');
    else if (act === 'lastrpt') { overlay(reportHTML(S.rpt[S.rpt.length - 1], false)); }
    else if (act === 'copy') { const e = $('exp'); e.select(); try { navigator.clipboard.writeText(e.value); } catch (x) { document.execCommand('copy'); } t.textContent = '복사됨'; }
    else if (act === 'import') { try { importStr($('imp').value); $('ov').classList.remove('on'); } catch (e) { $('impmsg').textContent = '불러오지 못했습니다: ' + e.message; } }
    else if (act === 'restart') { if (confirm('지금 회사를 연혁에 남기고 새 회사로 시작할까요?')) { S.over = S.over || { kind: 'quit', text: '대표가 회사를 정리했습니다.' }; S = D.newCompany(S); S.flow = { k: 'start' }; askResume = false; save(); $('ov').classList.remove('on'); render(); } }
  } catch (e) { $('main').innerHTML = `<div class="panel"><h4>오류</h4><div style="font-size:12px">${esc(e.message)}</div></div>`; console.error(e); }
});

// 첫 화면: 회사 이름을 고치면 그림 속 간판도 같이 바뀐다
document.addEventListener('input', (ev) => { if (ev.target.id === 'coname' && $('signname')) $('signname').textContent = ev.target.value; });

// ---------- 시작 ----------
function boot() {
  S = load();
  if (!S) { S = E.newGame((Date.now() ^ (Math.random() * 4294967296)) >>> 0); S.flow = { k: 'start' }; save(); }
  else if (S.flow.k !== 'start') askResume = true; // 저장이 있으면 첫 화면에서 이어 할지 새로 할지 고른다
  if (S.flow.k === 'run') D.pop(S);
  render();
  window.__game = { get S() { return S; }, set S(x) { S = x; }, render, save, A, D, E }; // 화면 시험용 손잡이
}
boot();
})();
