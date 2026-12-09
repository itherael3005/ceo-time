// 화면. 계산은 engine.js, 진행은 director.js, 글은 data/*.js. 여기는 그려 주고 눌림만 받는다.
(function () {
const C = window.CEO, E = C.engine, D = C.director, A = D.api;
const KEY = 'ceo-game-v1';
let S, lastView = null, lastShown = {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const eok = E.eok, num = E.num;

// ---------- 저장 ----------
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 없음 */ } }
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const j = JSON.parse(raw); if (j && j.v === 1 && j.bal) return j; } } catch (e) { /* 깨진 저장은 버림 */ }
  return null;
}
const exportStr = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
function importStr(str) {
  const j = JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))));
  if (!j || j.v !== 1 || !j.bal || !j.prod) throw new Error('저장 글자열이 아닙니다');
  S = j; if (!S.flow) S.flow = { k: 'start' };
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
  const vv = eokParts(v.value); setCell('m-val', vv[0], vv[1], false);
  setCell('m-run', run >= 12 ? '12+' : run.toFixed(1), '달', run < 3);
  const L = E.listing(S, v); const n = L.items.filter((x) => x.ok).length;
  $('goalbar').style.width = Math.min(100, v.value / 1000000 * 100) + '%';
  $('goaltxt').textContent = '요건 ' + n + '/6';
}

// ---------- 공통 조각 ----------
const S2 = (...a) => { a.cls = 'sum'; return a; };
const nextBtn = (t) => `<button class="btn" data-act="next">${t || '다음'}</button>`;
function tableRows(rows) { return rows.map((r) => `<tr class="${r.cls || ''}"><td>${esc(r[0])}</td>${r.slice(1).map((x) => `<td>${x}</td>`).join('')}</tr>`).join(''); }
function stageHTML(bg, label, who, urgent) {
  return `<div class="stage"><div class="bg">${bg}</div><div class="place${urgent ? ' urgent' : ''}">${esc(label)}</div><div class="who">${who}</div></div>`;
}
function sceneLabel(view) {
  const d = dateInfo(S.week);
  if (view.kind === 'event') return '급한 보고 · 일정에 없던 일';
  if (view.kind === 'decision' || view.kind === 'forecast') return '1주 · ' + (view.label || '임원 회의');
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
  if (id === 'hq' && V.listOk) return '상장 가능';
  return '';
}
function hqView() {
  const V = A.buildV(S);
  const notes = S.notes.splice(0, S.notes.length);
  let h = '<div class="hqh"><span>이번 주 갈 곳을 고르세요</span><span>시장 ' + E.K.phaseName[S.market.phase] + '</span></div>';
  if (notes.length) h += notes.map((n) => `<div class="memo">비서실 메모 · ${esc(n)}</div>`).join('');
  h += '<div class="tiles">';
  for (const p of C.data.places) {
    const tg = tileTag(V, p.id);
    h += `<button class="tile${p.id === 'rest' ? ' rest' : ''}" data-act="tile" data-id="${p.id}">${tg ? `<span class="tg">${tg}</span>` : ''}<div class="e">${p.emoji}</div><div class="n">${p.name}</div><small>${p.hint}</small></button>`;
  }
  h += '</div>';
  const low = S.st.energy < 30;
  h += `<div class="energy${low ? ' low' : ''}"><span>대표 체력</span><div class="bar"><b style="width:${S.st.energy}%"></b></div><span>${Math.round(S.st.energy)}</span></div>`;
  h += `<p class="note">매달 1주차는 임원 회의 · 나머지 3주는 직접 고릅니다 · 자동 저장</p>`;
  return h;
}

// ---------- 화면: 장면 ----------
function sceneView() {
  const view = A.render(S, S.flow.step); lastView = view;
  let h = stageHTML(view.bg || '🏢', sceneLabel(view), view.who.emoji, view.kind === 'event');
  h += `<div class="dlg"><div class="nm">${esc(view.who.name)}</div><div class="tx">${esc(view.text)}</div></div>`;
  if (view.warn) h += `<div class="warnl">${esc(view.warn)}</div>`;
  h += '<div class="ch">' + view.choices.map((c) => `<button class="opt" data-act="choose" data-i="${c.i}"${c.enabled ? '' : ' disabled'}>${esc(c.t)}${c.s || !c.enabled ? `<small>${esc(c.s)}${!c.enabled ? ` <span class="why">· ${esc(c.why)}</span>` : ''}</small>` : ''}</button>`).join('') + '</div>';
  return h;
}
function resultView() {
  const r = S.flow.res, st = r.stage || {};
  let h = stageHTML(st.bg || '🏢', st.label || '', st.emoji || '🙂', st.kind === 'event');
  if (r.reply) h += `<div class="dlg"><div class="nm">${esc(st.name || '')}</div><div class="tx">${esc(r.reply)}</div></div>`;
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
  let h = stageHTML('🏢', '1주 · 임원 회의 (매달)', '👩‍💼');
  h += `<div class="dlg"><div class="nm">재무이사 · ${esc(r.title)}</div><div class="tx">${r.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>`;
  if (r.table.length) h += `<div class="panel"><table class="t"><tr><th>지난달</th><th>실제</th><th></th></tr>${r.table.map((t) => `<tr><td>${esc(t[0])}</td><td>${esc(t[1])}</td><td class="${t[3] ? 'dn' : 'up'}">${esc(t[2])}</td></tr>`).join('')}</table></div>`;
  return h + nextBtn('결정하러 가기');
}

