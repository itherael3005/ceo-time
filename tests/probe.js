const E=require('../js/engine.js');
const S=E.newGame(7);
console.log('start', JSON.stringify(S.bal), E.valuation(S));
console.log('q0', S.qh[7]);
let last;
for(let i=0;i<48;i++){ last=E.advanceWeek(S); if(last.quarter) console.log(last.quarter.label,'rev',last.quarter.pl.rev,'ebit',last.quarter.pl.ebit,'ni',last.quarter.pl.ni,'cash',S.bal.cash,'val',last.quarter.val.value,'util',last.util.toFixed(2),last.quarter.grade);}
