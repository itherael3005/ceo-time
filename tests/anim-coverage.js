// 과정 장면 붙는 선택 목록: 모든 장면의 모든 선택(성공·실패 갈래)을 복제본에 적용해 과정 장면이 생기는지 센다.
// node tests/anim-coverage.js [상세]
const CEO = require('./load.js'); const E = CEO.engine, D = CEO.director, A = D.api, d = CEO.data;
const all = [];
for (const p of d.places) for (const s of p.scenes) all.push({ kind: 'place', place: p.id, id: s.id, where: p.name });
for (const s of d.decisions) all.push({ kind: 'decision', id: s.id, where: '임원 회의' });
for (const e of d.events) all.push({ kind: 'event', id: e.id, where: e.chain ? '이어지는 사건' : '급한 보고' });
const base = E.newGame(5); D.start(base); base.week = 60; base.bal.cash += 0;
const cnt = {}, none = [], kinds = {};
for (const sc of all) {
  const def = A.sceneDef({ kind: sc.kind, id: sc.id, place: sc.place });
  def.choices.forEach((ch, i) => {
    let got = null;
    for (const roll of [1, 999999]) {
      const T = JSON.parse(JSON.stringify(base)); T.rng = roll; T.flow = { k: 'scene', step: { t: 'scene', kind: sc.kind, id: sc.id, place: sc.place }, q: [] };
      try { const r = D.choose(T, i); if (r && r.anims && r.anims.length) { got = r.anims[0].a; break; } } catch (e) { /* 조건 안 맞음 */ }
    }
    const k = sc.where; cnt[k] = cnt[k] || [0, 0]; cnt[k][1]++; if (got) { cnt[k][0]++; kinds[got] = (kinds[got] || 0) + 1; }
    else if (!/변화 없음|^$/.test(ch.s || '')) none.push(sc.id + ' · ' + ch.t);
  });
}
console.log('곳별 과정 장면이 붙는 선택(붙음/전체)', JSON.stringify(cnt));
console.log('종류별', JSON.stringify(kinds));
console.log('효과가 있는데 장면이 없는 선택', none.length + '개');
if (process.argv[2]) console.log(none.join('\n'));
