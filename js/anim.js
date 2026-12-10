// 과정 장면: 결과 숫자만 뜨지 않고, 무슨 일이 벌어지는지 2~4초짜리 도트 그림으로 보여 준다.
// 그림은 전부 코드로 그린다(이미지 파일 없음). 160×100 캔버스를 2배로 키워 도트가 보이게 한다. 누르면 건너뜀.
// 창 모양만 90년대 PC풍(회색 입체 창, 파란 제목줄)이고 나머지 화면은 그대로다.
(function () {
'use strict';
const C = window.CEO = window.CEO || {};
const W = 160, H = 100;
const P = {
  sky: '#6c9cd0', sky2: '#9cc4e8', grass: '#3e8a3e', dirt: '#7a5a34', dark: '#1c1c24', gray: '#a8a8b0', light: '#dcdce0', white: '#fcfcfc',
  red: '#c83030', green: '#30a858', yellow: '#f0cc38', blue: '#3058c8', navy: '#182868', brown: '#8a5a2a', skin: '#f0c08c', wall: '#d8c8a0',
  glass: '#88c8e8', brick: '#b8583a', brick2: '#94402a', floor: '#c89c64', paper: '#f4f0e0', coin: '#e8b828', teal: '#2a9a9a', purple: '#7048a8',
};
const SHIRTS = [P.red, P.blue, P.green, P.purple, P.teal, '#d07828'];
let ctx = null, raf = 0, cur = null;

// ---------- 그리기 도구 ----------
function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function T(s, x, y, c, size, align) {
  ctx.fillStyle = c; ctx.font = 'bold ' + (size || 9) + 'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top'; ctx.fillText(s, Math.round(x), Math.round(y));
}
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg = (t, a, b) => ease((t - a) / (b - a));
function person(x, y, shirt, frame, hair) { // 발이 y, 폭 7, 키 13
  x = Math.round(x);
  R(x + 2, y - 13, 3, 1, hair || '#302018'); R(x + 2, y - 12, 3, 3, P.skin); R(x + 1, y - 9, 5, 5, shirt);
  R(x, y - 8, 1, 3, P.skin); R(x + 6, y - 8, 1, 3, P.skin);
  if (frame % 2) { R(x + 1, y - 4, 2, 4, P.navy); R(x + 4, y - 4, 2, 3, P.navy); } else { R(x + 1, y - 4, 2, 3, P.navy); R(x + 4, y - 4, 2, 4, P.navy); }
}
function bubble(x, y, s, col) {
  const w = s.length * 9 + 6;
  R(x, y, w, 12, P.white); R(x + 4, y + 12, 3, 2, P.white);
  ctx.strokeStyle = P.dark; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, w - 1, 11);
  T(s, x + 3, y + 1, col || P.dark, 9);
}
function sky(top, bottom) { R(0, 0, W, H, top || P.sky); R(0, 0, W, 30, bottom || P.sky2); }
function seal(x, y, s, col, k) { // 도장 자국
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.18); ctx.globalAlpha = k === undefined ? 1 : k;
  ctx.strokeStyle = col || P.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
  T(s, 0, -6, col || P.red, 10, 'center'); ctx.restore();
}

