// 신규 투자 통계(무작위 봇 40판): 실사 시작·집행·결과
const CEO = require('./load.js'); const B = require('./bots.js');
const N = +process.argv[2] || 40; const c = { review: 0, drop: 0, good: 0, mid: 0, bad: 0, sold: 0, pending: 0, paid: 0, types: {} };
for (let i = 1; i <= N; i++) { B.setTestSeed(i * 31337); const S = B.play(5000 + i, 'random', 40).S;
  for (const x of S.invs || []) { c.review++; c.types[x.type] = (c.types[x.type] || 0) + 1; if (x.stage !== 'done') c.pending++; else c[x.res] = (c[x.res] || 0) + 1; c.paid += x.paid || 0; } }
console.log('판', N, '실사 시작', c.review, '(판당 ' + (c.review / N).toFixed(1) + ')', '접음', c.drop, '성공', c.good, '보통', c.mid, '실패', c.bad, '정리', c.sold, '진행 중', c.pending, '평균 집행액', (c.paid / Math.max(1, c.review - c.drop) / 100).toFixed(0) + '억');
console.log('종류', JSON.stringify(c.types));
