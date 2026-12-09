const CEO = require('./load.js'); const B = require('./bots.js');
B.setTestSeed(1);
const t0=Date.now();
const r = B.play(5, 'random', 12);
console.log('over', r.S.over, 'week', r.S.week, 'quarters', r.S.hist.q.length, 'ms', Date.now()-t0);
console.log(r.S.hist.q.map(q=>q.label+' '+Math.round(q.val/100)+'억 '+q.grade).join('\n'));
