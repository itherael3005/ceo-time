// 말 판 검사: 장면 id 가 실제로 있고, 모든 말 판이 오류·빈칸 없이 그려지며, 원래 글에 없는 'N억'을 쓰지 않는지.
const CEO = require('./load.js');
const E = CEO.engine, A = CEO.director.api, d = CEO.data;
const all = {};
for (const p of d.places) { for (const s of p.scenes) all[s.id] = s; }
for (const s of d.decisions.concat(d.corp)) all[s.id] = s;
for (const e of d.events) all[e.id] = e.scene;
let bad = 0, n = 0;
const money = (lines) => new Set(JSON.stringify(lines).match(/(?<![\d}.])\d+(\.\d+)?억/g) || []);
for (const [id, list] of Object.entries(d.variants)) {
  const def = all[id];
  if (!def) { console.log('실패: 없는 장면', id); bad++; continue; }
  const base = money(def.lines);
  for (const v of list) {
    n++;
    const lines = Array.isArray(v) ? v : v.lines;
    for (const m of money(lines)) if (!base.has(m)) { console.log('실패: 원래 글에 없는 금액', id, m); bad++; }
    for (const l of lines) for (const x of String(typeof l === 'string' ? l : l.t).match(/\{[^{}]+\}/g) || []) if (!JSON.stringify(def.lines).includes(JSON.stringify(x).slice(1, -1)) && !/^\{(n\()?(b\.|val|stake|listN|cash|debt|ar|inv|p\.|runway|room|util|round|stockWk|rate|oldLines|lim|amt|pct|sa|pr|mine|add|more|up|loss|rndCost|adCost|dem|cap)/.test(x)) { console.log('실패: 낯선 식', id, x); bad++; }
  }
}
// 실제 그리기: 무작위 회사 상태에서 장면마다 말 판 수만큼 차례를 돌린다
const S = E.newGame(7); CEO.director.start(S);
let drawn = 0;
for (const id of Object.keys(d.variants)) {
  const pl = d.places.find((p) => p.scenes.some((s) => s.id === id));
  const step = pl ? { kind: 'place', place: pl.id, id } : d.decisions.some((s) => s.id === id) ? { kind: 'decision', id } : d.events.some((e) => e.id === id) ? { kind: 'event', id } : { kind: id === 'ipo_review' ? 'ipo' : 'board', id };
  if (step.kind === 'board' || step.kind === 'ipo') continue; // 표결·상장 값은 그 상황에서만 있어 run-tests·봇 판으로 확인
  const seen = new Set();
  for (let k = 0; k <= d.variants[id].length; k++) {
    S.counters.seenIds[id] = k;
    const v = A.render(S, step); drawn++;
    if (!v.text || /undefined|NaN|\[object|[{}]/.test(v.text)) { console.log('실패: 글 깨짐', id, k, v.text); bad++; }
    seen.add(v.text);
  }
}
console.log(`말 판 ${n}개 · 장면 ${Object.keys(d.variants).length}개 · 그려 본 글 ${drawn}개`);
console.log(bad ? `실패 ${bad}건` : '말 판 시험 통과');
process.exitCode = bad ? 1 : 0;
