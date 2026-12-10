const CEO = require('./load.js'); const B = require('./bots.js');
const pol = process.argv[2] || 'greedy', N = +process.argv[3] || 10; const fails = [], passes = [];
for (let i = 1; i <= N; i++) { B.setTestSeed(i * 31337); const r = B.play(5000 + i, pol, 40); for (const x of r.stats.boardLog || []) (x.pass ? passes : fails).push(x); }
const avg = (a, k) => (a.length ? (a.reduce((s, x) => s + (typeof x[k] === 'boolean' ? +x[k] : x[k] || 0), 0) / a.length).toFixed(2) : '-');
for (const [nm, a] of [['부결', fails], ['통과', passes]]) console.log(nm, a.length, '성장', avg(a, 'g'), '흑자', avg(a, 'ni'), '가치변화', avg(a, 'dv'), '버틸달', avg(a, 'rw'), '나쁜일', avg(a, 'bad'), '사기', avg(a, 'mo'));
console.log('부결 예', JSON.stringify(fails.slice(0, 6)));
