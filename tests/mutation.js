// 검사가 진짜로 잡아내는지: 일부러 장부를 틀리게 만들어 본다
const CEO = require('./load.js'); const E = CEO.engine;
let bad = 0;
function expectFail(name, f) { try { f(); console.log('못 잡음:', name); bad++; } catch (e) { console.log('잡음:', name, '->', String(e.message).slice(0, 60)); } }
expectFail('차대가 안 맞는 분개', () => { const S = E.newGame(1); E.post(S, [['cash', 5], ['ar', -4]], 'cust'); });
expectFail('현금이 몰래 늘어남', () => { const S = E.newGame(1); E.advanceWeek(S); S.bal.cash += 1; const e = E.audit(S, S.per.m, '월'); if (e.length) throw new Error(e[0]); });
expectFail('재고 계정만 바뀜', () => { const S = E.newGame(1); E.advanceWeek(S); S.bal.inv += 3; const e = E.bsErrors(S); if (e.length) throw new Error(e[0]); });
process.exit(bad ? 1 : 0);
