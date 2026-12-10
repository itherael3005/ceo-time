// 과정 장면: 결과 숫자만 뜨지 않고, 무슨 일이 벌어지는지 1.5~3초 동안 장면 카드 안에서 움직여 보여 준다.
// 재료는 게임 본래 화면 그대로다: 장소·인물 이모지, 둥근 칸, 하늘색 강조, 둥근 진행 막대. 누르면 건너뜀.
// 문법(모든 장면 공통): 왼쪽 = 장소(또는 출발점), 가운데 = 일이 진행되는 칸/움직이는 것, 오른쪽 아래 = 인물(고개 끄덕임),
//   아래 = 진행 글과 둥근 막대, 끝 = 가운데에 결과 칩.
(function () {
'use strict';
const C = window.CEO = window.CEO || {};
let cur = null;

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg = (t, a, b) => ease((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- 조각 ----------
function mk(parent, cls, html) { const e = document.createElement('div'); e.className = cls; if (html !== undefined) e.innerHTML = html; parent.appendChild(e); return e; }
function at(e, x, y, s, o, r, flip) { // x: 카드 폭의 %, y: px(카드 위에서), 가운데 기준
  e.style.left = x + '%'; e.style.top = y + 'px';
  e.style.transform = 'translate(-50%,-50%) scale(' + (flip ? -1 : 1) * (s === undefined ? 1 : s) + ',' + (s === undefined ? 1 : s) + ') rotate(' + (r || 0) + 'deg)';
  if (o !== undefined) e.style.opacity = o;
}
function emoji(L, ch, size) { const e = mk(L, 'pa em'); e.textContent = ch; e.style.fontSize = (size || 56) + 'px'; return e; }
// 인물: 오른쪽 아래. 진행 중엔 살짝 끄덕이고 끝에 한 번 크게 끄덕인다
function person(L, ch) { return emoji(L, ch || '🙂', 58); }
function nod(e, t, k) { at(e, 86, 150, 1, 1, Math.sin(t * Math.PI * 8) * 3 + (t > 0.85 ? Math.sin((t - 0.85) / 0.15 * Math.PI) * 14 : 0)); }
function slots(L, n, x0, x1, y, cls) { const a = []; for (let i = 0; i < n; i++) { const s = mk(L, 'pa slot ' + (cls || '')); s.dataset.base = cls || ''; at(s, n === 1 ? x0 : lerp(x0, x1, i / (n - 1)), y); a.push(s); } return a; }
function fill(a, k, mark) { const on = Math.floor(k * a.length + 0.0001); a.forEach((s, i) => { s.className = 'pa slot ' + (s.dataset.base || '') + (i < on ? ' ' + (typeof mark === 'function' ? mark(i) : (mark || 'on')) : ''); }); }
function chip(L, text, bad) { const e = mk(L, 'pa pc' + (bad ? ' bad' : '')); e.textContent = text; e.style.opacity = 0; return e; }
function showChip(e, t) { const k = seg(t, 0.82, 0.92); at(e, 50, 46, 0.85 + 0.15 * k, k); }

// ---------- 장면들 ----------
// setup(L, o) → 상태, frame(t, st, o). cap0 진행 글, cap1 끝 글
const SC = {
  build: {
    cap0: (o) => (o.n ? (o.renew ? '낡은 라인을 바꾸는 중…' : '새 라인을 까는 중…') : (o.s && /설비/.test(o.s) ? '설비를 들이는 중…' : '생산을 늘리는 중…')), cap1: (o) => (o.n ? (o.renew ? '교체 완료' : '착공 · 4주 뒤 가동') : (o.s && /설비/.test(o.s) ? '설치 완료' : '생산 늘림')),
    setup(L, o) {
      const pl = emoji(L, '🏭', 64); at(pl, 18, 104);
      const crane = emoji(L, o.n ? '🏗️' : '⚙️', 40);
      const row1 = slots(L, 6, 38, 68, 96), row2 = slots(L, 6, 38, 68, 120);
      return { pl, crane, rows: row1.concat(row2), who: person(L, o.who), c: chip(L, o.n ? '생산 능력 +' + Number(o.n).toLocaleString('ko-KR') + '칸' : (o.s || '생산을 늘렸습니다')) };
    },
    frame(t, s) { at(s.pl, 18, 104, 1 + 0.04 * Math.sin(t * Math.PI * 6)); at(s.crane, lerp(38, 68, seg(t, 0.05, 0.8)), 62, 1, 1, Math.sin(t * Math.PI * 10) * 8); fill(s.rows, seg(t, 0.05, 0.8)); nod(s.who, t); showChip(s.c, t); },
  },
  vote: {
    dur: 2900, cap0: (o) => (o.t || '표결') + ' 표결 중…', cap1: (o) => (o.pass ? '통과' : '부결'),
    setup(L, o) {
      const s = { faces: [], c: chip(L, (o.pct ? '찬성 ' + o.yes + '% · 반대 ' + o.no + '%' : '찬성 ' + o.yes + ' · 반대 ' + o.no) + (o.pass ? ' → 통과' : ' → 부결'), !o.pass) };
      (o.votes || []).forEach((v) => { const f = mk(L, 'pa face'); f.textContent = v.who === '내 쪽 이사' ? '🧑‍💼' : v.who === '사외이사' ? '🧑‍🏫' : '🤵'; s.faces.push(f); });
      s.yl = mk(L, 'pa lbl'); s.nl = mk(L, 'pa lbl'); s.yb = mk(L, 'pa hbar yes'); s.nb = mk(L, 'pa hbar no');
      for (const [e, y] of [[s.yl, 133], [s.nl, 153]]) { e.style.left = '8%'; e.style.top = (y - 7) + 'px'; }
      for (const [e, y] of [[s.yb, 128], [s.nb, 148]]) { e.style.left = '30%'; e.style.top = y + 'px'; }
      if (o.pct) { s.mid = mk(L, 'pa tick'); s.mid.style.display = 'block'; at(s.mid, 61, 143); } // 과반 선
      return s;
    },
    frame(t, s, o) {
      let y, n, wy, wn;
      if (o.votes) {
        const tot = o.votes.length, shown = Math.floor(seg(t, 0.05, 0.78) * tot + 0.0001);
        y = 0; n = 0;
        s.faces.forEach((f, i) => {
          const v = o.votes[i], on = i < shown, x = lerp(12, 88, i / (tot - 1));
          f.className = 'pa face' + (on ? (v.y ? ' yes' : ' no') : '');
          const age = on ? clamp01((seg(t, 0.05, 0.78) * tot - i)) : 0; // 막 바뀐 얼굴은 살짝 커졌다 돌아옴
          at(f, x, 86, on ? 1 + 0.15 * Math.sin(Math.min(1, age) * Math.PI) : 1);
          if (on) { if (v.y) y++; else n++; }
        });
        wy = y / tot * 62; wn = n / tot * 62; s.yl.textContent = '찬성 ' + y; s.nl.textContent = '반대 ' + n;
      } else {
        const k = seg(t, 0.05, 0.8); y = o.yes * k; n = o.no * k; wy = y / 100 * 62; wn = n / 100 * 62;
        s.yl.textContent = '찬성 ' + y.toFixed(1) + '%'; s.nl.textContent = '반대 ' + n.toFixed(1) + '%';
      }
      s.yb.style.width = wy + '%'; s.nb.style.width = wn + '%';
      showChip(s.c, t);
    },
  },
  launch: {
    cap0: () => '첫 물량을 내보내는 중…', cap1: () => '출시',
    setup(L, o) {
      const pl = emoji(L, o.place || '🔬', 60); at(pl, 16, 100);
      const shop = emoji(L, '🏬', 50); at(shop, 66, 100);
      const box = []; for (let i = 0; i < 4; i++) box.push(emoji(L, '📦', 30));
      return { pl, shop, box, who: person(L, o.who), c: chip(L, '신제품 ' + (o.name || '') + ' 출시') };
    },
    frame(t, s) {
      s.box.forEach((b, i) => { const k = seg(t, 0.08 + i * 0.13, 0.36 + i * 0.13); at(b, lerp(26, 60, k), 108 - Math.sin(k * Math.PI) * 26, k > 0.98 ? 0.6 : 1, k > 0 && k < 0.99 ? 1 : 0); });
      at(s.shop, 66, 100, 1 + 0.08 * seg(t, 0.75, 0.85) - 0.08 * seg(t, 0.85, 0.95));
      nod(s.who, t); showChip(s.c, t);
    },
  },
  shop: {
    cap0: () => '손님 반응을 보는 중…', cap1: (o) => (o.up ? '가격 인상 · 발길이 조금 줄었습니다' : '가격 인하 · 손님이 늘었습니다'),
    setup(L, o) {
      const st = emoji(L, '🏪', 64); at(st, 16, 100);
      const tag = mk(L, 'pa pc' + (o.up ? ' bad' : '')); tag.textContent = o.up ? '가격 ▲' : '가격 ▼'; at(tag, 16, 52, 0.85);
      const ppl = [], bub = [], faces = ['🧑', '👩', '🧓', '👨', '👧'];
      const n = o.up ? 4 : 5;
      for (let i = 0; i < n; i++) { ppl.push(emoji(L, faces[i], 34)); const b = mk(L, 'pa bub'); b.textContent = o.up ? (i % 2 ? '비싸요' : '음…') : '싸다!'; bub.push(b); }
      return { ppl, bub, c: chip(L, o.up ? '판매가 인상' : '판매가 인하', o.up) };
    },
    frame(t, s, o) {
      s.ppl.forEach((p, i) => {
        const k = seg(t, 0.04 + i * 0.12, 0.5 + i * 0.12);
        const back = o.up && i % 2 === 1;
        let x = lerp(92, 30, k), flip = false, op = 1;
        if (back && k > 0.65) { const r = seg(t, 0.5 + i * 0.12, 0.72 + i * 0.12); x = lerp(lerp(92, 30, 0.65), 96, r); flip = true; }
        if (!back && k >= 0.99) op = 0; // 가게로 들어감
        at(p, x, 116 + (i % 2) * 18 - Math.abs(Math.sin(t * 20 + i)) * 3, 1, t < 0.04 + i * 0.12 ? 0 : op, 0, !flip);
        const showB = k > 0.3 && k < 0.75; at(s.bub[i], x, 84 + (i % 2) * 18, 1, showB ? 1 : 0);
      });
      showChip(s.c, t);
    },
  },
  loan: {
    cap0: (o) => (o.repay ? '빚을 갚는 중…' : '대출 서류를 넘기는 중…'), cap1: (o) => (o.repay ? '상환 완료' : '승인'),
    setup(L, o) {
      const bank = emoji(L, '🏦', 58); at(bank, 16, 98);
      const co = emoji(L, '🏢', 54); at(co, 64, 98);
      const coins = []; for (let i = 0; i < 6; i++) coins.push(emoji(L, '🪙', 24));
      return { coins, who: person(L, o.who), c: chip(L, (o.repay ? '상환 ' : '대출 ') + Math.round(o.amt || 0) + '억') };
    },
    frame(t, s, o) {
      s.coins.forEach((c, i) => {
        const k = seg(t, 0.06 + i * 0.1, 0.34 + i * 0.1);
        const a = o.repay ? 64 : 16, b = o.repay ? 16 : 64;
        const land = k >= 0.99; // 도착한 동전은 아래에 쌓인다
        at(c, land ? b + (i % 3 - 1) * 5 : lerp(a, b, k), land ? 140 - Math.floor(i / 3) * 0 - (i % 3 === 1 ? 4 : 0) - Math.floor(i / 3) * 8 : 92 - Math.sin(k * Math.PI) * 34, 1, k > 0 ? 1 : 0);
      });
      nod(s.who, t); showChip(s.c, t);
    },
  },
  stamp: {
    cap0: () => '결재 올리는 중…', cap1: () => '결재 완료',
    setup(L, o) {
      const pl = emoji(L, o.place || '🏢', 54); at(pl, 16, 100);
      const doc = mk(L, 'pa doc'); doc.innerHTML = '<i></i><i></i><i></i><i></i><b></b>'; doc.querySelector('b').textContent = o.s || '';
      const seal = mk(L, 'pa seal' + (o.bad ? ' bad' : '')); seal.textContent = o.t || '승인';
      return { doc, seal, who: person(L, o.who), c: chip(L, o.s || o.t || '', o.bad) };
    },
    frame(t, s) {
      at(s.doc, 50, lerp(160, 102, seg(t, 0, 0.3)), 1, seg(t, 0, 0.2));
      const k = seg(t, 0.35, 0.6); at(s.seal, 60, 96, lerp(2.2, 1, k), k, -12);
      nod(s.who, t); showChip(s.c, t);
    },
  },
  hire: {
    cap0: (o) => (o.out ? '짐을 싸는 중…' : '첫 출근…'), cap1: (o) => (o.out ? '인력이 줄었습니다' : '새 식구 합류'),
    setup(L, o) {
      const door = emoji(L, '🚪', 54); at(door, 14, 102);
      const desks = slots(L, 5, 34, 70, 132), ppl = [], faces = ['🧑', '👩', '👨', '👩‍🦱', '🧑‍🦰'];
      for (let i = 0; i < 5; i++) ppl.push(emoji(L, faces[i], 30));
      return { desks, ppl, who: person(L, o.who), c: chip(L, o.out ? '인력 조정' : '채용 완료', o.out) };
    },
    frame(t, s, o) {
      s.ppl.forEach((p, i) => {
        let k = seg(t, 0.05 + i * 0.12, 0.4 + i * 0.12); if (o.out) k = 1 - k;
        const x = lerp(14, lerp(34, 70, i / 4), k), y = lerp(110, 112, k) - Math.abs(Math.sin(t * 18 + i)) * (k > 0 && k < 1 ? 3 : 0);
        at(p, x, y, 1, o.out ? (k > 0.02 ? 1 : 0) : (k > 0 ? 1 : 0));
      });
      fill(s.desks, o.out ? 1 - seg(t, 0.05, 0.9) : seg(t, 0.4, 0.95));
      nod(s.who, t); showChip(s.c, t);
    },
  },
  run: {
    dur: 2000, cap0: (o) => '분기 마감 중… ' + (o.label || ''), cap1: (o) => (o.label || '') + ' 마감',
    setup(L, o) {
      const cal = emoji(L, '🗓️', 54); at(cal, 14, 96);
      const wk = slots(L, 12, 32, 90, 120, 'wk');
      const run = emoji(L, '🏃', 34);
      return { wk, run, c: chip(L, (o.label || '') + ' 성적표') };
    },
    frame(t, s) {
      const k = seg(t, 0.03, 0.85); fill(s.wk, k);
      at(s.run, lerp(30, 92, k), 96 - Math.abs(Math.sin(t * 22)) * 5, 1, 1, 0, true);
      showChip(s.c, t);
    },
  },
  lab: {
    cap0: () => '실험 중…', cap1: (o) => (o.ok ? '실험 성공' : '일부 실패'),
    setup(L, o) {
      const pl = emoji(L, o.place || '🔬', 58); at(pl, 16, 100);
      return { cells: slots(L, 5, 36, 68, 88).concat(slots(L, 5, 36, 68, 112)), who: person(L, o.who), c: chip(L, o.ok ? '기술력 상승' : '일부만 건짐', !o.ok) };
    },
    frame(t, s, o) { fill(s.cells, seg(t, 0.05, 0.8), (i) => (o.ok || i % 3 ? 'ok' : 'bad')); nod(s.who, t); showChip(s.c, t); },
  },
  demand: {
    cap0: () => '기관 주문을 받는 중…', cap1: () => '수요예측 마감',
    setup(L, o) {
      const bars = []; for (let i = 0; i < 9; i++) { const b = mk(L, 'pa vb'); b.style.left = (10 + i * 7.5) + '%'; bars.push(b); }
      const num = mk(L, 'pa big'); return { bars, num, who: person(L, o.who), c: chip(L, '경쟁률 ' + Number(o.n).toLocaleString('ko-KR') + ' : 1') };
    },
    frame(t, s, o) {
      const k = seg(t, 0.05, 0.82), lim = Math.min(1, o.n / 1000);
      s.bars.forEach((b, i) => { const h = Math.max(2, (0.35 + 0.65 * ((i * 37) % 11) / 10) * 92 * lim * clamp01(k * 1.5 - i * 0.06)); b.style.height = h + 'px'; b.style.top = (150 - h) + 'px'; });
      s.num.textContent = Math.round(o.n * k).toLocaleString('ko-KR') + ' : 1'; at(s.num, 40, 52, 1, 1 - seg(t, 0.78, 0.84));
      nod(s.who, t); showChip(s.c, t);
    },
  },
  // 신규 투자: 실사(돋보기가 대상 위를 훑음) · 집행(동전이 회사에서 대상으로) · 결과(성공은 반짝, 보통은 끄덕, 실패는 흔들리고 📉)
  invest: {
    cap0: (o) => ({ review: '실사팀이 들여다보는 중…', pay: '돈을 보내는 중…', good: '결과를 받아 보는 중…', mid: '결과를 받아 보는 중…', bad: '결과를 받아 보는 중…', sold: '정리하는 중…' }[o.mode]),
    cap1: (o) => ({ review: o.s && /지켜봄/.test(o.s) ? '더 지켜봄' : '실사 시작', pay: '집행 완료', good: '성공', mid: '보통', bad: '실패 · 손상', sold: '중도 정리' }[o.mode]),
    setup(L, o) {
      const co = emoji(L, '🏢', 52); at(co, 16, 102);
      const tg = emoji(L, o.e || '💼', 60); at(tg, 60, 100);
      const s = { co, tg, who: person(L, o.who), c: chip(L, o.s || '', o.mode === 'bad'), coins: [], fx: [] };
      if (o.mode === 'pay') for (let i = 0; i < 6; i++) s.coins.push(emoji(L, '🪙', 22));
      if (o.mode === 'review') s.lens = emoji(L, '🔍', 34);
      if (o.mode === 'good') for (let i = 0; i < 6; i++) s.fx.push(emoji(L, '✨', 20));
      if (o.mode === 'bad') s.down = emoji(L, '📉', 34);
      return s;
    },
    frame(t, s, o) {
      if (o.mode === 'pay') s.coins.forEach((c, i) => { const k = seg(t, 0.05 + i * 0.1, 0.35 + i * 0.1); at(c, lerp(16, 60, k), 96 - Math.sin(k * Math.PI) * 30, 1, k > 0 && k < 0.98 ? 1 : 0); });
      let sc = 1, r = 0;
      if (o.mode === 'pay') sc = 1 + 0.12 * seg(t, 0.4, 0.8);
      if (o.mode === 'review') at(s.lens, 60 + Math.sin(t * Math.PI * 4) * 9, 92 + Math.cos(t * Math.PI * 4) * 7, 1, 1);
      if (o.mode === 'good') { sc = 1 + 0.25 * seg(t, 0.3, 0.6); s.fx.forEach((f, i) => { const a = i / 6 * Math.PI * 2 + t * 3, d = 40 * seg(t, 0.35, 0.8); at(f, 60 + Math.cos(a) * d / 3.6, 100 + Math.sin(a) * d, 1, seg(t, 0.35, 0.5)); }); }
      if (o.mode === 'mid' || o.mode === 'sold') r = Math.sin(t * Math.PI * 6) * 6 * seg(t, 0.2, 0.5);
      if (o.mode === 'bad') { r = Math.sin(t * 60) * 10 * (1 - seg(t, 0.4, 0.7)); sc = 1 - 0.15 * seg(t, 0.4, 0.8); at(s.down, 72, 72, 1, seg(t, 0.45, 0.6)); }
      at(s.tg, 60, 100, sc, o.mode === 'bad' ? 1 - 0.4 * seg(t, 0.5, 0.9) : 1, r);
      nod(s.who, t); showChip(s.c, t);
    },
  },
  bell: {
    dur: 2900, cap0: () => '개장 종이 울립니다…', cap1: (o) => '시초가 ' + Number(o.open).toLocaleString('ko-KR') + '원',
    setup(L, o) {
      const bell = emoji(L, '🔔', 52);
      const ns = 'http://www.w3.org/2000/svg', sv = document.createElementNS(ns, 'svg'); sv.setAttribute('viewBox', '0 0 100 100'); sv.setAttribute('preserveAspectRatio', 'none');
      const base = document.createElementNS(ns, 'line'); base.setAttribute('x1', 28); base.setAttribute('x2', 78); base.setAttribute('y1', 62); base.setAttribute('y2', 62); base.setAttribute('stroke', '#3A5266'); base.setAttribute('stroke-width', '0.8');
      const pl = document.createElementNS(ns, 'polyline'); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', o.open >= o.px0 ? '#9FD9C5' : '#F7B69E'); pl.setAttribute('stroke-width', '2.2'); pl.setAttribute('stroke-linejoin', 'round'); pl.setAttribute('vector-effect', 'non-scaling-stroke');
      base.setAttribute('vector-effect', 'non-scaling-stroke');
      sv.appendChild(base); sv.appendChild(pl); L.appendChild(sv);
      const lb = mk(L, 'pa lbl'); lb.textContent = '공모가 ' + Number(o.px0).toLocaleString('ko-KR') + '원';
      const ch = (o.open / o.px0 - 1) * 100;
      return { bell, pl, lb, who: person(L, o.who === '🔔' ? '🧑‍💼' : o.who), c: chip(L, '시초가 ' + (ch >= 0 ? '+' : '') + Math.round(ch) + '% · ' + Number(o.open).toLocaleString('ko-KR') + '원', ch < 0) };
    },
    frame(t, s, o) {
      at(s.bell, 14, 96, 1, 1, t < 0.35 ? Math.sin(t * 60) * 18 * (1 - t / 0.35) : 0);
      const k = seg(t, 0.3, 0.82), up = o.open >= o.px0, span = Math.min(30, 10 + Math.abs(o.open / o.px0 - 1) * 90);
      const pts = []; const N = Math.max(1, Math.floor(k * 20));
      for (let i = 0; i <= N; i++) { const x = 28 + i * 2.5; const y = 62 - (up ? 1 : -1) * (i / 20) * span + Math.sin(i * 1.7) * 3 * (1 - i / 20); pts.push(x.toFixed(1) + ',' + y.toFixed(1)); }
      s.pl.setAttribute('points', pts.join(' '));
      at(s.lb, 53, 136);
      nod(s.who, t); showChip(s.c, t);
    },
  },
};
// ---------- 재생 ----------
// 끔 설정 키는 3판 화풍부터 새 이름(2판에서 꺼 둔 값이 남아 계속 안 나오던 것을 막음)
const OFFKEY = 'ceo-anim-off-v3';
function off() { try { return localStorage.getItem(OFFKEY) === '1'; } catch (e) { return false; } }
function finish() {
  if (!cur) return;
  const c = cur; cur = null;
  cancelAnimationFrame(c.raf);
  if (c.layer && c.layer.parentNode) c.layer.remove();
  if (c.host) c.host.classList.remove('busy');
  if (c.done) c.done();
}
// o: { a: 종류, ...값, who: 인물 이모지, place: 장소 이모지 }, host: 장면 카드(.stage)
function play(o, host, done) {
  const sc = o && SC[o.a];
  if (!sc || off() || !host) { if (done) done(); return; }
  if (cur) finish();
  host.classList.add('busy');
  const L = mk(host, 'proc');
  const cap = mk(L, 'pcap'), bar = mk(L, 'pbar'), barIn = mk(bar, 'pbi');
  const st = sc.setup(L, o);
  if (o.delta && st.c) st.c.textContent = o.delta; // 끝 칩은 결과 화면과 같은 전→후
  const dur = sc.dur || 2800, t0 = performance.now();
  const me = cur = { layer: L, host, done, raf: 0 };
  L.addEventListener('click', (e) => { e.stopPropagation(); if (cur === me) finish(); });
  const step = (now) => {
    if (cur !== me) return;
    const t = Math.min(1, (now - t0) / dur);
    sc.frame(t, st, o);
    cap.textContent = t < 0.85 ? sc.cap0(o) : sc.cap1(o);
    barIn.style.width = (t * 100) + '%';
    if (t >= 1) { setTimeout(() => { if (cur === me) finish(); }, 550); return; }
    me.raf = requestAnimationFrame(step);
  };
  me.raf = requestAnimationFrame(step);
}
C.anim = { play, finish, off, OFFKEY, types: Object.keys(SC), playing: () => !!cur };
})();