// ---------- 화면: 월 정리 ----------
function monthView() {
  const v = S.flow.view, rec = v.rec, dc = (v.cash1 - v.cash0) / 100;
  let h = `<div class="h3">${esc(v.label)} 정리</div><div class="sub">이번 달에 한 일과 결과</div>`;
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
  const r = S.flow.rpt; return reportHTML(r, true);
}
function reportHTML(r, withNext) {
  const v = r.val, dv = r.val.value - r.prev.val, dm = r.myValue - r.prev.myValue;
  const sgn = (x) => (x >= 0 ? '+' : '') + num(x / 100) + '억';
  let h = `<div class="grade ${r.grade}">${r.grade}</div><div class="h3">${esc(r.label)} 성적표</div><div class="sub">시장 ${E.K.phaseName[r.phase]} · 지난 분기 대비 회사 가치 ${sgn(dv)}</div><div style="clear:both"></div>`;
  h += `<div class="panel"><h4>회사 가치 — 식을 공개합니다</h4><div class="formula">
최근 4분기 영업이익 <b>${eok(v.ebit4)}</b> × ${v.evEbit.toFixed(1)}배 = ${eok(v.evP)} <span style="color:#A9B6C0">(이익 기준)</span><br>
최근 4분기 매출 <b>${eok(v.rev4)}</b> × ${v.psr.toFixed(2)}배 = ${eok(v.evS)} <span style="color:#A9B6C0">(매출 기준)</span><br>
이익률 ${num(v.margin * 100)}% → 이익 기준 ${Math.round(v.wP * 100)}% + 매출 기준 ${Math.round((1 - v.wP) * 100)}% = 영업가치 <b>${eok(v.ev)}</b><br>
회사 가치 = 영업가치 ${eok(v.ev)} + 현금 ${eok(v.cash)} − 빌린 돈 ${eok(v.debt)} = <b>${eok(v.value)}</b><br>
<span style="color:#A9B6C0">배수는 매출 성장률 ${num(v.growth)}%와 시장 국면(${E.K.phaseName[r.phase]}), 투자자 신뢰에 따라 달라집니다. 게임 안의 값입니다.</span></div></div>`;
  h += `<div class="panel"><h4>내 지분 가치</h4><table class="t"><tr><td>내 지분</td><td>${num(r.stake * 100)}%</td><td class="${r.stake < r.prev.stake ? 'dn' : 'up'}">${r.prev.stake ? (r.stake >= r.prev.stake ? '+' : '') + num((r.stake - r.prev.stake) * 100) + '%p' : ''}</td></tr><tr class="sum"><td>내 지분 가치</td><td>${eok(r.myValue)}</td><td class="${dm < 0 ? 'dn' : 'up'}">${sgn(dm)}</td></tr></table></div>`;
  const pl = r.pl;
  h += `<div class="panel"><h4>분기 손익</h4><table class="t"><tr><th></th><th>이번 분기</th><th>지난 분기</th></tr>${tableRows([
    ['매출', eok(pl.rev), eok(r.prev.rev)],
    ['매출원가', '-' + eok(pl.cogs), ''],
    ['매출총이익', eok(pl.gp), ''],
    ['판매관리비', '-' + eok(pl.sga), ''],
    S2('영업이익', eok(pl.ebit), eok(r.prev.ebit)),
    ['이자', '-' + eok(pl.intx), ''],
    ['기타 수익', eok(pl.other), ''],
    ['세금', '-' + eok(pl.tax), ''],
    S2('순이익', eok(pl.ni), eok(r.prev.ni)),
  ])}</table></div>`;
  const b = r.bs, b0 = r.bs0;
  const dd = (a, c) => { const x = a - c; return x === 0 ? '' : `<span class="${x > 0 ? 'up' : 'dn'}" style="font-size:10.5px"> ${x > 0 ? '▲' : '▼'}${num(Math.abs(x) / 100)}</span>`; };
  h += `<div class="panel"><h4>간이 재무상태표 (분기말)</h4><table class="t"><tr><th>자산</th><th></th><th>부채·자본</th><th></th></tr>
<tr><td>현금</td><td>${eok(b.cash)}${dd(b.cash, b0.cash)}</td><td>빌린 돈</td><td>${eok(b.debt)}${dd(b.debt, b0.debt)}</td></tr>
<tr><td>받을 돈</td><td>${eok(b.ar)}${dd(b.ar, b0.ar)}</td><td>줄 돈</td><td>${eok(b.ap)}${dd(b.ap, b0.ap)}</td></tr>
<tr><td>재고</td><td>${eok(b.inv)}${dd(b.inv, b0.inv)}</td><td>자본</td><td>${eok(b.equity)}</td></tr>
<tr><td>설비</td><td>${eok(b.ppe)}${dd(b.ppe, b0.ppe)}</td><td></td><td></td></tr>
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
  h += `<div class="panel"><h4>상장 요건 (게임 값) ${L.items.filter((x) => x.ok).length}/6</h4><div class="chk">${L.items.map((x) => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'}</span> ${esc(x.t)} · ${esc(x.now)}`).join('<br>')}</div>${L.ok ? '<div class="memo" style="margin-top:8px">요건을 모두 갖췄습니다. (상장 절차 자체는 이번 판에 아직 없습니다)</div>' : ''}${L.cap1jo ? '<div class="memo" style="margin-top:8px">회사 가치가 1조를 넘었습니다.</div>' : ''}</div>`;
  return h + (withNext ? nextBtn('다음 분기로') : '');
}

// ---------- 화면: 시작·끝 ----------
function startView() {
  return `<div class="intro"><div class="h3">사장이 되었습니다</div><div class="sub">소형 가전 회사</div>
<p style="margin:10px 0 4px">회사 이름을 지어 주세요.</p>
<input id="coname" maxlength="12" value="${esc(S.co.name)}" style="width:100%;box-sizing:border-box;font-size:18px;padding:10px 12px;border-radius:8px;border:1px solid #4A6072;background:#263746;color:#fff">
<p>소형 가전을 만들어 파는 비상장 회사의 대표입니다. 회사 가치는 약 1,000억, 내 지분은 56%입니다.</p>
<p><b>목표</b>: 상장하고, 시가총액 1조 회사로 키우기.</p>
<p>시간은 주 단위로 흐릅니다. 매달 1주차는 임원 회의에서 재무이사의 보고를 듣고 경영 결정을 합니다. 나머지 3주는 갈 곳을 직접 고릅니다. 가끔 급한 보고가 끼어듭니다.</p>
<p>많이 팔수록 재고와 외상에 돈이 묶여, 흑자여도 현금이 마를 수 있습니다. 투자를 받으면 내 지분이 줄고, 지분이 30% 밑으로 떨어지면 해임됩니다.</p>
<p style="color:#A9B6C0;font-size:12px">저장은 자동입니다. 되돌리기는 없습니다. 회사가 망해도 연혁에 남고 새 회사로 다시 시작합니다.</p></div>${nextBtn('취임하기')}`;
}
function overView() {
  const o = S.over; const lastQ = S.hist.q[S.hist.q.length - 1];
  const kind = { bankrupt: '파산', fired: '해임' }[o.kind] || '종료';
  let h = `<div class="h3">${esc(S.co.name)} — ${kind}</div><div class="sub">${S.hist.q.length}분기 · 최고 회사 가치 ${eok(S.peak || 0)}</div>`;
  h += `<div class="dlg"><div class="nm">경제 뉴스</div><div class="tx">${esc(o.text)}</div></div>`;
  if (lastQ) h += `<div class="panel"><table class="t"><tr><td>마지막 회사 가치</td><td>${eok(lastQ.val)}</td></tr><tr><td>마지막 분기 등급</td><td>${lastQ.grade}</td></tr><tr><td>내 지분</td><td>${num(E.stake(S) * 100)}%</td></tr></table></div>`;
  return h + `<button class="btn" data-act="newco">새 회사로 다시 시작</button>`;
}

// ---------- 겹쳐 뜨는 화면 ----------
function overlay(html) { $('ovin').innerHTML = `<button class="x" data-act="close">닫기</button>${html}`; $('ov').classList.add('on'); $('ov').scrollTop = 0; }
function ovLedger() {
  const v = E.valuation(S), b = S.bal, q = S.per.q.pl;
  const eq = b.capital + b.re + E.ni(q);
  let h = `<div class="h3">장부</div><div class="sub">지금 이 순간의 재무상태 (분기 성적표는 석 달마다)</div>`;
  h += `<div class="panel"><h4>재무상태표 (현재)</h4><table class="t"><tr><th>자산</th><th></th><th>부채·자본</th><th></th></tr>
<tr><td>현금</td><td>${eok(b.cash)}</td><td>빌린 돈</td><td>${eok(b.debt)}</td></tr><tr><td>받을 돈</td><td>${eok(b.ar)}</td><td>줄 돈</td><td>${eok(b.ap)}</td></tr><tr><td>재고</td><td>${eok(b.inv)}</td><td>자본</td><td>${eok(eq)}</td></tr><tr><td>설비</td><td>${eok(b.ppe)}</td><td></td><td></td></tr>
<tr class="sum"><td>합계</td><td>${eok(b.cash + b.ar + b.inv + b.ppe)}</td><td>합계</td><td>${eok(b.ap + b.debt + eq)}</td></tr></table></div>`;
  h += `<div class="panel"><h4>이번 분기 누적 손익</h4><table class="t"><tr><td>매출</td><td>${eok(q.rev)}</td></tr><tr><td>매출원가</td><td>-${eok(q.cogs)}</td></tr><tr><td>판매관리비</td><td>-${eok(q.sga)}</td></tr><tr class="sum"><td>영업이익</td><td>${eok(q.rev - q.cogs - q.sga)}</td></tr></table></div>`;
  h += `<div class="panel"><h4>제품</h4><table class="t"><tr><th></th><th>가격</th><th>재고(개)</th></tr>${S.prod.map((p) => `<tr><td>${p.emoji} ${esc(p.name)}</td><td>${num(E.priceNow(S, p))}천원</td><td>${p.units.toLocaleString('ko-KR')}</td></tr>`).join('')}</table></div>`;
  h += `<div class="panel"><h4>경영 수치</h4><table class="t"><tr><td>브랜드 / 판로 / 기술력</td><td>${S.st.brand.toFixed(2)} / ${S.st.reach.toFixed(2)} / ${S.st.tech.toFixed(2)}</td></tr><tr><td>직원 사기</td><td>${Math.round(S.st.morale)}</td></tr><tr><td>외상 기간 / 안전 재고</td><td>${S.p.arDays}일 / ${S.p.safetyWk}주</td></tr><tr><td>공장 가동률(지난주)</td><td>${Math.round((S.lastUtil || 0) * 100)}%</td></tr><tr><td>은행 대출 여유</td><td>${eok(E.creditRoom(S))}</td></tr></table></div>`;
  if (S.rpt.length) h += `<button class="btn ghost" data-act="lastrpt">지난 분기 성적표 다시 보기</button>`;
  overlay(h);
}
function ovGoal() {
  const v = E.valuation(S), L = E.listing(S, v);
  let h = `<div class="h3">목표</div><div class="sub">상장 → 시가총액 1조</div>`;
  h += `<div class="panel"><h4>상장 요건 (게임 값) ${L.items.filter((x) => x.ok).length}/6</h4><div class="chk">${L.items.map((x) => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'}</span> ${esc(x.t)}<br><span style="color:#A9B6C0;margin-left:18px">지금 ${esc(x.now)}</span>`).join('<br>')}</div></div>`;
  h += `<div class="panel"><h4>회사 가치</h4><div class="formula">지금 ${eok(v.value)} · 1조까지 ${num(v.value / 1000000 * 100)}%<br>회사 가치 = 영업가치(이익 또는 매출 × 배수) + 현금 − 빌린 돈<br>영업가치는 분기마다, 현금과 빌린 돈은 매주 바뀝니다.</div></div>`;
  h += `<div class="panel"><h4>지는 조건</h4><div class="formula">· 현금이 바닥나고 은행·투자자 모두 돈을 대주지 않으면 파산<br>· 자본이 두 분기 연속 마이너스면 파산<br>· 내 지분이 30% 밑이면 해임</div></div>`;
  overlay(h);
}
function ovHistory() {
  let h = `<div class="h3">연혁</div><div class="sub">지금까지의 회사들</div><div class="hist">`;
  for (const x of S.history) h += `<div class="row"><b>${esc(x.name)}</b> (${x.n}번째) · ${x.quarters}분기 · ${{ bankrupt: '파산', fired: '해임' }[x.kind] || x.kind}<br><span style="color:#A9B6C0">최고 ${eok(x.peak)} · 마지막 ${eok(x.final)}</span></div>`;
  h += `<div class="row"><b>${esc(S.co.name)}</b> (${S.co.n}번째, 지금) · ${S.hist.q.length}분기<br><span style="color:#A9B6C0">최고 ${eok(S.peak || 0)}</span></div>`;
  h += `</div><div class="panel"><h4>분기별 회사 가치</h4><table class="t"><tr><th></th><th>회사 가치</th><th>등급</th></tr>${S.hist.q.slice(-12).map((q) => `<tr><td>${esc(q.label)}</td><td>${eok(q.val)}</td><td>${q.grade}</td></tr>`).join('') || '<tr><td colspan="3" class="lg">아직 없음</td></tr>'}</table></div>`;
  overlay(h);
}
function ovSave() {
  const str = exportStr();
  overlay(`<div class="h3">저장</div><div class="sub">자동 저장 중입니다(이 브라우저). 다른 기기로 옮기려면 글자열을 복사하세요.</div>
<div class="panel"><h4>내보내기</h4><textarea id="exp" readonly>${str}</textarea><button class="btn small" data-act="copy">복사</button></div>
<div class="panel"><h4>가져오기</h4><textarea id="imp" placeholder="저장 글자열을 붙여 넣으세요"></textarea><button class="btn small" data-act="import">불러오기</button><div id="impmsg" style="font-size:12px;color:#F7B69E;margin-top:6px"></div></div>
<div class="panel"><h4>처음부터</h4><div style="font-size:12px;color:#A9B6C0">지금 회사를 연혁에 남기고 새 회사로 시작합니다. 되돌릴 수 없습니다.</div><button class="btn small ghost" data-act="restart">새 회사로 시작</button></div>`);
}

// ---------- 그리기 ----------
function render() {
  const k = S.flow.k; const main = $('main');
  meters();
  let h;
  if (k === 'start') h = startView();
  else if (k === 'hq') h = hqView();
  else if (k === 'scene') h = sceneView();
  else if (k === 'result') h = resultView();
  else if (k === 'report') h = reportView();
  else if (k === 'month') h = monthView();
  else if (k === 'quarter') h = quarterView();
  else if (k === 'over') h = overView();
  else { D.pop(S); return render(); }
  main.innerHTML = h;
  window.scrollTo(0, 0);
}

// ---------- 눌림 ----------
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  try {
    if (act === 'tile') { D.chooseTile(S, t.dataset.id); save(); render(); }
    else if (act === 'choose') {
      const view = lastView, i = +t.dataset.i;
      const res = D.choose(S, i);
      if (res) { res.stage = { bg: view.bg, label: sceneLabel(view), emoji: view.who.emoji, name: view.who.name, kind: view.kind }; save(); render(); }
    } else if (act === 'next') {
      if (S.flow.k === 'start') { const ni = $('coname'); const nm = ni ? ni.value.replace(/["'<>&]/g, '').trim().slice(0, 12) : ''; if (nm) S.co.name = nm; D.start(S); } else D.next(S);
      save(); render();
    } else if (act === 'newco') { S = D.newCompany(S); save(); render(); }
    else if (act === 'ledger') ovLedger();
    else if (act === 'goal') ovGoal();
    else if (act === 'history') ovHistory();
    else if (act === 'savemenu') ovSave();
    else if (act === 'close') $('ov').classList.remove('on');
    else if (act === 'lastrpt') { overlay(reportHTML(S.rpt[S.rpt.length - 1], false)); }
    else if (act === 'copy') { const e = $('exp'); e.select(); try { navigator.clipboard.writeText(e.value); } catch (x) { document.execCommand('copy'); } t.textContent = '복사됨'; }
    else if (act === 'import') { try { importStr($('imp').value); $('ov').classList.remove('on'); } catch (e) { $('impmsg').textContent = '불러오지 못했습니다: ' + e.message; } }
    else if (act === 'restart') { if (confirm('지금 회사를 연혁에 남기고 새 회사로 시작할까요?')) { S.over = S.over || { kind: 'quit', text: '대표가 회사를 정리했습니다.' }; S = D.newCompany(S); save(); $('ov').classList.remove('on'); render(); } }
  } catch (e) { $('main').innerHTML = `<div class="panel"><h4>오류</h4><div style="font-size:12px">${esc(e.message)}</div></div>`; console.error(e); }
});

// ---------- 시작 ----------
function boot() {
  S = load();
  if (!S) { S = E.newGame((Date.now() ^ (Math.random() * 4294967296)) >>> 0); S.flow = { k: 'start' }; save(); }
  if (S.flow.k === 'run') D.pop(S);
  render();
  window.__game = { get S() { return S; }, render, save, A, D, E };
}
boot();
})();