// ---------- 장면들 ----------
// 각 장면: { title, dur(ms), cap0(진행 중 글), cap1(끝 글), draw(t, o, frame) }
const SC = {
  build: { title: '공사 현장', cap0: () => '새 라인 올리는 중…', cap1: (o) => '완공 · 생산 능력 +' + Number(o.n || 0).toLocaleString('ko-KR') + '칸',
    draw(t, o, fr) {
      sky(); R(0, 80, W, 20, P.grass); R(0, 78, W, 2, P.dirt);
      R(130, 14, 3, 64, P.yellow); R(92, 14, 44, 3, P.yellow); for (let i = 0; i < 11; i++) R(94 + i * 4, 15, 1, 1, P.dark);
      const hy = 20 + Math.round(18 * Math.abs(Math.sin(t * 7))); R(104, 17, 1, hy - 17, P.dark); R(100, hy, 9, 4, P.brick);
      const rows = Math.floor(seg(t, 0.05, 0.78) * 10);
      for (let r = 0; r < rows; r++) {
        const y = 78 - (r + 1) * 5; R(36, y, 60, 5, r % 2 ? P.brick : P.brick2);
        for (let i = 0; i < 8; i++) R(37 + i * 8 + (r % 2) * 4, y + 2, 1, 1, '#6e2a18');
        if (r % 3 === 1) for (let i = 0; i < 4; i++) R(42 + i * 14, y, 7, 4, P.glass);
      }
      if (rows >= 10) {
        R(32, 24, 68, 4, P.dark); R(82, 12, 6, 12, P.gray);
        for (let i = 0; i < 3; i++) { const k = (t * 2.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; R(84 + k * 12, 10 - k * 10, 4 + k * 5, 3 + k * 3, P.light); ctx.globalAlpha = 1; }
        R(56, 66, 12, 12, P.dark); T('NEW', 66, 31, P.yellow, 8, 'center');
      }
      person(12 + (fr % 40), 92, P.yellow, fr >> 2, P.yellow);
    } },
  launch: { title: '포장 라인', cap0: () => '첫 물량 포장 중…', cap1: (o) => '신제품 ' + (o.name || '') + ' 출시',
    draw(t, o, fr) {
      R(0, 0, W, H, '#585868'); R(0, 64, W, 36, '#3a3a48');
      R(0, 58, W, 6, P.dark); for (let i = 0; i < 20; i++) R(((i * 9 - fr) % 180 + 180) % 180 - 10, 59, 4, 1, P.gray);
      const n = 6;
      for (let i = 0; i < n; i++) { const x = (t * 1.6 - i * 0.18) * W; if (x > -12 && x < W) { R(x, 46, 12, 12, P.brown); R(x, 51, 12, 2, '#6a4018'); R(x + 4, 46, 4, 12, '#b07a3a'); } }
      const k = seg(t, 0.62, 0.9);
      if (k > 0) {
        const s = 1 + k * 1.2; const bw = 18 * s, bh = 18 * s; const x = 80 - bw / 2, y = 34 - bh / 2;
        R(x, y, bw, bh, P.white); R(x, y, bw, 4 * s, P.red); T('NEW', 80, y + bh / 2 - 3, P.red, Math.round(7 * s), 'center');
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * 4; R(80 + Math.cos(a) * (bw * 0.9), 34 + Math.sin(a) * (bh * 0.9), 2, 2, P.yellow); }
      }
    } },
  shop: { title: '매장', cap0: () => '손님 반응 보는 중…', cap1: (o) => (o.up ? '판매가 인상 · 손님이 조금 줄어듦' : '판매가 인하 · 손님이 늘어남'),
    draw(t, o, fr) {
      sky(); R(0, 84, W, 16, '#8c8c94');
      R(8, 30, 56, 54, P.wall); R(8, 24, 56, 8, P.red); for (let i = 0; i < 7; i++) R(8 + i * 8, 24, 4, 8, P.white);
      R(30, 56, 14, 28, P.dark); R(12, 40, 14, 12, P.glass); R(48, 40, 12, 12, P.glass);
      T((o.up ? '▲' : '▼') + '가격', 36, 6, o.up ? P.red : P.blue, 10, 'center');
      const n = o.up ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const st = i * 0.13, k = clamp01((t - st) / 0.55);
        if (t < st) continue;
        const back = o.up && i % 2 === 1;
        let x = 150 - k * 110;
        if (back && k > 0.7) x = 150 - 0.7 * 110 + (k - 0.7) * 160;
        if (!back && k >= 1) continue; // 가게로 들어감
        person(x, 92, SHIRTS[i % SHIRTS.length], (fr >> 2) + i);
        if (k > 0.45 && k < 0.95) bubble(x - 6, 62 - (i % 2) * 14, o.up ? (back ? '비싸요' : '음…') : '싸다!', o.up ? P.red : P.green);
      }
    } },
  loan: { title: '은행 창구', cap0: (o) => (o.repay ? '상환 처리 중…' : '대출 상담 중…'), cap1: (o) => (o.repay ? '상환 ' : '승인 · ') + Math.round(o.amt || 0) + '억',
    draw(t, o, fr) {
      R(0, 0, W, H, '#c8b898'); R(0, 70, W, 30, P.floor); R(0, 54, W, 18, P.brown); R(0, 52, W, 3, '#5a3a1a');
      for (let i = 0; i < 8; i++) R(10 + i * 20, 14, 2, 38, P.gray); R(0, 12, W, 3, P.gray);
      person(120, 52, P.navy, 0, '#606060'); T('은행', 120, 2, P.navy, 9);
      person(30, 92, P.dark, (fr >> 3));
      const amt = Math.max(1, Math.round(o.amt || 10)), stacks = Math.min(6, Math.ceil(amt / 10));
      const shown = seg(t, 0.1, 0.75) * stacks * 6;
      for (let s = 0; s < stacks; s++) for (let c = 0; c < 6; c++) { if (s * 6 + c >= shown) break; R(62 + s * 9, 50 - c * 3, 8, 2, P.coin); R(62 + s * 9, 50 - c * 3 + 2, 8, 1, '#9a7410'); }
      if (t > 0.78) seal(88, 30, o.repay ? '상환' : '승인', P.red, seg(t, 0.78, 0.86));
    } },
  stamp: { title: '결재', cap0: () => '결재 올리는 중…', cap1: (o) => (o.s || o.t || ''),
    draw(t, o, fr) {
      R(0, 0, W, H, '#6a4a2a'); for (let i = 0; i < 6; i++) R(0, i * 17, W, 1, '#5a3c20');
      const py = 100 - seg(t, 0, 0.35) * 86; R(44, py, 72, 88, P.paper); for (let i = 0; i < 7; i++) R(52, py + 12 + i * 9, 40 + (i * 13) % 18, 2, '#b8b4a0');
      T(o.s ? String(o.s).slice(0, 9) : '', 80, py + 3, P.dark, 8, 'center');
      const hit = 0.58;
      if (t < hit) { const sy = -40 + seg(t, 0.35, hit) * 70; R(68, sy, 24, 22, P.brown); R(64, sy + 22, 32, 8, P.red); }
      else {
        const k = seg(t, hit, hit + 0.12); const up = (t - hit) * 140;
        seal(80, 62, o.t || '승인', o.bad ? P.blue : P.red, 1);
        if (up < 60) { R(68, 8 - up, 24, 22, P.brown); R(64, 30 - up, 32, 8, P.red); }
        if (k < 1) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; R(80 + Math.cos(a) * 22 * k, 62 + Math.sin(a) * 22 * k, 2, 2, P.yellow); } }
      }
    } },
  hire: { title: '사무실', cap0: (o) => (o.out ? '짐 싸는 중…' : '첫 출근…'), cap1: (o) => (o.out ? '인력 줄어듦' : '새 식구 합류'),
    draw(t, o, fr) {
      R(0, 0, W, H, '#c8c0b0'); R(0, 70, W, 30, '#9c8c74'); R(140, 34, 16, 36, P.brown); R(142, 50, 2, 2, P.coin);
      const desks = [[20, 64], [52, 64], [84, 64], [36, 86], [68, 86], [100, 86]];
      for (const [x, y] of desks) { R(x, y - 8, 20, 3, P.brown); R(x + 2, y - 5, 2, 5, '#5a3a1a'); R(x + 16, y - 5, 2, 5, '#5a3a1a'); R(x + 6, y - 15, 8, 6, P.dark); R(x + 7, y - 14, 6, 4, P.glass); }
      const n = Math.max(3, Math.min(5, o.n || 4));
      for (let i = 0; i < n; i++) {
        const [dx, dy] = desks[i];
        let k = clamp01((t - i * 0.12) / 0.5); if (o.out) k = 1 - k;
        const x = 146 + (dx + 4 - 146) * k, y = 70 + (dy - 2 - 70) * k;
        person(x, Math.round(y), SHIRTS[i], k > 0 && k < 1 ? (fr >> 2) + i : 0);
        if (o.out && k < 1 && k > 0) R(x + 6, y - 6, 4, 4, P.brown);
      }
    } },
  run: { title: '분기 마감', dur: 2200, cap0: (o) => '달려오는 중… ' + (o.label || ''), cap1: (o) => (o.label || '') + ' 마감',
    draw(t, o, fr) {
      sky('#203060', '#304880'); for (let i = 0; i < 18; i++) R((i * 37) % W, (i * 23) % 40, 1, 1, P.white);
      R(0, 70, W, 30, '#404048'); for (let i = 0; i < 10; i++) R(((i * 20 - fr * 3) % 200 + 200) % 200 - 20, 84, 10, 2, P.yellow);
      const x = 8 + t * 130; person(x, 80, P.red, fr >> 1); for (let i = 1; i < 4; i++) R(x - i * 5, 74 + i, 3, 1, P.light);
      R(10, 46, 140, 10, P.dark); R(11, 47, 138 * t, 8, P.green); for (let i = 1; i < 3; i++) R(10 + i * 46.6, 46, 1, 10, P.gray);
      T(Math.round(t * 100) + '%', 80, 34, P.white, 9, 'center');
    } },
  vote: { title: '표결', dur: 3200, cap0: () => '표결 중…', cap1: (o) => (o.pct ? '찬성 ' + o.yes + '% · 반대 ' + o.no + '%' : '찬성 ' + o.yes + ' · 반대 ' + o.no) + (o.pass ? ' → 통과' : ' → 부결'),
    draw(t, o, fr) {
      R(0, 0, W, H, '#2a3a4a'); R(0, 60, W, 40, '#4a3a2a'); R(10, 54, 140, 8, P.brown);
      T(o.t || '표결', 80, 3, P.white, 9, 'center');
      if (o.votes) {
        const shown = Math.floor(seg(t, 0.05, 0.8) * o.votes.length + 0.001);
        let y = 0, n = 0;
        o.votes.forEach((v, i) => {
          const x = 14 + i * 19; person(x, 54, v.who === '내 쪽 이사' ? P.blue : v.who === '사외이사' ? P.gray : P.purple, 0);
          if (i < shown) { R(x - 1, 20, 9, 9, v.y ? P.green : P.red); T(v.y ? 'O' : 'X', x + 3, 20, P.white, 8, 'center'); if (v.y) y++; else n++; }
        });
        R(30, 90 - y * 3, 30, y * 3, P.green); R(100, 90 - n * 3, 30, n * 3, P.red);
        T('찬 ' + y, 45, 66, P.white, 9, 'center'); T('반 ' + n, 115, 66, P.white, 9, 'center');
      } else {
        const k = seg(t, 0.05, 0.85); const y = o.yes * k, n = o.no * k;
        R(30, 90 - y * 0.6, 34, y * 0.6, P.green); R(96, 90 - n * 0.6, 34, n * 0.6, P.red);
        T(y.toFixed(1) + '%', 47, 20, P.green, 9, 'center'); T(n.toFixed(1) + '%', 113, 20, P.red, 9, 'center');
        R(14, 59, 132, 1, P.yellow); T('50%', 4, 54, P.yellow, 7);
      }
      if (t > 0.86) seal(80, 40, o.pass ? '통과' : '부결', o.pass ? P.green : P.red, seg(t, 0.86, 0.94));
    } },
  lab: { title: '연구소', cap0: () => '실험 중…', cap1: (o) => (o.ok ? '실험 성공' : '일부 실패'),
    draw(t, o, fr) {
      R(0, 0, W, H, '#1c2c34'); R(0, 80, W, 20, '#2c3c44');
      const cols = 8, rows = 3, total = cols * rows, on = Math.floor(seg(t, 0.05, 0.85) * total);
      for (let i = 0; i < total; i++) {
        const x = 16 + (i % cols) * 16, y = 14 + Math.floor(i / cols) * 18;
        let c = '#34505c';
        if (i < on) c = o.ok || (i * 7) % 5 ? P.green : P.red;
        if (i === on) c = (fr >> 2) % 2 ? P.yellow : '#34505c';
        R(x, y, 12, 12, c); R(x + 1, y + 1, 10, 2, 'rgba(255,255,255,0.25)');
      }
      person(20 + Math.sin(t * 6) * 6, 96, P.white, fr >> 3); person(120, 96, P.white, 0);
    } },
  demand: { title: '수요예측', cap0: () => '기관 주문 받는 중…', cap1: (o) => '경쟁률 ' + Number(o.n).toLocaleString('ko-KR') + ' : 1',
    draw(t, o, fr) {
      R(0, 0, W, H, '#101830'); for (let i = 0; i < 5; i++) R(14, 20 + i * 15, 132, 1, '#26304a');
      const k = seg(t, 0.05, 0.85), lim = Math.min(1, o.n / 1200);
      for (let i = 0; i < 12; i++) { const h = Math.max(1, (0.25 + 0.75 * ((i * 37) % 11) / 10) * 70 * lim * clamp01(k * 1.4 - i * 0.04)); R(16 + i * 11, 88 - h, 8, h, i % 3 ? P.teal : P.green); }
      T(Math.round(o.n * k).toLocaleString('ko-KR') + ' : 1', 80, 4, P.yellow, 11, 'center');
    } },
  bell: { title: '상장일', dur: 3600, cap0: () => '개장 종…', cap1: (o) => '시초가 ' + Number(o.open).toLocaleString('ko-KR') + '원 (공모가 ' + Number(o.px0).toLocaleString('ko-KR') + '원)',
    draw(t, o, fr) {
      R(0, 0, W, H, '#101820');
      const sw = Math.sin(t * 30) * (t < 0.3 ? 4 : 0); ctx.save(); ctx.translate(30, 18); ctx.rotate(sw * 0.08);
      R(-8, -6, 16, 14, P.coin); R(-10, 8, 20, 3, P.coin); R(-1, 11, 2, 3, P.brown); ctx.restore();
      if (t < 0.35) for (let i = 0; i < 3; i++) R(44 + i * 5, 12 + (i % 2) * 6, 3, 1, P.yellow);
      const y0 = 70, up = o.open >= o.px0, span = Math.max(0.1, Math.abs(o.open / o.px0 - 1));
      R(14, y0, 140, 1, P.gray); T('공모가', 16, y0 + 2, P.gray, 7);
      const k = seg(t, 0.3, 0.9); let px = 14, py = y0;
      ctx.strokeStyle = up ? P.red : P.blue; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py);
      const N = Math.max(1, Math.floor(k * 24));
      for (let i = 1; i <= N; i++) { const x = 14 + i * 5.6, wig = Math.sin(i * 1.9) * 4; const y = y0 - (up ? 1 : -1) * (i / 24) * Math.min(48, 30 + span * 60) + wig * (1 - i / 24); ctx.lineTo(x, y); px = x; py = y; }
      ctx.stroke();
      if (k > 0.98) T((up ? '+' : '') + Math.round((o.open / o.px0 - 1) * 100) + '%', Math.min(140, px), Math.max(2, py - 12), up ? P.red : P.blue, 10, 'center');
      T('상장', 120, 4, P.white, 10, 'center');
    } },
};

