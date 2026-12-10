const CEO = require('./load.js');
const E = CEO.engine, D = CEO.director, A = D.api;

// 한 판을 끝까지(또는 maxQ 분기까지) 자동으로 돈다. policy: 'random' | 'greedy'
function play(seed, policy, maxQ, hook, onScene) {
  let S = E.newGame(seed); D.start(S);
  const stats = { scenes: 0, events: {}, places: {}, choicesTaken: 0, quarters: 0 };
  let guard = 0;
  while (guard++ < 200000) {
    if (S.over) {
      if (S.over.kind === 'ipo') { stats.listed = 1; stats.ipoWeek = S.week; D.continueListed(S); continue; } // 상장 뒤에도 계속 해 본다
      break;
    }
    if (S.hist.q.length >= maxQ) break;
    const k = S.flow.k;
    if (k === 'hq') {
      let id;
      if (CEO.corp.tileOn(S)) id = 'ipo'; // 상장 추진이 열리면 간다
      else if (S.st.energy < 25) id = 'rest';
      else if (policy === 'focus') { const ps = FOCUS; id = ps[Math.floor(rng(S) * ps.length)]; } // 사람처럼 몇 곳만 자주 감
      else { const ps = CEO.data.places; id = ps[Math.floor(rng(S) * ps.length)].id; }
      // 주의: 시험 쪽 선택은 게임 난수와 따로 쓴다
      D.chooseTile(S, id); stats.places[id] = (stats.places[id] || 0) + 1;
    } else if (k === 'scene') {
      const step = S.flow.step;
      const view = A.render(S, step);
      if (onScene) onScene(S, view);
      let opts = view.choices.filter((c) => c.enabled);
      // 회사를 파는 선택은 사람처럼 드물게만 고른다(무작위 봇이 1/3 확률로 팔아 버리면 측정이 매각으로 덮인다)
      const def = A.sceneDef(step, S), sells = (c) => JSON.stringify(def.choices[c.i]).includes('"sell"');
      if (opts.some(sells) && rng(S) > 0.1) opts = opts.filter((c) => !sells(c));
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
  stats.boardVotes = S.counters.board.votes; stats.boardFail = S.counters.board.fails; stats.boardLog = S.counters.board.log || [];
  return { S, stats };
}
const FOCUS = ['factory', 'bank', 'investor', 'lab'];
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
