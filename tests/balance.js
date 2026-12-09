const CEO = require('./load.js'); const B = require('./bots.js'); const E = CEO.engine;
const policy = process.argv[2] || 'random', N = +process.argv[3] || 30, MAXQ = +process.argv[4] || 40;
const ends = { bankrupt: 0, fired: 0, alive: 0 }, lifeQ = [], vals = {}, peaks = [], fin = [];
let resc = 0; const evc = {}; let evTot = 0, weeks = 0;
for (let i = 1; i <= N; i++) {
  B.setTestSeed(i * 31337);
  const r = B.play(5000 + i, policy, MAXQ);
  const S = r.S; const k = S.over ? S.over.kind : 'alive'; ends[k]++;
  lifeQ.push(S.hist.q.length); peaks.push(S.peak || 0);
  fin.push(S.hist.q.length ? S.hist.q[S.hist.q.length - 1].val : 0);
  for (const q of S.hist.q.slice(0)) { const n = S.hist.q.indexOf(q) + 1; if (n % 4 === 0) { (vals[n] = vals[n] || []).push(q.val / 100); } }
  for (const [id, c] of Object.entries(r.stats.events)) { evc[id] = (evc[id] || 0) + c; evTot += c; }
  weeks += S.week; if (S.p.rescued > 0) resc++;
}
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
console.log(policy, 'N', N, 'maxQ', MAXQ, JSON.stringify(ends));
console.log('버틴 분기 평균', (lifeQ.reduce((a, b) => a + b, 0) / N).toFixed(1), '중앙', q(lifeQ, .5), '25%', q(lifeQ, .25), '75%', q(lifeQ, .75));
console.log('최고 회사가치(억) 중앙', Math.round(q(peaks, .5) / 100), '75%', Math.round(q(peaks, .75) / 100), '최대', Math.round(Math.max(...peaks) / 100), '1조 넘은 판', peaks.filter((x) => x >= 1000000).length);
for (const n of Object.keys(vals)) console.log(n + '분기째 (살아있는 판 ' + vals[n].length + '개) 회사가치 억 25/50/75%:', Math.round(q(vals[n], .25)), Math.round(q(vals[n], .5)), Math.round(q(vals[n], .75)));
console.log('긴급 조달(대출·구제투자)이 한 번이라도 있었던 판', resc, '/', N);
console.log('급한 보고 주당 횟수(판 평균 주당)', (evTot / weeks * 48).toFixed(1), '회/년', JSON.stringify(evc));
