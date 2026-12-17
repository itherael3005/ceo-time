// 그림 중심 화면(12-17): 화면 위쪽 절반을 장면 그림으로 채운다. 모두 코드로 그린 SVG·CSS(밖에서 받아 오는 그림·글꼴 없음).
// 장소 그림(방) + 상대 인물(이모지) + 뒷모습의 나 + 말풍선. 숫자·글은 ui.js가 넘겨 준 것을 자리만 옮겨 싣는다.
(function () {
'use strict';
const C = window.CEO = window.CEO || {};
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = 412, H = 480, G = 404; // 그림 좌표: 폭 412, 높이 480, 바닥선 404
const svg = (body, cls) => `<svg class="room ${cls || ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${body}</svg>`;
const R = (x, y, w, h, f, extra) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${extra || ''}/>`;

// 창밖 도시(멀리 보이는 빌딩 줄)
function skyline(x, y, w, h, sky, bld, lit) {
  let s = R(x, y, w, h, sky);
  const n = Math.max(3, Math.round(w / 34));
  for (let i = 0; i < n; i++) {
    const bw = w / n * 0.8, bx = x + i * (w / n) + 2, bh = h * (0.35 + ((i * 37) % 11) / 18);
    s += R(bx, y + h - bh, bw, bh, bld);
    for (let j = 0; j < 3; j++) if ((i + j) % 2) s += R(bx + 4 + j * (bw / 3.4), y + h - bh + 8 + j * 6, 3, 4, lit || '#F2D98B', ' opacity=".55"');
  }
  return s + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#0E161D" stroke-width="6"/>` + R(x + w / 2 - 2, y, 4, h, '#0E161D');
}
function floor(col, line) { let s = R(0, G, W, H - G, col); for (let i = 0; i < 6; i++) s += R(0, G + 8 + i * 12, W, 1.5, line, ' opacity=".5"'); return s; }
function plant(x) { return `<rect x="${x}" y="${G - 30}" width="26" height="30" rx="4" fill="#7A5A44"/><ellipse cx="${x + 13}" cy="${G - 44}" rx="20" ry="22" fill="#4E8C6A"/><ellipse cx="${x + 5}" cy="${G - 56}" rx="10" ry="14" fill="#62A57E"/>`; }

// 화이트보드 그래프: 값이 있으면 분기별 막대(마지막 막대 강조), 없으면 오르는 꺾은선
function chart(vals) {
  if (!vals || !vals.length) return '<polyline points="40,206 80,180 112,190 150,150 200,128" fill="none" stroke="#3E6E8E" stroke-width="5"/>';
  const mx = Math.max(...vals.map((v) => Math.abs(v)), 1), n = vals.length, bw = Math.min(28, 160 / n - 4);
  return vals.map((v, i) => { const h = Math.max(3, Math.abs(v) / mx * 100), x = 34 + i * (176 / n); return `<rect class="cb" style="animation-delay:${i * 0.07}s" x="${x}" y="${212 - h}" width="${bw}" height="${h}" rx="2" fill="${i === n - 1 ? '#F7B69E' : '#5E86A3'}"/>`; }).join('') + R(30, 213, 184, 3, '#9EB0BC');
}
// ---------- 방(장소) ----------
const ROOM = {
  office: () => R(0, 0, W, G, '#22384A') + skyline(196, 70, 196, 220, '#5E86A3', '#2F4A60') + R(0, 300, W, 6, '#1A2C3A')
    + `<rect x="18" y="${G - 56}" width="170" height="10" rx="3" fill="#6D5444"/>` + R(30, G - 46, 8, 46, '#56402F') + R(170, G - 46, 8, 46, '#56402F')
    + `<rect x="74" y="${G - 104}" width="66" height="44" rx="4" fill="#0E161D"/><rect x="79" y="${G - 99}" width="56" height="34" fill="#3E6E8E"/>` + R(103, G - 60, 8, 6, '#0E161D')
    + plant(352) + floor('#18252F', '#2B3D4C'),
  meeting: (vals) => R(0, 0, W, G, '#253A4B') + `<rect x="24" y="96" width="196" height="132" rx="6" fill="#E8E4DA"/>` + chart(vals)
    + R(30, 214, 184, 3, '#9EB0BC') + skyline(246, 86, 146, 170, '#5E86A3', '#2F4A60') + floor('#1B2A35', '#2B3D4C')
    + `<rect x="-10" y="${G - 30}" width="432" height="22" rx="8" fill="#4B3A30"/>` + R(0, G - 8, W, 8, '#3A2C24'),
  factory: () => R(0, 0, W, G, '#2A3740') + R(0, 40, W, 66, '#3E5563') + (() => { let s = ''; for (let i = 0; i < 6; i++) s += R(10 + i * 68, 48, 56, 50, '#7FA3B8', ' opacity=".55"'); return s; })()
    + R(0, 130, W, 8, '#4A5A64') + R(40, 138, 8, 120, '#4A5A64') + R(330, 138, 8, 120, '#4A5A64')
    + `<rect x="30" y="${G - 130}" width="110" height="100" rx="6" fill="#4B6475"/><rect x="44" y="${G - 116}" width="40" height="28" fill="#9FD9C5" opacity=".7"/><circle cx="114" cy="${G - 100}" r="10" fill="#F7B69E"/>`
    + `<rect x="250" y="${G - 140}" width="130" height="110" rx="6" fill="#4B6475"/><rect x="264" y="${G - 124}" width="100" height="10" fill="#2B3D4C"/><rect x="264" y="${G - 104}" width="60" height="10" fill="#2B3D4C"/>`
    + R(0, G - 30, W, 14, '#1B242A') + `<g class="belt">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${i * 70 - 20}" y="${G - 52}" width="30" height="22" rx="3" fill="#C9A27A"/>`).join('')}</g>`
    + floor('#20292F', '#3A4A54') + (() => { let s = ''; for (let i = 0; i < 14; i++) s += `<polygon points="${i * 32},${G} ${i * 32 + 16},${G} ${i * 32 + 8},${G + 8} ${i * 32 - 8},${G + 8}" fill="#F2D98B" opacity=".6"/>`; return s; })(),
  street: () => `<defs><linearGradient id="skS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E6E8E"/><stop offset="1" stop-color="#9EC5DC"/></linearGradient></defs>` + R(0, 0, W, G, 'url(#skS)')
    + [['#F7B69E', 0], ['#9FD9C5', 140], ['#F2D98B', 280]].map(([c, x]) => R(x + 6, 150, 128, G - 150, '#2E4558') + `<path d="M${x + 2} 210 h136 l-10 26 h-116z" fill="${c}"/>` + R(x + 20, 250, 100, 80, '#9EC5DC', ' opacity=".8"') + R(x + 50, 330, 40, G - 330, '#1D2A35')).join('')
    + R(0, G, W, H - G, '#2B3A44') + R(0, G + 34, W, 4, '#F2D98B', ' opacity=".5"'),
  city: () => `<defs><linearGradient id="skC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2F42"/><stop offset="1" stop-color="#4E7590"/></linearGradient></defs>` + R(0, 0, W, G, 'url(#skC)')
    + [[10, 60, 90], [110, 20, 80], [200, 90, 70], [280, 40, 120]].map(([x, y, w]) => { let s = R(x, y, w, G - y, '#2F4A60'); for (let r = y + 14; r < G - 20; r += 22) for (let c = x + 8; c < x + w - 10; c += 16) s += R(c, r, 9, 12, (r + c) % 3 ? '#9EC5DC' : '#F2D98B', ' opacity=".45"'); return s; }).join('')
    + floor('#1A2732', '#33495A'),
  bank: () => R(0, 0, W, G, '#2C3B47') + `<polygon points="0,96 206,30 412,96" fill="#3E5260"/>` + R(0, 96, W, 14, '#4A606E')
    + [30, 110, 290, 370].map((x) => R(x - 12, 110, 24, G - 150, '#B9C4CB') + R(x - 16, 110, 32, 8, '#D6DDE1')).join('')
    + `<circle cx="206" cy="200" r="58" fill="#5A6B76"/><circle cx="206" cy="200" r="44" fill="#73868F"/><circle cx="206" cy="200" r="8" fill="#2C3B47"/><g class="vault"><rect x="203" y="160" width="6" height="80" fill="#2C3B47"/><rect x="166" y="197" width="80" height="6" fill="#2C3B47"/></g>`
    + R(0, G - 50, W, 50, '#6D5444') + R(0, G - 54, W, 6, '#8A6C58') + floor('#1E2A33', '#33495A'),
  lab: () => R(0, 0, W, G, '#2C4452') + (() => { let s = ''; for (let y = 20; y < G - 60; y += 40) for (let x = 0; x < W; x += 40) s += `<rect x="${x + 1}" y="${y + 1}" width="38" height="38" fill="#314B5A"/>`; return s; })()
    + `<rect x="240" y="80" width="150" height="100" rx="6" fill="#0E161D"/><polyline class="ekg" points="250,150 280,150 292,110 304,170 316,130 330,150 380,150" fill="none" stroke="#9FD9C5" stroke-width="4"/>`
    + `<rect x="0" y="${G - 60}" width="${W}" height="14" fill="#D6DDE1"/>` + R(0, G - 46, W, 46, '#8FA3AE')
    + [[30, '#9FD9C5'], [70, '#F7B69E'], [110, '#9EC5DC']].map(([x, c]) => `<rect x="${x - 6}" y="${G - 110}" width="12" height="20" fill="#D6DDE1" opacity=".8"/><path d="M${x - 6} ${G - 90} l-14 26 h40 l-14 -26z" fill="${c}" opacity=".85"/><circle class="bub2" cx="${x}" cy="${G - 118}" r="4" fill="${c}"/>`).join('')
    + floor('#1E2E37', '#33495A'),
  studio: () => R(0, 0, W, G, '#1A2129') + `<polygon class="spot" points="160,0 252,0 330,${G} 82,${G}" fill="#F2D98B" opacity=".12"/>`
    + R(20, 60, 372, 220, '#263746') + (() => { let s = ''; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) s += `<circle cx="${50 + i * 40}" cy="${92 + j * 50}" r="9" fill="${(i + j) % 2 ? '#9EC5DC' : '#2E4254'}" opacity=".6"/>`; return s; })()
    + `<rect x="200" y="${G - 140}" width="5" height="140" fill="#888"/><ellipse cx="202" cy="${G - 146}" rx="10" ry="14" fill="#555"/>` + floor('#15191F', '#2B3D4C'),
  hall: () => R(0, 0, W, G, '#3A2A2E') + `<path d="M0 0 h90 q-20 200 0 ${G} h-90z" fill="#8A3E3E"/><path d="M${W} 0 h-90 q20 200 0 ${G} h90z" fill="#8A3E3E"/>`
    + R(90, 0, W - 180, 34, '#7A3434') + `<rect x="160" y="${G - 150}" width="92" height="110" rx="4" fill="#6D5444"/><rect x="150" y="${G - 158}" width="112" height="12" rx="3" fill="#8A6C58"/><circle cx="206" cy="${G - 112}" r="16" fill="#F2D98B" opacity=".7"/>`
    + (() => { let s = ''; for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) s += `<rect x="${i * 48 - 6}" y="${G - 34 + r * 30}" width="40" height="24" rx="6" fill="#5A2A2E"/>`; return s; })() + floor('#2A1E21', '#4A3236'),
  night: () => R(0, 0, W, G, '#101A24') + `<circle cx="330" cy="70" r="30" fill="#E8E4DA"/><circle cx="342" cy="62" r="28" fill="#101A24"/>`
    + skyline(0, 120, W, 230, '#101A24', '#1B2833', '#F2D98B') + `<rect x="70" y="140" width="8" height="${G - 140}" fill="#3A4A54"/><rect x="58" y="134" width="40" height="12" rx="4" fill="#3A4A54"/><polygon class="lamp" points="62,146 94,146 150,${G} 6,${G}" fill="#F2D98B" opacity=".14"/>` + floor('#0B1218', '#1D2A35'),
  park: () => `<defs><linearGradient id="skP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5E9BC4"/><stop offset="1" stop-color="#CFE6F2"/></linearGradient></defs>` + R(0, 0, W, G, 'url(#skP)')
    + `<circle cx="340" cy="70" r="34" fill="#F2D98B"/><g class="cloud"><ellipse cx="90" cy="90" rx="46" ry="16" fill="#fff" opacity=".85"/><ellipse cx="120" cy="80" rx="30" ry="16" fill="#fff" opacity=".85"/></g>`
    + `<path d="M0 300 q100 -60 206 -10 t206 -20 v${G - 270} h-412z" fill="#7FB48F"/>` + `<ellipse cx="300" cy="${G - 40}" rx="70" ry="14" fill="#9FD9C5"/><rect x="318" y="${G - 140}" width="3" height="100" fill="#eee"/><polygon class="flag" points="321,${G - 140} 352,${G - 128} 321,${G - 116}" fill="#F7B69E"/>`
    + `<rect x="40" y="${G - 150}" width="14" height="80" fill="#6D5444"/><circle cx="47" cy="${G - 160}" r="38" fill="#4E8C6A"/>` + R(0, G, W, H - G, '#5E9A70'),
};
// 배경 이모지·장소로 방을 고른다(사건·회의는 배경 이모지로)
const BYPLACE = { hq: 'office', factory: 'factory', customer: 'street', investor: 'city', bank: 'bank', lab: 'lab', hr: 'office', press: 'studio', holder: 'hall', intel: 'night', rest: 'park' };
const BYBG = {};
[['factory', '🏭🔩🔧🛠️⚡🔌🧯🔥🧊♻️🤖⛽🏗️'], ['street', '🛒🏬🚚📦🚢✈️🛃🏷️🎁🌏'], ['city', '🏙️📈📉💱💸💳🚀'], ['bank', '🏦'], ['lab', '🔬💡🌀⭐🩺🏥🌿'],
 ['studio', '📰🗞️📺📣📢🎤🎥🪧🏅'], ['hall', '🏛️⚖️🏫🎓🗳️'], ['night', '🕵️🚨⚔️🔐'], ['park', '⛳☕🍳'], ['meeting', '🗓️📋📑📊🪑🤝💬'], ['office', '🏢💼🖥️✉️📨⏰⏳🕒🔁']]
  .forEach(([room, s]) => { for (const ch of s.match(/\p{Extended_Pictographic}️?/gu) || []) BYBG[ch.replace('️', '')] = room; });
function roomOf(bg, place, kind) {
  if (kind === 'place' && BYPLACE[place]) return BYPLACE[place];
  if (kind === 'decision' || kind === 'forecast' || kind === 'board') return 'meeting';
  return BYBG[String(bg || '').replace('️', '')] || 'office';
}

// 뒷모습의 나(대표): 정장 뒷모습
const ME = `<svg class="me" viewBox="0 0 120 150" aria-hidden="true"><path d="M10 150 q0 -70 50 -74 q50 4 50 74z" fill="#34495E"/><path d="M46 78 l14 18 l14 -18z" fill="#F4F1EA"/>`
  + `<rect x="50" y="62" width="20" height="18" fill="#E0B48C"/><ellipse cx="60" cy="40" rx="27" ry="30" fill="#2B2018"/><path d="M34 40 q26 -36 52 0 q-4 -30 -26 -32 q-22 2 -26 32z" fill="#3B2C22"/></svg>`;

// 장면 그림. o: { room, urgent, label, who, name, html(말풍선 안 글, 이미 esc된 html), prop, me, extra, cls, people }
function stage(o) {
  let h = `<div class="pic stage${o.urgent ? ' urgent' : ''}${o.cls ? ' ' + o.cls : ''}">` + svg((ROOM[o.room] || ROOM.office)(o.roomArg));
  if (o.urgent) h += '<div class="siren"></div>';
  if (o.prop) h += `<div class="prop"><span>${o.prop}</span></div>`;
  if (o.me !== false) h += `<div class="mew">${ME}</div>`;
  if (o.people) h += o.people.map((e, i) => `<div class="side s${i}">${e}</div>`).join('');
  if (o.who) h += `<div class="who wch">${o.who}</div>`;
  if (o.label) h += `<div class="place ptag${o.urgent ? ' urgent' : ''}">${esc(o.label)}</div>`;
  if (o.html) h += `<div class="bub say">${o.name ? `<div class="nm">${esc(o.name)}</div>` : ''}<div class="tx">${o.html}</div></div>`;
  return h + (o.extra || '') + '</div>';
}

// ---------- 본부(매 턴 고르는 화면): 우리 회사 거리 ----------
// d: { phase, name, lines:[cls], util, head, prod:[emoji], cust, exp, lv, tags:{...html} }
function company(d) {
  const sky = { boom: ['#3E7FB0', '#BFE0F0'], normal: ['#2A4A63', '#6E95B0'], bust: ['#262E35', '#55616B'] }[d.phase] || ['#2A4A63', '#6E95B0'];
  let s = `<defs><linearGradient id="skH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>` + R(0, 0, W, G, 'url(#skH)');
  if (d.phase === 'boom') s += '<circle class="sun" cx="352" cy="128" r="26" fill="#F2D98B"/>';
  // 먼 빌딩
  for (let i = 0; i < 9; i++) { const bh = 70 + ((i * 53) % 7) * 16; s += R(i * 48, G - 20 - bh, 40, bh + 20, d.phase === 'bust' ? '#3A444C' : '#3B5B74', ' opacity=".55"'); }
  // 본사 건물(왼쪽)
  s += R(10, 190, 92, G - 190, '#2E4558') + R(6, 184, 100, 8, '#3E5A70');
  for (let y = 204; y < G - 30; y += 24) for (let x = 20; x < 96; x += 20) s += R(x, y, 12, 14, (x * y) % 7 < 3 ? '#F2D98B' : '#5E86A3', ' opacity=".8"');
  s += R(42, G - 30, 28, 30, '#1D2A35');
  // 공장(가운데): 톱날 지붕 + 굴뚝 + 라인 칸
  const fx = 112, fw = 196, fy = 286;
  s += R(fx, fy, fw, G - fy, '#3A4F5E');
  for (let i = 0; i < 4; i++) s += `<polygon points="${fx + i * 49},${fy} ${fx + i * 49 + 49},${fy} ${fx + i * 49 + 49},${fy - 26}" fill="#4B6475"/>`;
  s += R(fx + 150, fy - 70, 14, 70, '#56707F') + R(fx + 172, fy - 56, 12, 56, '#56707F');
  if (d.util > 0) for (let i = 0; i < 3; i++) s += `<circle class="smk k${i}" cx="${fx + 157}" cy="${fy - 76}" r="${9 + i * 2}" fill="#DDE5EA" opacity=".6"/>`;
  const n = Math.max(1, d.lines.length), bw = Math.min(26, (fw - 20) / n - 4);
  d.lines.forEach((c, i) => {
    const x = fx + 10 + i * ((fw - 20) / n) + ((fw - 20) / n - bw) / 2, y = G - 70;
    const col = { fresh: '#9FD9C5', old: '#F7B69E', on: '#9EC5DC' }[c];
    s += c === 'build' ? `<rect class="bld" x="${x}" y="${y}" width="${bw}" height="44" rx="3" fill="none" stroke="#9EC5DC" stroke-width="2.5" stroke-dasharray="5 4"/>` : `<rect x="${x}" y="${y}" width="${bw}" height="44" rx="3" fill="${col}"/>` + R(x + 3, y + 30, bw - 6, 4, '#14202A', ' opacity=".35"');
  });
  // 연구소(오른쪽): 둥근 지붕 + 기술 단계 불빛
  s += R(316, 300, 88, G - 300, '#3E5A66') + `<path d="M330 300 a30 30 0 0 1 60 0z" fill="#9FD9C5" opacity=".8"/>`;
  const lvN = Math.max(5, d.lv);
  for (let i = 0; i < lvN; i++) s += `<circle cx="${328 + (i % 5) * 16}" cy="${326 + Math.floor(i / 5) * 16}" r="5" fill="${i < d.lv ? '#F2D98B' : '#2B3D4C'}"/>`;
  // 길
  s += R(0, G, W, H - G, '#1C2730') + R(0, G, W, 5, '#3A4A54');
  for (let i = 0; i < 9; i++) s += R(i * 50 + 6, G + 42, 26, 3, '#F2D98B', ' opacity=".55"');
  if (d.phase === 'bust') for (let i = 0; i < 26; i++) s += `<line class="rain" x1="${(i * 61) % W}" y1="${(i * 37) % 300}" x2="${(i * 61) % W - 6}" y2="${(i * 37) % 300 + 18}" stroke="#9EB0BC" stroke-width="1.5" opacity=".5"/>`;
  let h = `<div class="pic stage hqpic">` + svg(s, 'hq');
  // 걷는 직원, 달리는 트럭
  const ppl = Math.min(10, Math.ceil(d.head / 30)), faces = ['🧑', '👩', '👨', '🧑‍🦱', '👩‍🦰'];
  for (let i = 0; i < ppl; i++) h += `<div class="walker" style="animation-delay:${-i * 1.9}s;animation-duration:${14 + (i % 3) * 3}s">${faces[i % 5]}</div>`;
  const trucks = Math.min(3, Math.max(1, Math.ceil(d.cust / 15)));
  for (let i = 0; i < trucks; i++) h += `<div class="truck" style="animation-delay:${-i * 3.3}s">🚚</div>`;
  return h + (d.extra || '') + '</div>';
}

