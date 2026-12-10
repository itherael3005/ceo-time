// 진단: 상장이 왜 막히는지. 회사 가치가 기준을 넘은 주마다 어떤 요건이 빠졌는지 센다.
// node tests/diag-listing.js [판 수=40] [기준 가치(억)=10000]
const CEO = require('./load.js'); const B = require('./bots.js'); const E = CEO.engine;
const N = +process.argv[2] || 40, BAR = (+process.argv[3] || 10000) * 100;
const miss = {}; let games = 0, reached = 0; const minCash = [], peakQ = [];
for (let i = 1; i <= N; i++) {
  B.setTestSeed(i * 31337);
  let hit = false, low = 1e12;
  B.play(5000 + i, 'random', 40, (S) => {
    low = Math.min(low, S.bal.cash);
    const v = E.valuation(S); if (S.pub || v.value < BAR) return;
    if (!hit) { hit = true; reached++; peakQ.push(S.hist.q.length); }
    for (const it of E.listing(S, v).items) if (!it.ok) miss[it.t] = (miss[it.t] || 0) + 1;
  });
  minCash.push(Math.round(low / 100)); games++;
}
minCash.sort((a, b) => a - b);
console.log('기준 넘은 판', reached, '/', games, '· 처음 넘은 분기', JSON.stringify(peakQ));
console.log('기준을 넘은 분기에 빠진 요건(분기 수)', JSON.stringify(miss));
console.log('판마다 분기말 최저 현금(억) 10/50/90%', minCash[Math.floor(N * 0.1)], minCash[Math.floor(N * 0.5)], minCash[Math.floor(N * 0.9)]);
