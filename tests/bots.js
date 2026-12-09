const CEO = require('./load.js');
const E = CEO.engine, D = CEO.director, A = D.api;

// 한 판을 끝까지(또는 maxQ 분기까지) 자동으로 돈다. policy: 'random' | 'greedy'
function play(seed, policy, maxQ, hook) {
  let S = E.newGame(seed); D.start(S);
  const stats = { scenes: 0, events: {}, places: {}, choicesTaken: 0, quarters: 0 };
  let guard = 0;
  while (guard++ < 200000) {
    if (S.over) break;
    if (S.hist.q.length >= maxQ) break;
    const k = S.flow.k;
    if (k === 'hq') {
      let id;
      if (S.st.energy < 25 && Math.random() < 2) id = 'rest';
      else { const ps = CEO.data.places; id = ps[Math.floor(rng(S) * ps.length)].id; }
      // 주의: 시험 쪽 선택은 게임 난수와 따로 쓴다
      D.chooseTile(S, id); stats.places[id] = (stats.places[id] || 0) + 1;
    } else if (k === 'scene') {
      const step = S.flow.step;
      const view = A.render(S, step);
      const opts = view.choices.filter((c) => c.enabled);
      let pick;
      if (policy === 'greedy') pick = greedyPick(S, opts);
      else pick = opts[Math.floor(rng(S) * opts.length)];
      stats.scenes++; if (step.kind === 'event') stats.events[step.id] = (stats.events[step.id] || 0) + 1;
      D.choose(S, pick.i);
    } else if (k === 'result' || k === 'report' || k === 'month' || k === 'quarter') {
      if (k === 'quarter' && hook) hook(S, S.flow.rpt);
      D.next(S);
    } else if (k === 'run') D.pop(S);
    else if (k === 'start') D.start(S);
    else if (k === 'over') break;
    else throw new Error('모르는 흐름 ' + k);
  }
  if (guard >= 200000) throw new Error('무한 루프');
  return { S, stats };
}
// 시험용 난수(게임 난수와 분리)
let tr = 12345; function rng(S) { tr = (tr * 1664525 + 1013904223) >>> 0; return tr / 4294967296; }
function setTestSeed(x) { tr = x >>> 0; }

function greedyPick(S, opts) {
  // 각 선택지를 복제본에서 한 번씩 적용해 보고 '내 지분 가치 + 현금 안전'이 가장 큰 것을 고른다(평균 한 번 표본)
  let best = null, bs = -1e18;
  for (const o of opts) {
    const T = JSON.parse(JSON.stringify(S));
    try { D.choose(T, o.i); } catch (e) { continue; }
    const v = E.valuation(T);
    let sc = v.value * E.stake(T) + Math.min(T.bal.cash, 6000) * 0.3 - (T.bal.cash < 3000 ? 3000 : 0);
    sc += rng(S) * 50;
    if (sc > bs) { bs = sc; best = o; }
  }
  return best || opts[0];
}
module.exports = { play, setTestSeed, rng };