// ---------- 재생 ----------
function off() { try { return localStorage.getItem('ceo-anim-off') === '1'; } catch (e) { return false; } }
function finish() {
  if (!cur) return;
  cancelAnimationFrame(raf); const el = document.getElementById('anim'); if (el) el.remove();
  const done = cur.done; cur = null; if (done) done();
}
function play(o, done) {
  const sc = o && SC[o.a];
  if (!sc || off()) { if (done) done(); return; }
  if (cur) finish();
  const el = document.createElement('div'); el.id = 'anim'; el.className = 'on';
  el.innerHTML = '<div class="win"><div class="tb"><span></span><b>×</b></div><canvas width="' + W + '" height="' + H + '"></canvas><div class="cap"></div><div class="pb"><i></i></div><div class="hint">누르면 넘어갑니다</div></div>';
  el.querySelector('.tb span').textContent = sc.title;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => { e.stopPropagation(); finish(); });
  ctx = el.querySelector('canvas').getContext('2d'); ctx.imageSmoothingEnabled = false;
  const cap = el.querySelector('.cap'), bar = el.querySelector('.pb i');
  const dur = sc.dur || 2700, t0 = performance.now(); let fr = 0;
  const me = cur = { done };
  const step = (now) => {
    if (cur !== me) return; // 이미 건너뛴 장면
    const t = Math.min(1, (now - t0) / dur);
    ctx.clearRect(0, 0, W, H); sc.draw(t, o, fr++);
    cap.textContent = t < 0.85 ? sc.cap0(o) : sc.cap1(o);
    bar.style.width = Math.round(t * 100) + '%';
    if (t >= 1) { setTimeout(() => { if (cur === me) finish(); }, 650); return; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
C.anim = { play, finish, off, types: Object.keys(SC), playing: () => !!cur };
})();
