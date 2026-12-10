const CEO = require('./load.js'); const B = require('./bots.js'); const E = CEO.engine;
const N = +process.argv[2] || 40;
for (let i = 1; i <= N; i++) {
  B.setTestSeed(i * 31337); const r = B.play(5000 + i, 'random', 40); const S = r.S;
  if (!S.over || S.over.kind !== 'bankrupt') continue;
  const inv = (S.invs || []).map((x) => x.type + ':' + x.stage + '/' + (x.res || x.out || '') + ':' + Math.round(x.paid / 100) + (x.k < 1 ? 'h' : '')).join(' ');
  console.log(i, 'w', S.week, S.over.text.slice(0, 40), '| 투자', inv || '-', '| ia', Math.round(S.bal.ia / 100), 'debt', Math.round(S.bal.debt / 100), 'cpi', S.idx.cpi.toFixed(2));
}