// ---------- 첫 화면: 해 질 녘 도시, 시계탑 붙은 우리 회사, 출근하는 나 ----------
function title(name) {
  let s = `<defs><linearGradient id="skT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2F42"/><stop offset=".6" stop-color="#5E6F8E"/><stop offset="1" stop-color="#F7B69E"/></linearGradient></defs>` + R(0, 0, W, G, 'url(#skT)');
  for (let i = 0; i < 18; i++) s += `<circle class="tw t${i % 3}" cx="${(i * 97) % W}" cy="${20 + (i * 53) % 150}" r="1.6" fill="#fff"/>`;
  for (let i = 0; i < 10; i++) { const bh = 90 + ((i * 41) % 6) * 22; s += R(i * 44 - 6, G - bh, 40, bh, '#2A3B4E'); for (let r = G - bh + 12; r < G - 10; r += 20) s += R(i * 44 + 4, r, 6, 8, '#F2D98B', ` opacity="${(i + r) % 3 ? '.25' : '.7'}"`); }
  // 우리 회사: 시계탑 + 공장동
  s += R(120, 150, 110, G - 150, '#34495E') + R(114, 142, 122, 10, '#41586E');
  for (let y = 236; y < G - 40; y += 26) for (let x = 132; x < 222; x += 22) s += R(x, y, 12, 14, '#F2D98B', ' opacity=".8"');
  s += `<circle cx="175" cy="196" r="34" fill="#E8E4DA" stroke="#14202A" stroke-width="5"/>`;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s += `<circle cx="${175 + Math.sin(a) * 26}" cy="${196 - Math.cos(a) * 26}" r="2" fill="#14202A"/>`; }
  s += `<rect class="hand hh" x="172.5" y="176" width="5" height="22" rx="2" fill="#14202A"/><rect class="hand mh" x="173.5" y="168" width="3" height="30" rx="1.5" fill="#F7B69E"/><circle cx="175" cy="196" r="4" fill="#14202A"/>`;
  s += R(232, 270, 170, G - 270, '#3A4F5E');
  for (let i = 0; i < 4; i++) s += `<polygon points="${232 + i * 42.5},270 ${274.5 + i * 42.5},270 ${274.5 + i * 42.5},248" fill="#4B6475"/>`;
  s += R(360, 190, 14, 80, '#56707F') + `<circle class="smk k0" cx="367" cy="184" r="9" fill="#DDE5EA" opacity=".5"/><circle class="smk k1" cx="367" cy="184" r="11" fill="#DDE5EA" opacity=".5"/>`;
  for (let i = 0; i < 6; i++) s += R(244 + i * 26, G - 66, 18, 40, i % 2 ? '#9FD9C5' : '#9EC5DC');
  s += R(0, G, W, H - G, '#1C2730') + R(0, G, W, 5, '#3A4A54');
  return `<div class="pic stage titlepic">` + svg(s, 'title')
    + `<div class="sign ptag">🏭 <b id="signname">${esc(name)}</b></div>`
    + `<div class="ttl"><div class="t1">사장의 시간</div></div>`
    + `<div class="mew walkin">${ME}</div></div>`;
}

C.pic = { stage, company, title, roomOf, esc };
})();
