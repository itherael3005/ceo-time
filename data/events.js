// 급한 보고(일정에 없던 일) 자료.
// major:true 는 한 달 전 임원 회의에서 확률과 함께 예고하고, 대비 수단(prep)을 고르게 한다. major 아님은 예고 없이 가끔 끼는 작은 일.
// h: 한 달 동안 일어날 확률 식(회사 상태에 따라 바뀜). cond: 이 회사에 맞는 때만 나옴. cool: 한 번 나온 뒤 다시 나오기까지 주. bad: 나쁜 일(연속 방지에 쓰임).
// scene.vars 에서 '대비 안 했을 때(loss0)'와 '실제(loss)'를 계산해 결과에 '대비 효과'를 숫자로 보여 준다.
(function (G) {
const C = G.CEO = G.CEO || {};
const add = (k, v, min, max) => ({ op: 'add', k, v, min, max });
const sp = (amt, to) => ({ op: 'spend', amt, to });
const flag = (k, weeks) => ({ op: 'flag', k, weeks });
const mod = (k, mul, weeks, prod) => ({ op: 'mod', k, mul, weeks, prod });
const later = (id, weeks) => ({ op: 'later', id, weeks });
const set = (k, v) => ({ op: 'set', k, v });

const events = [
  { id: 'ev_comp', name: '경쟁사 신제품', major: true, bad: true, h: '0.15/st.brand', cool: 24,
    fore: '경쟁사가 값싼 신제품을 낼 조짐',
    prep: [{ id: 'p_comp', t: '선제 광고를 집행한다', s: '3억 · 충격이 절반으로', r: '선제 광고를 집행했습니다.', fx: [sp(3, 'sga'), flag('forewarned', 12)] }],
    scene: { id: 'ev_comp', who: ['비서실', '👩‍💻'], bg: '📱',
      vars: { dmg: 'f.forewarned?0.04:0.08', dmg0: '0.08' },
      lines: ['경쟁사가 우리보다 8% 싼 신제품을 냈습니다.', { if: 'f.forewarned', t: '미리 대비해 예상 피해가 4%로 줄었습니다.' }],
      choices: [
        { t: '우리도 값을 내린다', s: '판매 유지 · 이익률 하락', r: '값을 내려 판매를 지켰습니다. 이익률은 낮아집니다.', fx: [{ op: 'mul', k: 'p.priceIdx', v: 0.96, min: 0.8 }, mod('demand', '1-dmg*0.4', 8), add('st.comp', -0.02, 0.6, 1)] },
        { t: '값은 두고 광고를 늘린다', s: '광고비 3억', c: 'cash >= 4', why: '현금이 모자랍니다', r: '광고로 맞섭니다. 판매 하락이 절반으로 줄었습니다.', fx: [sp(3, 'sga'), mod('demand', '1-dmg*0.5', 8), add('st.comp', -0.02, 0.6, 1)] },
        { t: '지켜본다', s: '판매 −{n(dmg*100)}% 예상', r: '지켜보기로 했습니다. 판매가 빠집니다.', bad: true, fx: [mod('demand', '1-dmg', 8), add('st.comp', -0.03, 0.6, 1)] }] } },

  { id: 'ev_mat', name: '원자재 급등', major: true, bad: true, h: 0.12, cool: 20,
    fore: '원자재 값 상승 조짐',
    prep: [
      { id: 'p_stock', t: '안전 재고를 1주치 늘린다', s: '현금이 묶임 · 충격 −30%', cond: 'p.safetyWk < 2', r: '안전 재고를 늘렸습니다.', fx: [add('p.safetyWk', 1, 0, 3)] },
      { id: 'p_contract', t: '원자재 장기계약을 맺는다', s: '0.5억 · 12주 · 충격 −60% · 주 0.06억', cond: '!f.matContract', r: '장기계약을 맺었습니다.', fx: [sp(0.5, 'sga'), flag('matContract', 12)] }],
    scene: { id: 'ev_mat', who: ['구매이사', '🧑‍💼'], bg: '⛽',
      vars: { up0: '0.15', up: '0.15*(f.matContract?0.4:1)*(p.safetyWk>=2?0.7:(p.safetyWk>=1?0.85:1))', saved: '(0.15-up)*100' },
      lines: ['원자재값이 15% 올라 두 달쯤 갑니다.', { if: 'saved>0.5', t: '대비한 덕에 실제 상승은 {n(up*100)}%입니다.' }, { if: 'saved<=0.5', t: '대비가 없어 그대로 맞습니다.' }],
      choices: [
        { t: '판매가에 일부 전가한다', s: '판매가 +4% · 판매 −3% (8주)', r: '가격에 일부 반영했습니다.', fx: [mod('mat', '1+up', 8), { op: 'mul', k: 'p.priceIdx', v: 1.04, max: 1.3 }, mod('demand', 0.97, 8)] },
        { t: '감수한다', s: '원가 상승분을 회사가 부담', r: '원가 상승을 감수합니다.', bad: true, fx: [mod('mat', '1+up', 8)] },
        { t: '대체 공급처를 찾는다', s: '1억', p: 0.5, pl: '성공 확률', y: { r: '대체 공급처를 찾아 상승폭이 절반으로 줄었습니다.', fx: [sp(1, 'sga'), mod('mat', '1+up/2', 8)] }, n: { r: '마땅한 곳이 없었습니다.', bad: true, fx: [sp(1, 'sga'), mod('mat', '1+up', 8)] } }] } },

  { id: 'ev_baddebt', name: '큰 거래처 부도', major: true, bad: true, h: 0.06, cond: 'ar > 30', cool: 36,
    fore: '큰 거래처의 자금 사정 악화',
    prep: [
      { id: 'p_cins', t: '신용보험에 가입한다', s: '0.3억 · 12주 · 손실 70% 보전 · 주 0.02억', cond: '!f.creditIns', r: '신용보험에 가입했습니다.', fx: [sp(0.3, 'sga'), flag('creditIns', 12)] },
      { id: 'p_split', t: '거래처를 나눈다', s: '1억 · 쏠림 −5%p', cond: 'p.conc > 0.08', r: '거래처를 나눴습니다.', fx: [sp(1, 'sga'), add('p.conc', -0.05, 0.06, 0.6)] }],
    scene: { id: 'ev_baddebt', who: ['재무이사', '👩‍💼'], bg: '📉',
      vars: { loss0: 'Math.round(ar*p.conc*10)/10', loss: 'Math.round(loss0*(f.creditIns?0.3:1)*10)/10', saved: 'Math.round((loss0-loss)*10)/10' },
      lines: ['큰 거래처가 부도났습니다. 받을 돈 {n(loss0)}억이 묶였습니다.', { if: 'saved>0', t: '보험으로 70%를 막아 실제 손실은 {n(loss)}억입니다.' }, { if: 'saved<=0', t: '보험이 없어 전액 손실입니다.' }],
      choices: [
        { t: '손실로 처리한다', s: '받을 돈 {n(loss0)}억 상각{saved>0?" · 보험금 "+n(saved)+"억":""}', r: '손실을 장부에 반영했습니다.', bad: true, fx: [{ op: 'wo', amt: 'loss0' }, { op: 'gain', amt: 'saved' }] },
        { t: '법적 대응에 나선다', s: '1억 · 일부 회수 가능', p: 0.45, pl: '회수 확률', y: { r: '파산 절차에서 일부를 건졌습니다.', fx: [sp(1, 'sga'), { op: 'wo', amt: 'loss0*0.6' }, { op: 'gain', amt: 'saved*0.6' }] }, n: { r: '회수하지 못했습니다. 소송 비용만 들었습니다.', bad: true, fx: [sp(1, 'sga'), { op: 'wo', amt: 'loss0' }, { op: 'gain', amt: 'saved' }] } }] } },

  { id: 'ev_recall', name: '제품 리콜', major: true, bad: true, h: '0.05*(f.certified?0.5:1)*(st.morale<50?1.5:1)*(p.prodStance>1?1.3:1)', cool: 40,
    fore: '제품 결함 신고가 늘고 있음',
    prep: [
      { id: 'p_cert', t: '안전 인증을 강화한다', s: '1.5억 · 위험 절반 · 주 0.01억', cond: '!f.certified', r: '인증 절차를 강화했습니다.', fx: [sp(1.5, 'sga'), flag('certified', 48)] },
      { id: 'p_ins', t: '제조물 책임보험에 든다', s: '12주 · 비용 −60% · 주 0.04억', cond: '!f.ins', r: '제조물 책임보험에 가입했습니다.', fx: [flag('ins', 12)] }],
    scene: { id: 'ev_recall', who: ['품질팀장', '🧑‍🔬'], bg: '🚨',
      vars: { cost0: 'Math.round(rev1*0.35*10)/10', cost: 'Math.round(cost0*(f.ins?0.4:1)*(f.drill?0.8:1)*10)/10', saved: 'Math.round((cost0-cost)*10)/10' },
      lines: ['결함 신고로 리콜 비용이 {n(cost0)}억 예상됩니다.', { if: 'saved>0', t: '대비 덕에 {n(cost)}억으로 줄었습니다.' }, { if: 'saved<=0', t: '대비가 없어 전액 부담입니다.' }],
      choices: [
        { t: '전량 리콜한다', s: '비용 {n(cost)}억 · 재고 2억 폐기 · 브랜드는 조금만 다침', r: '전량 리콜을 발표했습니다. 브랜드 타격은 작게 막았습니다.', bad: true, fx: [sp('cost', 'sga'), { op: 'wd', amt: 2 }, add('st.brand', -0.02, 0.5, 3), flag('recalled', 16)] },
        { t: '원인 조사 후 부분 리콜한다', s: '성공하면 비용 절반 · 실패하면 1.4배와 브랜드 −10%', p: 0.55, pl: '조기 수습 확률', y: { r: '부분 리콜로 수습했습니다.', fx: [sp('cost*0.5', 'sga'), add('st.brand', -0.04, 0.5, 3), flag('recalled', 16)] }, n: { r: '피해가 더 번져 결국 전량 리콜로 번졌습니다.', bad: true, fx: [sp('cost*1.4', 'sga'), add('st.brand', -0.10, 0.5, 3), flag('recalled', 16)] } }] } },

  { id: 'ev_fx', name: '환율 급변', major: true, bad: true, h: 0.14, cond: 'f.export', cool: 20,
    fore: '환율 급변동 우려',
    prep: [{ id: 'p_fx', t: '환율 고정 계약을 맺는다', s: '0.3억 · 12주 · 피해 −80% · 주 0.01억', cond: '!f.fxHedge', r: '환율을 고정했습니다.', fx: [sp(0.3, 'sga'), flag('fxHedge', 12)] }],
    scene: { id: 'ev_fx', who: ['재무이사', '👩‍💼'], bg: '💱',
      vars: { loss0: 'Math.round(rev1*0.12*10)/10', loss: 'Math.round(loss0*(f.fxHedge?0.2:1)*10)/10', saved: 'Math.round((loss0-loss)*10)/10' },
      lines: ['환율이 급변해 수출 대금이 {n(loss0)}억 줄게 생겼습니다.', { if: 'saved>0', t: '환율 고정 덕에 실제 손실은 {n(loss)}억입니다.' }],
      choices: [
        { t: '손실을 감수한다', s: '손실 {n(loss)}억', r: '환차손을 반영했습니다.', bad: true, fx: [sp('loss', 'sga')] },
        { t: '수출 단가를 재협상한다', s: '성공하면 손실 40%만', p: 0.5, pl: '성공 확률', y: { r: '바이어가 단가 조정에 응했습니다.', fx: [sp('loss*0.4', 'sga')] }, n: { r: '바이어가 거절했습니다.', bad: true, fx: [sp('loss*1.2', 'sga'), add('st.custTrust', -0.02, 0.5, 1.5)] } }] } },

  { id: 'ev_talent', name: '핵심 인력 이탈', major: true, bad: true, h: '0.07*(f.retain?0.3:1)*(st.morale<55?2:1)', cond: 'st.morale < 80 || yr >= 2', cool: 30,
    fore: '핵심 인력 이직 소문',
    prep: [{ id: 'p_retain', t: '성과급 제도를 만든다', s: '0.5억 · 48주 · 위험 −70% · 주 0.06억', cond: '!f.retain', r: '성과급 제도를 도입했습니다.', fx: [sp(0.5, 'sga'), flag('retain', 48), add('st.morale', 4, 0, 100)] }],
    scene: { id: 'ev_talent', who: ['인사팀장', '🧑‍💼'], bg: '📨',
      lines: ['개발본부장이 사직서를 냈습니다. 경쟁사로 간답니다.', { if: 'f.retain', t: '성과급 덕에 다른 사람들은 동요가 없습니다.' }],
      choices: [
        { t: '연봉을 올려 붙잡는다', s: '남으면 인건비 +3%', p: 0.6, pl: '잔류 확률', y: { r: '잔류하기로 했습니다.', fx: [add('p.staff', 0.03, 0.8, 3), add('st.morale', 2, 0, 100)] }, n: { r: '끝내 떠났습니다. 기술 이전 우려로 분위기가 무겁습니다.', bad: true, fx: [add('st.tech', -0.05, 0.5, 3), add('st.morale', -4, 0, 100)] } },
        { t: '보내 주고 후임을 뽑는다', s: '1억 · 기술력 −4%', r: '인수인계를 마치고 후임을 뽑았습니다.', bad: true, fx: [sp(1, 'sga'), add('st.tech', -0.04, 0.5, 3)] }] } },

  { id: 'ev_order', name: '대형 주문', major: true, bad: false, h: 0.12, cond: 'st.reach >= 1.0', cool: 20,
    fore: '대형 유통사의 대량 주문 문의',
    prep: [{ id: 'p_night', t: '야간 근무를 준비한다', s: '0.8억 · 10주간 생산 능력 +12%', r: '야간 근무 체계를 마련했습니다.', fx: [sp(0.8, 'cogs'), mod('prodCap', 1.12, 10)] }],
    scene: { id: 'ev_order', who: ['영업이사', '🧑‍💼'], bg: '📦',
      vars: { room: 'Math.round((1-util)*100)', add: 'Math.round(rev1*0.075*6*10)/10' },
      lines: ['대형 유통사가 6주간 30%를 더 사겠답니다(매출 약 {n(add)}억). 설비 여력은 {n(room)}%입니다.'],
      choices: [
        { t: '전량 수락한다 (외상 90일 조건)', s: '6주간 판매 +30% · 받을 돈이 늘어남', r: '전량 수락했습니다. 공장이 바빠집니다.', fx: [mod('demand', 1.30, 6), mod('arSlow', 1.25, 12), later('ch_order_pay', 10)] },
        { t: '단가를 높여 일부만 받는다', s: '6주간 판매 +15% · 판로 +2%', r: '일부만 받기로 했습니다.', fx: [mod('demand', 1.15, 6), add('st.reach', 0.02, 0.5, 4)] },
        { t: '거절한다', s: '변화 없음', r: '무리하지 않기로 했습니다.', fx: [] }] } },

  { id: 'ev_rate', name: '금리 인상', major: true, bad: true, h: 0.07, cond: 'debt > 20', cool: 36,
    fore: '기준금리 인상 가능성',
    prep: [{ id: 'p_fixed', t: '고정금리로 바꾼다', s: '0.6억 · 48주 · 영향 없음', cond: '!f.fixedRate', r: '고정금리로 바꿨습니다.', fx: [sp(0.6, 'sga'), flag('fixedRate', 48)] }],
    scene: { id: 'ev_rate', who: ['은행 지점장', '👨‍💼'], bg: '📈',
      vars: { more: 'Math.round(debt*0.01*10)/10' },
      lines: ['기준금리가 올랐습니다. 우리 금리도 1%p 오르면 연 이자가 {n(more)}억 늡니다.', { if: 'f.fixedRate', t: '고정금리라 영향이 없습니다.' }],
      choices: [
        { t: '그대로 받아들인다', s: '이자 증가', r: '금리 인상을 받아들였습니다.', bad: true, fx: [{ op: 'rate', d: 0.01 }] },
        { t: '일부를 상환해 부담을 줄인다', s: '현금 −20억', c: 'cash >= 40', why: '현금이 모자랍니다', r: '일부를 갚아 이자를 줄였습니다.', fx: [{ op: 'rate', d: 0.01 }, { op: 'repay', amt: 20 }] },
        { t: '가산금리를 협상한다', s: '성공하면 가산금리 −0.5%p', p: 0.5, pl: '성공 확률', y: { r: '가산금리를 깎았습니다.', fx: [{ op: 'rate', d: 0.01 }, add('p.spread', -0.005, 0, 0.1)] }, n: { r: '협상이 안 됐습니다.', bad: true, fx: [{ op: 'rate', d: 0.01 }] } }] } },

  { id: 'ev_cold', name: '투자 시장 냉각', major: true, bad: true, h: 0.05, cond: 'mkt != "bust"', cool: 40,
    fore: '투자 시장 냉각 조짐',
    prep: [{ id: 'p_line', t: '한도 약정을 맺어 둔다', s: '0.4억 · 은행 한도 +12%', cond: '!f.creditLine', r: '한도 약정을 맺었습니다.', fx: [sp(0.4, 'sga'), add('st.bankTrust', 0.12, 0.5, 1.5), flag('creditLine', 48)] }],
    scene: { id: 'ev_cold', who: ['투자사 대표', '🧑‍💼'], bg: '🧊',
      lines: ['대표님, 시장이 얼어붙었습니다. 투자 심사가 대부분 멈췄고 기업 가치 배수도 내려갑니다.'],
      choices: [
        { t: '비용을 줄이며 버틴다', s: '인건비 −3% (12주) · 사기 −3', bad: true, r: '허리띠를 졸라맵니다.', fx: [{ op: 'market', phase: 'bust' }, add('st.invTrust', -0.05, 0.5, 1.5), mod('payroll', 0.97, 12), add('st.morale', -3, 0, 100)] },
        { t: '투자 유치 일정을 미룬다', s: '변화 없음', bad: true, r: '시장이 풀릴 때까지 기다리기로 했습니다.', fx: [{ op: 'market', phase: 'bust' }, add('st.invTrust', -0.05, 0.5, 1.5)] }] } },

  { id: 'ev_union', name: '임금 협상 요구', major: true, bad: true, h: '0.06*(f.retain?0.4:1)', cond: 'yr >= 1', cool: 40,
    fore: '임금 인상 요구 움직임',
    prep: [{ id: 'p_bonus', t: '성과급 제도를 만든다', s: '0.5억 · 48주 · 위험 −60% · 주 0.06억', cond: '!f.retain', r: '성과급 제도를 도입했습니다.', fx: [sp(0.5, 'sga'), flag('retain', 48), add('st.morale', 4, 0, 100)] }],
    scene: { id: 'ev_union', who: ['노조 대표', '🧑‍🏭'], bg: '📣',
      lines: ['임금 5% 인상을 요구합니다. 안 되면 일부 라인을 세우겠답니다.'],
      choices: [
        { t: '요구를 수용한다', s: '인건비 +5% · 사기 +5', r: '합의했습니다. 분위기가 풀렸습니다.', fx: [add('p.staff', 0.05, 0.8, 3), add('st.morale', 5, 0, 100)] },
        { t: '3% 타협안을 낸다', s: '깨지면 2주간 생산 −25% · 인건비 +4%', p: 0.6, pl: '타결 확률', y: { r: '3%로 타결했습니다.', fx: [add('p.staff', 0.03, 0.8, 3), add('st.morale', 1, 0, 100)] }, n: { r: '결렬돼 2주간 라인이 느려졌고, 결국 4% 인상으로 마무리했습니다.', bad: true, fx: [mod('prodCap', 0.75, 2), add('p.staff', 0.04, 0.8, 3), add('st.morale', -3, 0, 100)] } },
        { t: '거부한다', s: '파업(3주간 생산 −40%) · 사기 −8', bad: true, r: '거부하자 파업이 시작됐습니다.', fx: [mod('prodCap', 0.6, 3), add('st.morale', -8, 0, 100), flag('unionAngry', 24), later('ch_union_back', 8)] }] } },

  // ---- 예고 없이 끼는 작은 일
  { id: 'ev_logis', name: '물류 지연', major: false, bad: true, w: 2, cool: 20,
    scene: { id: 'ev_logis', who: ['물류팀장', '🚛'], bg: '🚢',
      vars: { prot: 'p.safetyWk >= 1' },
      lines: ['대표님, 항만 물류가 지연돼 원자재가 3주 늦게 들어옵니다.', { if: 'prot', t: '안전 재고가 있어 생산은 이어집니다.' }, { if: '!prot', t: '안전 재고가 없어 생산이 일부 멈출 수 있습니다.' }],
      choices: [
        { t: '항공 긴급 운송을 쓴다', s: '1.5억', c: 'cash >= 3', why: '현금이 모자랍니다', r: '긴급 운송으로 막았습니다.', fx: [sp(1.5, 'cogs')] },
        { t: '기다린다', s: '안전 재고 없으면 3주간 생산 −20%', r: '기다리기로 했습니다.', fx: [{ op: 'if', if: '!prot', then: [mod('prodCap', 0.8, 3)], else: [] }] }] } },
  { id: 'ev_machine', name: '설비 고장', major: false, bad: true, w: 'f.maint?0.3:2*(1+0.06*oldLines)', cool: 20,
    scene: { id: 'ev_machine', who: ['공장장', '👷'], bg: '🔧',
      lines: ['대표님, 주력 라인이 멈췄습니다.', { if: 'oldLines > 0 && !f.maint', t: '오래된 라인 {oldLines}개가 자꾸 말썽입니다.' }, { if: 'f.maint', t: '정비를 강화해 둔 덕에 가벼운 고장입니다.' }],
      choices: [
        { t: '긴급 수리한다', s: '2억 · 1주 생산 −10%', r: '긴급 수리했습니다.', fx: [sp(2, 'cogs'), mod('prodCap', 0.9, 1)] },
        { t: '부품이 올 때까지 기다린다', s: '비용 없음 · 4주간 생산 −20%', bad: true, r: '라인 하나가 4주간 멈춥니다.', fx: [mod('prodCap', 0.8, 4)] }] } },
  { id: 'ev_gov', name: '정부 지원 사업', major: false, bad: false, w: 2, cond: 'st.tech >= 1.03', cool: 40,
    scene: { id: 'ev_gov', who: ['지원기관 담당자', '🏛️'], bg: '🏛️',
      lines: ['기술개발 지원 사업에 신청하실 수 있습니다. 서류 준비에 0.3억이 들고, 선정되면 지원금 3억입니다.'],
      choices: [
        { t: '신청한다', s: '0.3억', p: 0.55, pl: '선정 확률', y: { r: '선정됐습니다. 지원금이 들어옵니다.', fx: [sp(0.3, 'sga'), { op: 'gain', amt: 3 }, later('ch_gov_check', 12)] }, n: { r: '아쉽게 탈락했습니다.', bad: true, fx: [sp(0.3, 'sga')] } },
        { t: '신청하지 않는다', s: '변화 없음', r: '이번에는 넘어갑니다.', fx: [] }] } },
  { id: 'ev_viral', name: '입소문', major: false, bad: false, w: 2, cool: 30,
    scene: { id: 'ev_viral', who: ['마케팅팀', '📈'], bg: '📱',
      lines: ['대표님, 한 인플루언서가 올린 우리 청소기 영상이 크게 퍼졌습니다.'],
      choices: [
        { t: '재고를 확보하고 광고를 얹는다', s: '1.5억 · 4주간 판매 +12% · 브랜드 +4%', c: 'cash >= 3', why: '현금이 모자랍니다', r: '입소문을 타고 주문이 몰립니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.12, 4), add('st.brand', 0.04, 0.5, 3)] },
        { t: '그냥 둔다', s: '4주간 판매 +6%', r: '자연스러운 입소문으로 둡니다.', fx: [mod('demand', 1.06, 4), add('st.brand', 0.02, 0.5, 3)] }] } },
  { id: 'ev_tax', name: '세무조사', major: false, bad: true, w: 1, cond: 'val > 800 || yr >= 2', cool: 60,
    scene: { id: 'ev_tax', who: ['세무서 조사관', '🧑‍💼'], bg: '📑',
      lines: ['정기 세무조사가 나왔습니다. 장부와 증빙을 확인하겠습니다.'],
      choices: [
        { t: '성실히 대응한다', s: '1.2억', p: 0.8, pl: '문제없이 끝날 확률', y: { r: '큰 지적 없이 끝났습니다.', fx: [sp(1.2, 'sga')] }, n: { r: '일부 항목에서 추징이 나왔습니다.', bad: true, fx: [sp(5, 'sga')] } },
        { t: '외부 세무법인을 쓴다', s: '2억', r: '세무법인이 깔끔하게 정리했습니다.', fx: [sp(2, 'sga')] }] } },
  { id: 'burnout', name: '쓰러짐', special: true, major: false, bad: false,
    scene: { id: 'burnout', who: ['의사', '🩺'], bg: '🏥',
      lines: ['대표님, 과로로 쓰러지셨습니다. 이번 주는 병원에서 쉬셔야 합니다.'],
      choices: [{ t: '알겠습니다', s: '체력 +50 · 사기 −3', r: '일주일을 병원에서 보냈습니다.', fx: [add('st.energy', 50, 0, 100), add('st.morale', -3, 0, 100)] }] } },

  // ---- 2판에 더한 큰 사건(예고됨)
  { id: 'ev_reg', name: '안전 규제 점검', major: true, bad: true, h: 0.06, cond: 'yr >= 1 && !f.reg', cool: 48,
    fore: '정부의 소형 가전 일제 점검 예정',
    prep: [{ id: 'p_reg', t: '설계를 새 기준에 맞춘다', s: '3억 · 점검 통과', r: '설계를 손봤습니다.', fx: [sp(3, 'sga'), flag('reg', 0)] }],
    scene: { id: 'ev_reg', who: ['점검반장', '🧑‍⚖️'], bg: '📋',
      lines: ['일제 점검입니다. 대기 전력 기준을 보겠습니다.', { if: 'f.reg', t: '미리 맞춰 두셨군요. 통과입니다.' }, { if: '!f.reg', t: '기준 미달입니다. 판매 중지 아니면 개선 명령입니다.' }],
      choices: [
        { t: '{f.reg?"확인서를 받는다":"4주 안에 개선한다"}', s: '{f.reg?"변화 없음":"5억 · 4주간 판매 −10%"}', r: '{f.reg?"점검이 끝났습니다.":"라인을 고치는 동안 출하를 줄였습니다."}', fx: [{ op: 'if', if: '!f.reg', then: [sp(5, 'sga'), mod('demand', 0.9, 4), flag('reg', 0)], else: [] }] },
        { t: '이의를 제기한다', s: '1억 · 지면 8주간 판매 −15%', c: '!f.reg', why: '이미 통과했습니다', p: 0.3, pl: '받아들여질 확률', y: { r: '측정 오류가 인정됐습니다.', fx: [sp(1, 'sga')] }, n: { r: '이의가 기각되고 시정 명령으로 8주간 출하가 15% 줄었습니다.', bad: true, fx: [sp(1, 'sga'), mod('demand', 0.85, 8)] } }] } },

  { id: 'ev_strike', name: '파업', major: true, bad: true, h: '0.08*(f.unionAngry?2:1)*(st.morale<55?1.5:1)', cond: 'yr >= 1 && (f.unionAngry || st.morale < 60)', cool: 40,
    fore: '노조의 파업 찬반 투표 예정',
    prep: [{ id: 'p_talk', t: '노사 협의회를 먼저 연다', s: '0.5억 · 사기 +4', r: '협의회를 열었습니다.', fx: [sp(0.5, 'sga'), add('st.morale', 4, 0, 100), { op: 'unflag', k: 'unionAngry' }] }],
    scene: { id: 'ev_strike', who: ['공장장', '👷'], bg: '🪧',
    lines: ['파업이 가결됐습니다. 내일부터 라인이 섭니다. 급한 납품부터 정해야 합니다.'],
    choices: [
    { t: '밤새 협상한다', s: '체력 −20 · 인건비 +3% · 깨지면 2주간 생산 −50%', p: 0.65, pl: '타결 확률', y: { r: '새벽 4시에 합의했습니다.', fx: [add('st.energy', -20, 0, 100), add('p.staff', 0.03, 0.8, 3), { op: 'unflag', k: 'unionAngry' }] }, n: { r: '결렬. 2주간 라인이 거의 섰습니다.', bad: true, fx: [add('st.energy', -20, 0, 100), mod('prodCap', 0.5, 2), add('st.morale', -6, 0, 100)] } },
    { t: '급한 물량을 외주로 돌린다', s: '4주간 생산 −15% · 가공비 +10% · 사기 −4', r: '외주 공장으로 급한 주문을 넘겼습니다.', bad: true, fx: [mod('prodCap', 0.85, 4), mod('proc', 1.1, 4), add('st.morale', -4, 0, 100)] },
    { t: '요구를 모두 들어준다', s: '인건비 +6% · 사기 +6', r: '파업은 하루 만에 끝났습니다.', fx: [add('p.staff', 0.06, 0.8, 3), add('st.morale', 6, 0, 100), { op: 'unflag', k: 'unionAngry' }] }] } },

  { id: 'ev_fire_rumor', name: '발화 루머', major: true, bad: true, h: 0.05, cond: 'nprod >= 2', cool: 48,
    fore: '커뮤니티에 우리 제품 발화 글이 올라옴',
    prep: [{ id: 'p_data', t: '시험 자료를 미리 정리해 둔다', s: '0.5억 · 피해 절반', r: '시험 영상과 자료를 정리했습니다.', fx: [sp(0.5, 'sga'), flag('dataReady', 12)] }],
    scene: { id: 'ev_fire_rumor', who: ['홍보팀장', '📣'], bg: '🔥',
      lines: ['"에어프라이어가 터졌다"는 글이 퍼졌습니다. 사진은 다른 회사 제품입니다.', { if: 'f.dataReady', t: '준비한 시험 영상을 바로 올릴 수 있습니다.' }],
      choices: [
        { t: '시험 영상을 공개한다', s: '{f.dataReady?"브랜드 지킴":"1억 · 브랜드 −3%"}', r: '오해였다는 댓글이 늘었습니다.', fx: [{ op: 'if', if: 'f.dataReady', then: [], else: [sp(1, 'sga'), add('st.brand', -0.03, 0.5, 3)] }] },
        { t: '글쓴이에게 법적 대응한다', s: '0.5억 · 브랜드 −5%', r: '오히려 일이 커졌습니다.', bad: true, fx: [sp(0.5, 'sga'), add('st.brand', -0.05, 0.5, 3)] }] } },

  { id: 'ev_giant', name: '대기업 진출', major: true, bad: true, h: 0.06, cond: 'yr >= 1 && !f.rival', cool: 72,
    fore: '대기업이 소형 가전에 뛰어든다는 소문',
    prep: [{ id: 'p_brand', t: '브랜드 캠페인을 먼저 튼다', s: '3억 · 브랜드 +3%', r: '캠페인을 먼저 틀었습니다.', fx: [sp(3, 'sga'), add('st.brand', 0.03, 0.5, 3)] }],
    scene: { id: 'ev_giant', who: ['영업이사', '🧑‍💼'], bg: '🏢',
      lines: ['대기업이 같은 값의 에어프라이어를 냈습니다. 매장 맨 앞자리를 다 가져갔습니다.'],
      choices: [
        { t: '틈새 제품으로 비켜 간다', s: '판로 −3% · 브랜드 +2%', r: '작은 집용 모델에 집중합니다.', fx: [flag('rival', 48), add('st.reach', -0.03, 0.5, 4), add('st.brand', 0.02, 0.5, 3), add('st.comp', -0.03, 0.6, 1)] },
        { t: '정면으로 맞선다', s: '광고 5억 · 경쟁 압력 커짐', c: 'cash >= 7', why: '현금이 모자랍니다', r: '광고판마다 두 회사 제품이 나란히 걸렸습니다.', fx: [flag('rival', 48), sp(5, 'sga'), add('st.comp', -0.04, 0.6, 1), mod('demand', 1.03, 8)] },
        { t: '지켜본다', s: '경쟁 압력 크게 커짐', r: '매출이 서서히 빠집니다.', bad: true, fx: [flag('rival', 48), add('st.comp', -0.07, 0.6, 1)] }] } },

  { id: 'ev_hack', name: '정보 유출', major: true, bad: true, h: '0.04*(f.secure?0.3:1)', cond: 'yr >= 1', cool: 60,
    fore: '보안 업체가 우리 쇼핑몰 취약점을 경고',
    prep: [{ id: 'p_sec', t: '보안 점검을 받는다', s: '0.8억 · 24주 · 위험 −70%', cond: '!f.secure', r: '취약점을 막았습니다.', fx: [sp(0.8, 'sga'), flag('secure', 24)] }],
    scene: { id: 'ev_hack', who: ['IT 팀장', '💻'], bg: '🖥️',
      lines: ['쇼핑몰 회원 정보 3만 건이 새어 나갔습니다.'],
      choices: [
        { t: '바로 알리고 보상한다', s: '2억 · 브랜드 −2%', r: '사과문과 보상 쿠폰을 보냈습니다.', bad: true, fx: [sp(2, 'sga'), add('st.brand', -0.02, 0.5, 3)] },
        { t: '조사 끝나고 알린다', s: '과징금 위험', p: 0.4, pl: '조용히 끝날 확률', y: { r: '큰 탈 없이 넘어갔습니다.', fx: [sp(0.5, 'sga')] }, n: { r: '늑장 신고로 과징금을 맞았습니다.', bad: true, fx: [sp(6, 'sga'), add('st.brand', -0.05, 0.5, 3)] } }] } },

  { id: 'ev_won', name: '원화 약세', major: true, bad: true, h: 0.07, cool: 36,
    fore: '원화 값이 떨어질 조짐(수입 부품값 상승)',
    prep: [{ id: 'p_fx2', t: '환율을 고정해 둔다', s: '0.3억 · 12주 · 충격 −70% · 주 0.01억', cond: '!f.fxHedge', r: '환율을 고정했습니다.', fx: [sp(0.3, 'sga'), flag('fxHedge', 12)] }],
    scene: { id: 'ev_won', who: ['구매이사', '🧑‍💼'], bg: '💱',
      vars: { up: '0.07*(f.fxHedge?0.3:1)' },
      lines: ['원화 값이 떨어져 수입 부품값이 {n(up*100)}% 올랐습니다.', { if: 'f.export', t: '수출 쪽은 조금 남습니다.' }],
      choices: [
        { t: '감수한다', s: '12주간 원자재값 +{n(up*100)}%{f.export?" · 수출 판매 +3%":""}', r: '원가가 올랐습니다.', bad: true, fx: [mod('mat', '1+up', 12), { op: 'if', if: 'f.export', then: [mod('demand', 1.03, 12)], else: [] }] },
        { t: '국산 부품으로 바꾼다', s: '1억 · 상승분 절반', r: '국산 부품을 쓰기 시작했습니다.', fx: [sp(1, 'cogs'), mod('mat', '1+up/2', 12)] },
        { t: '부품 대금을 원화로 받으라고 한다', s: '성사되면 상승분 3분의 1', p: 0.4, pl: '받아들일 확률', y: { r: '해외 부품사가 원화 결제를 받아들였습니다.', fx: [mod('mat', '1+up/3', 12)] }, n: { r: '거절당했습니다. 그대로 맞습니다.', bad: true, fx: [mod('mat', '1+up', 12)] } }] } },

  { id: 'ev_fund_war', name: '경영권 공격', major: true, bad: true, h: 0.06, cond: 'listed', cool: 60,
    fore: '한 펀드가 우리 주식을 조용히 사 모으는 중',
    prep: [{ id: 'p_white', t: '우호 지분을 확보한다', s: '1억 · 표 대결에 유리', r: '거래처 몇 곳이 주식을 사 주기로 했습니다.', fx: [sp(1, 'sga'), flag('whiteKnight', 24)] }],
    scene: { id: 'ev_fund_war', who: ['펀드 대표', '🦈'], bg: '⚔️',
      lines: ['지분 8%를 모았습니다. 이사 두 명을 우리 사람으로 바꾸죠.', { if: 'f.whiteKnight', t: '우호 지분 덕에 표는 우리 쪽이 많습니다.' }],
      choices: [
        { t: '표 대결로 간다', s: '2억', p: '0.55+(f.whiteKnight?0.3:0)', pl: '이길 확률', y: { r: '주총에서 이겼습니다.', fx: [sp(2, 'sga'), { op: 'px', mul: 1.02 }] }, n: { r: '이사 두 자리를 내줬습니다.', bad: true, fx: [sp(2, 'sga'), add('st.invTrust', -0.05, 0.5, 1.5), { op: 'px', mul: 0.95 }] } },
        { t: '이사 한 자리를 준다', s: '투자자 신뢰 −2%', r: '타협했습니다.', fx: [add('st.invTrust', -0.02, 0.5, 1.5)] }] } },

  // ---- 2판에 더한 작은 일(예고 없음)
  { id: 'ev_outage', name: '정전', major: false, bad: true, w: 1.5, cool: 30,
    scene: { id: 'ev_outage', who: ['공장장', '👷'], bg: '⚡',
      lines: ['변전소 고장으로 공장 전기가 나갔습니다.'],
      choices: [
        { t: '발전기를 빌린다', s: '0.6억', r: '반나절 만에 다시 돌렸습니다.', fx: [sp(0.6, 'cogs')] },
        { t: '복구를 기다린다', s: '1주 생산 −20%', r: '하루 반을 쉬었습니다.', bad: true, fx: [mod('prodCap', 0.8, 1)] }] } },
  { id: 'ev_flood', name: '창고 침수', major: false, bad: true, w: 1, cond: 'inv > 30', cool: 48,
    scene: { id: 'ev_flood', who: ['물류팀장', '🚛'], bg: '🌧️',
      lines: ['장마로 창고 한 동이 잠겼습니다.'],
      choices: [
        { t: '젖은 재고를 버린다', s: '재고 2.5억 폐기', r: '물을 퍼내고 정리했습니다.', bad: true, fx: [{ op: 'wd', amt: 2.5 }] },
        { t: '말려서 할인 판매한다', s: '재고 1억 폐기 · 4주간 판매가 −4%', r: '리퍼 상품으로 팔았습니다.', fx: [{ op: 'wd', amt: 1 }, mod('price', 0.96, 4)] }] } },
  { id: 'ev_badreview', name: '악성 리뷰', major: false, bad: true, w: 2, cool: 24,
    scene: { id: 'ev_badreview', who: ['온라인 MD', '👩‍💻'], bg: '⭐',
      lines: ['별점 1개 리뷰가 하루에 200개 붙었습니다. 경쟁사 쪽 작업 같습니다.'],
      choices: [
        { t: '플랫폼에 신고한다', s: '0.2억', p: 0.6, y: { r: '조작 리뷰가 지워졌습니다.', fx: [sp(0.2, 'sga')] }, n: { r: '지워지지 않았습니다.', bad: true, fx: [sp(0.2, 'sga'), add('st.brand', -0.02, 0.5, 3)] } },
        { t: '구매 고객 리뷰 행사를 연다', s: '0.5억 · 브랜드 +1%', r: '진짜 후기가 위로 올라왔습니다.', fx: [sp(0.5, 'sga'), add('st.brand', 0.01, 0.5, 3)] }] } },
  { id: 'ev_celeb', name: '연예인 노출', major: false, bad: false, w: 1.5, cool: 40,
    scene: { id: 'ev_celeb', who: ['마케팅팀', '📈'], bg: '📺',
      lines: ['예능 프로그램에서 배우가 우리 서큘레이터를 쓰는 장면이 나왔습니다.'],
      choices: [
        { t: '같은 모델 광고를 얹는다', s: '1억 · 4주간 판매 +10%', r: '방송 다음 날 품절이 났습니다.', fx: [sp(1, 'sga'), mod('demand', 1.1, 4), add('st.brand', 0.02, 0.5, 3)] },
        { t: '같은 색 한정판을 급히 낸다', s: '2억 · 6주간 판매 +14% · 특근으로 사기 −2', r: '한정판이 이틀 만에 동났습니다.', fx: [sp(2, 'sga'), mod('demand', 1.14, 6), add('st.morale', -2, 0, 100)] },
        { t: '그냥 둔다', s: '4주간 판매 +4%', r: '조용히 팔렸습니다.', fx: [mod('demand', 1.04, 4)] }] } },
  { id: 'ev_procure', name: '공공 조달', major: false, bad: false, w: 1.5, cond: 'st.brand >= 1', cool: 40,
    scene: { id: 'ev_procure', who: ['조달청 담당', '🏛️'], bg: '🏫',
      lines: ['학교 냉난방 보조 가전 입찰에 들어오시겠습니까? 값은 짜지만 물량이 큽니다.'],
      choices: [
        { t: '입찰한다', s: '0.3억 · 12주간 판매 +6% · 판매가 −3%', p: 0.5, pl: '낙찰 확률', y: { r: '낙찰됐습니다.', fx: [sp(0.3, 'sga'), mod('demand', 1.06, 12), mod('price', 0.97, 12)] }, n: { r: '떨어졌습니다.', fx: [sp(0.3, 'sga')] } },
        { t: '안 한다', s: '변화 없음', r: '마진이 안 남습니다.', fx: [] }] } },
  { id: 'ev_ftc', name: '하도급 점검', major: false, bad: true, w: 1, cond: 'yr >= 1', cool: 60,
    scene: { id: 'ev_ftc', who: ['공정위 조사관', '🧑‍⚖️'], bg: '📑',
      lines: ['협력사 대금 지급 기한을 점검하러 왔습니다.'],
      choices: [
        { t: '자료를 다 낸다', s: '0.5억', p: 'f.supplierHelp?0.95:0.75', pl: '문제없을 확률', y: { r: '문제가 없었습니다.', fx: [sp(0.5, 'sga')] }, n: { r: '지연 지급 몇 건으로 과징금을 냈습니다.', bad: true, fx: [sp(3, 'sga')] } },
        { t: '로펌을 붙인다', s: '2억', r: '조용히 끝났습니다.', fx: [sp(2, 'sga')] }] } },
  { id: 'ev_ratecut', name: '금리 인하', major: false, bad: false, w: 1.5, cond: 'debt > 20 && p.rateAdj > -0.015', cool: 40,
    scene: { id: 'ev_ratecut', who: ['은행 지점장', '👨‍💼'], bg: '📉',
      lines: ['기준금리가 내렸습니다. 대출 금리도 0.5%p 내립니다.', { if: 'f.fixedRate', t: '고정금리라 이번엔 혜택이 없습니다.' }],
      choices: [
        { t: '좋습니다', s: '{f.fixedRate?"변화 없음":"금리 −0.5%p"}', r: '이자 부담이 조금 줄었습니다.', fx: [{ op: 'rate', d: -0.005 }] }] } },
  { id: 'ev_tariff', name: '수출 관세', major: false, bad: true, w: 2, cond: 'f.export', cool: 40,
    scene: { id: 'ev_tariff', who: ['해외 바이어', '🧑‍💼'], bg: '🚢',
      lines: ['저희 쪽 정부가 가전 수입 관세를 올렸습니다. 단가를 좀 맞춰 주셔야겠습니다.'],
      choices: [
        { t: '관세 절반을 부담한다', s: '12주간 판매가 −3%', r: '바이어와 반씩 나눴습니다.', fx: [mod('price', 0.97, 12)] },
        { t: '물량을 줄인다', s: '판로 −4%', r: '수출 물량을 줄였습니다.', bad: true, fx: [add('st.reach', -0.04, 0.5, 4)] }] } },
  { id: 'ev_exportprize', name: '수출 유망 기업 선정', major: false, bad: false, w: 1, cond: 'f.export', cool: 60,
    scene: { id: 'ev_exportprize', who: ['수출지원기관', '🏅'], bg: '🏅',
      lines: ['올해 수출 유망 중소기업으로 뽑혔습니다. 전시회 부스를 무료로 드립니다.'],
      choices: [
        { t: '전시회에 나간다', s: '체력 −8 · 판로 +4%', r: '해외 바이어 명함이 한 뭉치 생겼습니다.', fx: [add('st.energy', -8, 0, 100), add('st.reach', 0.04, 0.5, 4)] },
        { t: '현판만 받는다', s: '투자자 신뢰 +1%', r: '로비에 현판을 걸었습니다.', fx: [add('st.invTrust', 0.01, 0.5, 1.5)] }] } },
  { id: 'ev_shorts', name: '공매도 몰림', major: false, bad: true, w: 2, cond: 'listed', cool: 24,
    scene: { id: 'ev_shorts', who: ['IR 팀장', '👩‍💼'], bg: '📉',
      lines: ['대차잔고가 사흘 새 두 배로 늘었습니다. 공매도가 몰리면 주가가 8%쯤 밀릴 판입니다.'],
      choices: [
        { t: '실적 설명회를 연다', s: '체력 −5 · 하락을 절반으로(주가 −4%)', r: '충격을 절반으로 줄였습니다.', fx: [{ op: 'px', mul: 0.96 }, add('st.energy', -5, 0, 100)] },
        { t: '기다린다', s: '주가 −8%', r: '바닥을 기다립니다.', bad: true, fx: [{ op: 'px', mul: 0.92 }] }] } },
  { id: 'ev_index', name: '지수 편입', major: false, bad: false, w: 1.5, cond: 'listed', cool: 48,
    scene: { id: 'ev_index', who: ['IR 팀장', '👩‍💼'], bg: '📈',
      lines: ['주요 지수에 편입됩니다. 지수를 따라 사는 돈이 들어옵니다.'],
      choices: [
        { t: '좋습니다', s: '주가 +6% · 투자자 신뢰 +2%', r: '편입 첫날 거래량이 열 배였습니다.', fx: [{ op: 'px', mul: 1.06 }, add('st.invTrust', 0.02, 0.5, 1.5)] }] } },
  { id: 'ev_custgrow', name: '거래처 매장 확장', major: false, bad: false, w: 1.5, cond: 'st.custTrust >= 1', cool: 40,
    scene: { id: 'ev_custgrow', who: ['유통사 구매부장', '🧔'], bg: '🏬',
      lines: ['저희가 매장을 40곳 더 엽니다. 대표님 제품 자리도 넉넉히 잡았습니다.'],
      choices: [
        { t: '물량을 맞추겠다고 한다', s: '판로 +4% · 생산 기조 늘림', r: '새 매장마다 우리 제품이 깔렸습니다.', fx: [add('st.reach', 0.04, 0.5, 4), set('p.prodStance', 1.08)] },
        { t: '고맙다고만 한다', s: '판로 +2%', r: '일부 매장에 들어갔습니다.', fx: [add('st.reach', 0.02, 0.5, 4)] }] } },
  { id: 'ev_unionform', name: '노조 결성', major: false, bad: false, w: 1.5, cond: 'yr >= 1 && st.morale < 70 && !f.union', cool: 96,
    scene: { id: 'ev_unionform', who: ['생산직 대표', '🧑‍🏭'], bg: '🪧',
      lines: ['생산직 절반이 노조를 만들었습니다. 첫 상견례를 청합니다.'],
      choices: [
        { t: '직접 만난다', s: '체력 −5 · 사기 +4', r: '첫 만남은 차분했습니다.', fx: [flag('union', 0), add('st.energy', -5, 0, 100), add('st.morale', 4, 0, 100)] },
        { t: '인사팀에 맡긴다', s: '노조 불만이 쌓일 수 있음', r: '인사팀장이 나갔습니다.', fx: [flag('union', 0), flag('unionAngry', 16)] }] } },
  { id: 'ev_health', name: '건강 경고', major: false, bad: true, w: 'energy < 35 ? 3 : 0', cond: 'energy < 35', cool: 20,
    scene: { id: 'ev_health', who: ['비서실장', '👩‍💻'], bg: '🩺',
      lines: ['대표님, 얼굴이 많이 안 좋으십니다. 오늘 일정은 줄이시죠.'],
      choices: [
        { t: '오후는 쉰다', s: '체력 +12', r: '한숨 자고 나니 나아졌습니다.', fx: [add('st.energy', 12, 0, 100)] },
        { t: '괜찮다고 한다', s: '변화 없음', r: '커피를 한 잔 더 마셨습니다.', fx: [] }] } },
  { id: 'ev_typhoon', name: '태풍', major: false, bad: true, w: 1.5, cool: 40,
    scene: { id: 'ev_typhoon', who: ['물류팀장', '🚛'], bg: '🌀',
      lines: ['태풍으로 항구가 닫혔습니다. 출하가 일주일 밀립니다.'],
      choices: [
        { t: '육로로 돌린다', s: '1억', r: '트럭을 두 배로 불렀습니다.', fx: [sp(1, 'cogs')] },
        { t: '기다린다', s: '2주간 판매 −8%', r: '창고에 상자가 쌓였습니다.', bad: true, fx: [mod('demand', 0.92, 2)] }] } },

  // ---- 3판: 대사 검수에서 받은 급한 보고 12건(현장·공급망·인증·수출·유통)
  // 1. 핵심 금형 파손 (돌발)
  { id: 'ev_mold', name: '핵심 금형 파손', major: false, bad: true, w: 1.5, cool: 36,
    scene: { id: 'ev_mold', who: ['공장장', '👷'], bg: '🔩',
      lines: ['에어프라이어 본체 사출 금형에 균열이 갔습니다. 이대로 찍으면 외관 불량이 납니다.'],
      choices: [
        { t: '새 금형을 긴급 제작한다', s: '3.5억 · 2주간 생산 −15%', c: 'cash >= 5', why: '현금이 모자랍니다', r: '금형 업체에 야간 작업을 붙여 2주 만에 새 금형을 올렸습니다.', fx: [sp(3.5, 'cogs'), mod('prodCap', 0.85, 2)] },
        { t: '용접 보수해 쓰면서 버틴다', s: '0.8억 · 재발 시 4주간 생산 −20% · 브랜드 −2%', p: 0.55, pl: '버틸 확률',
          y: { r: '보수한 금형이 무사히 버텨 줬습니다.', fx: [sp(0.8, 'cogs')] },
          n: { r: '사흘 만에 다시 깨져 생산이 크게 밀렸습니다.', bad: true, fx: [sp(0.8, 'cogs'), mod('prodCap', 0.8, 4), add('st.brand', -0.02, 0.5, 3)] } },
        { t: '외주 사출로 물량을 돌린다', s: '1.5억 · 6주간 원자재값 +4%', r: '생산은 맞췄지만 외주 단가 때문에 원가가 올랐습니다.', fx: [sp(1.5, 'cogs'), mod('mat', 1.04, 6)] }] } },

  // 2. 핵심 제어 칩(MCU) 단종 통보 (예고)
  { id: 'ev_chip', name: '제어 칩 단종', major: true, bad: true, h: 0.08, cool: 48,
    fore: '주력 모델 제어 칩 단종 소문',
    prep: [{ id: 'p_chip', t: '남은 칩 물량을 선매입한다', s: '1.5억 · 16주 · 긴급 조달비 절감', cond: '!f.chipStock', r: '협력사를 통해 잔여 칩 물량을 먼저 묶어 뒀습니다.', fx: [sp(1.5, 'cogs'), flag('chipStock', 16)] }],
    scene: { id: 'ev_chip', who: ['구매이사', '🧑‍💼'], bg: '🔌',
      lines: ['반도체 거래처가 주력 모델용 제어 칩 단종을 통보했습니다.', { if: 'f.chipStock', t: '미리 사 둔 물량 덕분에 급한 불은 껐습니다.' }],
      choices: [
        { t: '대체 칩으로 회로를 다시 짠다', s: '3억 · 4주간 생산 −10% · 기술력 +2%', r: '대체 부품으로 기판을 다시 설계했습니다.', fx: [sp(3, 'sga'), mod('prodCap', 0.9, 4), add('st.tech', 0.02, 0.5, 3)] },
        { t: '유통 시장에서 현물 칩을 구한다', s: '{f.chipStock?"1.5억":"4억"} · 생산 유지', r: '웃돈을 주고 칩 물량을 맞춰 라인을 돌렸습니다.', fx: [{ op: 'if', if: 'f.chipStock', then: [sp(1.5, 'cogs')], else: [sp(4, 'cogs')] }] },
        { t: '구형 모델 출하를 줄인다', s: '8주간 판매 −8%', r: '해당 모델 공급을 줄여 버티기로 했습니다.', bad: true, fx: [mod('demand', 0.92, 8)] }] } },

  // 3. 신제품 KC·전자파 인증 지연 (예고)
  { id: 'ev_kc_delay', name: 'KC 인증 지연', major: true, bad: true, h: 0.07, cond: 'yr >= 1', cool: 40,
    fore: '인증 시험기관 접수 적체',
    prep: [{ id: 'p_precert', t: '사전 시험을 먼저 받는다', s: '0.6억 · 16주 · 지연·비용 절반', cond: '!f.preCert', r: '사전 시험으로 전자파 잡음을 미리 잡았습니다.', fx: [sp(0.6, 'sga'), flag('preCert', 16)] }],
    scene: { id: 'ev_kc_delay', who: ['품질인증팀장', '🧑‍🔬'], bg: '📋',
      lines: ['성수기 신형 모델의 KC 안전·전자파 인증이 시험 적체로 밀립니다.', { if: 'f.preCert', t: '사전 시험을 받아 둬 보완 절차가 빠릅니다.' }],
      choices: [
        { t: '급행 시험·보완에 비용을 쓴다', s: '{f.preCert?"1억":"2.5억"} · 판로 +1%', r: '시험 일정을 당겨 제때 매장에 올렸습니다.', fx: [{ op: 'if', if: 'f.preCert', then: [sp(1, 'sga')], else: [sp(2.5, 'sga')] }, add('st.reach', 0.01, 0.5, 4)] },
        { t: '순서를 기다리며 출하를 미룬다', s: '{f.preCert?"2주간 판매 −5%":"4주간 판매 −10%"}', r: '성수기 초반 물량이 늦게 풀렸습니다.', bad: true, fx: [{ op: 'if', if: 'f.preCert', then: [mod('demand', 0.95, 2)], else: [mod('demand', 0.90, 4)] }] }] } },

  // 4. 대형 유통사 PB 납품 압박 (예고)
  { id: 'ev_pb_req', name: 'PB 납품 압박', major: true, bad: false, h: 0.09, cond: 'st.reach >= 1.0', cool: 36,
    fore: '대형 유통사의 PB 상품 제안 소식',
    prep: [{ id: 'p_pbprep', t: '자사 주력 모델 판촉을 강화한다', s: '1.5억 · 16주 · 협상력↑ · 브랜드 +2%', cond: '!f.pbPrep', r: '매장 내 자사 브랜드 지명도를 먼저 끌어올렸습니다.', fx: [sp(1.5, 'sga'), flag('pbPrep', 16), add('st.brand', 0.02, 0.5, 3)] }],
    scene: { id: 'ev_pb_req', who: ['유통사 구매부장', '🧔'], bg: '🏬',
      lines: ['유통사가 자사 상표(PB)로 최저가 납품을 요구합니다. 거절하면 매대가 줄 수 있습니다.'],
      choices: [
        { t: '단가를 낮춰 PB 물량을 받는다', s: '8주간 판매 +12% · 판매가 −5% · 브랜드 −2%', r: '공장은 꽉 돌았지만 남는 마진이 얇아졌습니다.', fx: [mod('demand', 1.12, 8), mod('price', 0.95, 8), add('st.brand', -0.02, 0.5, 3)] },
        { t: '자사 브랜드만 간다고 거절한다', s: '{f.pbPrep?"판로 −1% · 브랜드 +2%":"판로 −5% · 브랜드 +2%"}', r: '매장 진열 칸은 줄었지만 자사 상표 가치는 지켰습니다.', fx: [{ op: 'if', if: 'f.pbPrep', then: [add('st.reach', -0.01, 0.5, 4)], else: [add('st.reach', -0.05, 0.5, 4)] }, add('st.brand', 0.02, 0.5, 3)] },
        { t: '보급형 전용 사양을 역제안한다', s: '1억 · 성사 시 8주간 판매 +6%(실패 시 판로 −4%)', p: 'f.pbPrep?0.75:0.55', pl: '타결 확률',
          y: { r: '주력 모델과 겹치지 않는 보급형 PB로 합의했습니다.', fx: [sp(1, 'sga'), mod('demand', 1.06, 8)] },
          n: { r: '유통사가 단가가 안 맞는다며 매대 일부를 뺐습니다.', bad: true, fx: [sp(1, 'sga'), add('st.reach', -0.04, 0.5, 4)] } }] } },

  // 5. 해외 특허 경고장 (예고)
  { id: 'ev_patent_warn', name: '특허 경고장', major: true, bad: true, h: 0.06, cond: 'f.export || st.tech >= 1.05', cool: 48,
    fore: '특허관리업체의 가전 특허 조사 움직임',
    prep: [{ id: 'p_priorart', t: '선행기술 회피 검토를 맡긴다', s: '0.8억 · 24주 · 대응 확률 +25%p', cond: '!f.priorArt', r: '변리사에게 선행기술 조사 보고서를 받아 뒀습니다.', fx: [sp(0.8, 'sga'), flag('priorArt', 24)] }],
    scene: { id: 'ev_patent_warn', who: ['변리사', '⚖️'], bg: '✉️',
      lines: ['해외 특허관리업체가 모터 제어 특허 침해를 들어 판매금지 경고장을 보냈습니다.', { if: 'f.priorArt', t: '미리 찾아 둔 선행기술 자료가 있습니다.' }],
      choices: [
        { t: '무효 자료를 내고 맞대응한다', s: '2억 · 패소 시 합의금 5억 · 브랜드 −2%', p: 'f.priorArt?0.75:0.5', pl: '방어 확률',
          y: { r: '선행기술이 인정돼 상대가 경고장을 거뒀습니다.', fx: [sp(2, 'sga'), add('st.tech', 0.01, 0.5, 3)] },
          n: { r: '분쟁이 길어져 결국 합의금을 물었습니다.', bad: true, fx: [sp(5, 'sga'), add('st.brand', -0.02, 0.5, 3)] } },
        { t: '단가당 로열티 합의를 본다', s: '1.5억 · 16주간 가공비 +3%', r: '소송은 피했지만 개당 로열티가 붙습니다.', fx: [sp(1.5, 'sga'), mod('proc', 1.03, 16)] },
        { t: '해당 기능을 뺀 모델로 바꾼다', s: '1억 · 브랜드 −2%', r: '편의 기능 하나를 빼서 판매를 이어 갑니다.', bad: true, fx: [sp(1, 'sga'), add('st.brand', -0.02, 0.5, 3)] }] } },

  // 6. 2차 하청 대금 체불 파동 (돌발)
  { id: 'ev_sub_delay', name: '2차 하청 파동', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 40,
    scene: { id: 'ev_sub_delay', who: ['구매이사', '🧑‍💼'], bg: '🚚',
      lines: ['1차 협력사가 대금을 못 줘서 2차 도장 업체가 부품 납품을 멈췄습니다.'],
      choices: [
        { t: '2차 하청에 직불 합의로 먼저 준다', s: '2억 · 거래처 신뢰 +1%', r: '대금을 직접 지급해 오후부터 납품이 재개됐습니다.', fx: [sp(2, 'cogs'), add('st.custTrust', 0.01, 0.5, 1.5)] },
        { t: '1차 협력사에 대금을 앞당겨 준다', s: '1.5억 · 실패 시 2주간 생산 −10%', p: 0.7, pl: '즉시 해결 확률',
          y: { r: '1차 협력사가 곧바로 2차 대금을 풀었습니다.', fx: [sp(1.5, 'cogs'), add('st.custTrust', 0.02, 0.5, 1.5)] },
          n: { r: '자금이 다른 빚으로 빠져나가 납품이 늦어졌습니다.', bad: true, fx: [sp(1.5, 'cogs'), mod('prodCap', 0.9, 2)] } },
        { t: '협력사끼리 풀라고 선을 긋는다', s: '2주간 생산 −15% · 브랜드 −1%', r: '대체 도장처를 찾는 동안 라인이 느려졌습니다.', bad: true, fx: [mod('prodCap', 0.85, 2), add('st.brand', -0.01, 0.5, 3)] }] } },

  // 7. 공장 화재보험 갱신 거절·요율 급등 (예고)
  { id: 'ev_fire_ins', name: '화재보험 갱신', major: true, bad: true, h: 0.06, cond: 'yr >= 1', cool: 48,
    fore: '배터리 공정 화재보험 인수 심사 강화',
    prep: [{ id: 'p_firesafe', t: '배터리 보관소 방화 구획을 보강한다', s: '1.5억 · 48주 · 갱신 추가비 절감', cond: '!f.fireSafe', r: '방화벽과 열감지 설비를 미리 갖췄습니다.', fx: [{ op: 'capex', amt: 1.5 }, flag('fireSafe', 48)] }],
    scene: { id: 'ev_fire_ins', who: ['위험관리팀장', '🧑‍💼'], bg: '🧯',
      lines: ['배터리 비중이 늘어 손해보험사가 공장 화재보험 갱신 요율을 올리겠다고 합니다.', { if: 'f.fireSafe', t: '방화 구획을 보강해 둔 점이 심사에 유리합니다.' }],
      choices: [
        { t: '방재 설비를 보강해 기존 요율을 지킨다', s: '{f.fireSafe?"0.5억":"3억"} · 고정비 유지', r: '안전 기준을 통과해 기존 보험료로 갱신했습니다.', fx: [{ op: 'if', if: 'f.fireSafe', then: [sp(0.5, 'sga')], else: [{ op: 'capex', amt: 3 }] }] },
        { t: '인상된 보험료를 그대로 낸다', s: '24주간 공장 고정비 +4%', r: '공장 유지 보험료 부담이 커졌습니다.', bad: true, fx: [mod('mfg', 1.04, 24)] },
        { t: '보장 한도를 낮춰 가입한다', s: '0.5억 · 투자자 신뢰 −2%', r: '당장 지출은 막았지만 이사회가 불안해합니다.', bad: true, fx: [sp(0.5, 'sga'), add('st.invTrust', -0.02, 0.5, 1.5)] }] } },

  // 8. 성수기 A/S 센터 과부하 (돌발)
  { id: 'ev_as_surge', name: 'A/S 과부하', major: false, bad: true, w: 1.5, cool: 32,
    scene: { id: 'ev_as_surge', who: ['고객센터장', '🎧'], bg: '🛠️',
      lines: ['성수기 수리 물량이 밀려 A/S 대기가 3주를 넘겼습니다. 후기가 나빠집니다.'],
      choices: [
        { t: '수리 대신 새 제품 맞교환으로 돌린다', s: '재고 1.5억 · 브랜드 +2%', r: '빠른 교환 대응에 칭찬 글이 올라왔습니다.', fx: [{ op: 'wd', amt: 1.5 }, add('st.brand', 0.02, 0.5, 3)] },
        { t: '외부 수리 지정점과 긴급 계약한다', s: '1.2억 · 판로 +1%', r: '지역 수리점을 붙여 밀린 건을 닷새 만에 뺐습니다.', fx: [sp(1.2, 'sga'), add('st.reach', 0.01, 0.5, 4)] },
        { t: '접수 순서대로 수리하며 안내한다', s: '4주간 판매 −4% · 브랜드 −2%', r: '대기 불만이 구매 후기로 이어졌습니다.', bad: true, fx: [mod('demand', 0.96, 4), add('st.brand', -0.02, 0.5, 3)] }] } },

  // 9. 배터리 위험물 선적 보류 (돌발)
  { id: 'ev_battery_air', name: '위험물 선적 보류', major: false, bad: true, w: 1.5, cond: 'f.export', cool: 36,
    scene: { id: 'ev_battery_air', who: ['물류팀장', '🚛'], bg: '🔋',
      lines: ['해운사가 무선 청소기 배터리 위험물 재시험 성적서를 요구하며 선적을 보류했습니다.'],
      choices: [
        { t: '급행 시험과 전용 포장으로 보낸다', s: '1.5억 · 선적 정상', r: '위험물 서류를 맞춰 다음 배에 바로 실었습니다.', fx: [sp(1.5, 'cogs')] },
        { t: '일반 일정을 기다려 재선적한다', s: '0.5억 · 4주간 판매 −6%', r: '선적이 늦어져 해외 재고가 잠깐 비었습니다.', bad: true, fx: [sp(0.5, 'cogs'), mod('demand', 0.94, 4)] }] } },

  // 10. 가전 양판점 단독 기획 모델 제안 (돌발 · 기회)
  { id: 'ev_bundle_deal', name: '단독 기획 모델', major: false, bad: false, w: 2, cool: 36,
    scene: { id: 'ev_bundle_deal', who: ['영업이사', '🧑‍💼'], bg: '🎁',
      lines: ['전국 가전 양판점이 색상·구성품을 바꾼 단독 기획 모델을 12주간 팔자고 합니다.'],
      choices: [
        { t: '전용 사양을 만들어 납품한다', s: '1억 · 12주간 판매 +8% · 판로 +3%', r: '전국 매장 입구 매대에 단독 모델이 깔렸습니다.', fx: [sp(1, 'sga'), mod('demand', 1.08, 12), add('st.reach', 0.03, 0.5, 4)] },
        { t: '기존 모델에 사은품만 얹어 보낸다', s: '재고 0.8억 · 8주간 판매 +5%', r: '포장 변경 부담 없이 특판 물량을 소화했습니다.', fx: [{ op: 'wd', amt: 0.8 }, mod('demand', 1.05, 8)] },
        { t: '재고 관리가 부담돼 거절한다', s: '변화 없음', r: '기존 주력 모델 회전율에 집중하기로 했습니다.', fx: [] }] } },

  // 11. 에너지 효율등급 사후 검증 (예고)
  { id: 'ev_energy_grade', name: '효율등급 검증', major: true, bad: true, h: 0.06, cond: 'yr >= 1', cool: 48,
    fore: '시판 가전 에너지 효율 사후 검증 예고',
    prep: [{ id: 'p_selfcheck', t: '전 모델 자체 재측정을 실시한다', s: '0.5억 · 16주 · 재시험 통과율↑ · 손실 축소', cond: '!f.selfCheck', r: '공인 시험소 기준으로 전 제품 소비전력을 점검했습니다.', fx: [sp(0.5, 'sga'), flag('selfCheck', 16)] }],
    scene: { id: 'ev_energy_grade', who: ['품질팀장', '🧑‍🔬'], bg: '⚡',
      lines: ['소비전력이 오차 범위를 2% 넘어 효율등급 정정 통보가 왔습니다.', { if: 'f.selfCheck', t: '재측정 자료로 소명할 수 있습니다.' }],
      choices: [
        { t: '자진 신고하고 등급 표기를 고친다', s: '{f.selfCheck?"0.5억 · 브랜드 −1%":"1.5억 · 브랜드 −3%"}', r: '포장 스티커를 교체하고 안내 공지를 올렸습니다.', fx: [{ op: 'if', if: 'f.selfCheck', then: [sp(0.5, 'sga'), add('st.brand', -0.01, 0.5, 3)], else: [sp(1.5, 'sga'), add('st.brand', -0.03, 0.5, 3)] }] },
        { t: '재시험을 청구해 1등급을 방어한다', s: '1억 · 실패 시 과태료 3억 · 브랜드 −4%', p: 'f.selfCheck?0.75:0.45', pl: '등급 유지 확률',
          y: { r: '재시험에서 오차 범위 이내 판정을 받았습니다.', fx: [sp(1, 'sga')] },
          n: { r: '재시험도 기준을 넘어 과태료와 정정 공고를 맞았습니다.', bad: true, fx: [sp(3, 'sga'), add('st.brand', -0.04, 0.5, 3)] } }] } },

  // 12. 해외 바이어 결제 지연·선적 보류 (돌발)
  { id: 'ev_buyer_bankrupt', name: '바이어 대금 지연', major: false, bad: true, w: 1.5, cond: 'f.export && ar > 40', cool: 40,
    scene: { id: 'ev_buyer_bankrupt', who: ['재무이사', '👩‍💼'], bg: '🚢',
      vars: { holdAmt: 'Math.round(ar*p.conc*0.4*10)/10' },
      lines: ['해외 바이어의 지난달 송금이 보름째 밀린 상태에서 새 컨테이너 선적을 재촉합니다.'],
      choices: [
        { t: '선적을 멈추고 미수금부터 회수한다', s: '4주간 판매 −4% · 거래처 신뢰 −2%', r: '추가 물림은 막았지만 바이어가 발주를 줄였습니다.', fx: [mod('demand', 0.96, 4), add('st.custTrust', -0.02, 0.5, 1.5)] },
        { t: '선금 50% 조건으로 절반만 보낸다', s: '협상 · 실패 시 외상 {n(holdAmt)}억 손실 위험', p: 0.55, pl: '타결 확률',
          y: { r: '바이어가 선금을 보내 물량을 절반만 실었습니다.', fx: [mod('demand', 0.98, 4)] },
          n: { r: '협상이 결렬되고 기존 미수금 일부가 떼였습니다.', bad: true, fx: [{ op: 'wo', amt: 'holdAmt' }, add('st.custTrust', -0.02, 0.5, 1.5)] } },
        { t: '기존 거래를 믿고 예정대로 보낸다', s: '판매 유지 · 35% 확률로 외상 {n(holdAmt)}억 손실', p: 0.65, pl: '정상 결제 확률',
          y: { r: '일주일 뒤 밀린 대금이 모두 입금됐습니다.', fx: [add('st.custTrust', 0.02, 0.5, 1.5)] },
          n: { r: '바이어 사정이 더 나빠져 외상 대금 손실이 났습니다.', bad: true, fx: [{ op: 'wo', amt: 'holdAmt' }] } }] } },

  // ---- 이어지는 사건: 앞선 선택이 몇 주 뒤 돌아온다(later 로만 나옴)
  { id: 'ch_usedline', name: '중고 라인 부품 단종', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_usedline', who: ['공장장', '👷'], bg: '🔧', lines: ['그때 들인 중고 라인, 핵심 부품이 단종됐답니다.'],
      choices: [
        { t: '부품을 몽땅 사 둔다', s: '2억', r: '창고에 부품 상자를 쌓았습니다.', fx: [sp(2, 'cogs')] },
        { t: '고장 나면 그때 본다', s: '35% 확률로 6주간 생산 −15%', p: 0.65, pl: '버틸 확률', y: { r: '아직은 잘 돕니다.' }, n: { r: '결국 멈췄습니다.', bad: true, fx: [mod('prodCap', 0.85, 6)] } }] } },
  { id: 'ch_dev_idea', name: '새 책임자의 첫 제안', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_dev_idea', who: ['영입한 개발 책임자', '👨‍🔬'], bg: '💡', lines: ['석 달 봤습니다. 모터 하나로 두 제품을 돌리는 설계가 됩니다.'],
      choices: [
        { t: '해 본다', s: '3억 · 가공비 −4%', p: 0.7, y: { r: '설계가 통했습니다.', fx: [sp(3, 'sga'), mod('proc', 0.96, 0)] }, n: { r: '시제품이 덜컹거립니다.', bad: true, fx: [sp(3, 'sga')] } },
        { t: '지금은 출시가 먼저다', s: '사기 −1', r: '책임자가 서운해합니다.', fx: [add('st.morale', -1, 0, 100)] }] } },
  { id: 'ch_mall_fee', name: '몰 수수료 인상', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_mall_fee', who: ['온라인몰 MD', '👩‍💻'], bg: '🛒', lines: ['독점이시니 다음 분기부터 수수료를 3%p 올립니다.'],
      choices: [
        { t: '받아들인다', s: '12주간 판매가 −3%', r: '수수료가 올랐습니다.', bad: true, fx: [mod('price', 0.97, 12)] },
        { t: '독점을 풀겠다고 한다', s: '판로 −4% · 쏠림 −5%p', r: '독점을 풀었습니다.', fx: [add('st.reach', -0.04, 0.5, 4), add('p.conc', -0.05, 0.05, 0.6)] }] } },
  { id: 'ch_review_label', name: '협찬 표기 논란', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_review_label', who: ['홍보팀장', '📣'], bg: '🎥', lines: ['그 리뷰 채널이 협찬 표시를 안 했다고 시끄럽습니다. 우리 이름이 같이 나옵니다.'],
      choices: [
        { t: '협찬이었다고 밝힌다', s: '브랜드 −1%', r: '솔직하게 밝혔습니다.', fx: [add('st.brand', -0.01, 0.5, 3)] },
        { t: '채널 탓을 한다', s: '브랜드 −3%', r: '둘 다 욕을 먹었습니다.', bad: true, fx: [add('st.brand', -0.03, 0.5, 3)] }] } },
  { id: 'ch_union_back', name: '노조 재협상 요구', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_union_back', who: ['노조 대표', '🧑‍🏭'], bg: '📣', lines: ['지난번에 거절하셨죠. 이번엔 근무표와 임금을 같이 보자고 합니다.'],
      choices: [
        { t: '이번엔 받아들인다', s: '인건비 +4% · 사기 +6', r: '두 번째 만남에서 합의했습니다.', fx: [add('p.staff', 0.04, 0.8, 3), add('st.morale', 6, 0, 100), { op: 'unflag', k: 'unionAngry' }] },
        { t: '또 거절한다', s: '파업 위험이 커짐', r: '분위기가 험악해졌습니다.', bad: true, fx: [add('st.morale', -6, 0, 100), flag('unionAngry', 24)] }] } },
  { id: 'ch_gov_check', name: '지원 사업 중간 점검', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_gov_check', who: ['지원기관 담당자', '🏛️'], bg: '🏛️', lines: ['지원금 쓰신 내역과 성과를 보러 왔습니다.'],
      choices: [
        { t: '시제품까지 보여 준다', s: '체력 −5 · 후속 지원 가능', p: '0.5+0.2*(st.tech-1)', pl: '후속 선정 확률', y: { r: '후속 지원 2억이 붙었습니다.', fx: [add('st.energy', -5, 0, 100), { op: 'gain', amt: 2 }] }, n: { r: '보통 평가를 받았습니다.', fx: [add('st.energy', -5, 0, 100)] } },
        { t: '서류만 낸다', s: '변화 없음', r: '무난히 넘겼습니다.', fx: [] }] } },
  { id: 'ch_order_pay', name: '대형 주문 그 뒤', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_order_pay', who: ['영업이사', '🧑‍💼'], bg: '📦', vars: { ok: 'st.custTrust >= 1' },
      lines: [{ if: 'ok', t: '그 유통사가 다음 분기에도 같은 물량을 달랍니다.' }, { if: '!ok', t: '그 유통사가 대금을 한 달 더 미루겠답니다.' }],
      choices: [
        { t: '{ok?"받는다":"받아들인다"}', s: '{ok?"8주간 판매 +12%":"외상 회수 느려짐 8주"}', r: '{ok?"재주문을 받았습니다.":"대금이 늦게 들어옵니다."}', fx: [{ op: 'if', if: 'ok', then: [mod('demand', 1.12, 8)], else: [mod('arSlow', 1.3, 8)] }] },
        { t: '{ok?"이번엔 절반만":"당장 달라고 한다"}', s: '{ok?"8주간 판매 +6%":"거래처 신뢰 −3%"}', r: '{ok?"절반만 받았습니다.":"돈은 받았지만 관계가 식었습니다."}', fx: [{ op: 'if', if: 'ok', then: [mod('demand', 1.06, 8)], else: [add('st.custTrust', -0.03, 0.5, 1.5)] }] }] } },
  { id: 'ch_rival_strike', name: '경쟁사의 반격', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_rival_strike', who: ['조사팀장', '🕵️'], bg: '⚔️', lines: ['연구원을 빼 온 걸 경쟁사가 잊지 않았습니다. 우리 제품과 겹치는 모델 값을 모두 내렸습니다.'],
      choices: [
        { t: '맞받아 내린다', s: '판매가 −4%', r: '가격표를 바꿨습니다.', fx: [{ op: 'mul', k: 'p.priceIdx', v: 0.96, min: 0.8 }] },
        { t: '새 기능으로 버틴다', s: '8주간 판매 −5% · 기술력 +2%', r: '연구원이 만든 기능을 앞세웠습니다.', fx: [mod('demand', 0.95, 8), add('st.tech', 0.02, 0.5, 3)] }] } },
  { id: 'ch_bridge_due', name: '브릿지 자금 만기', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_bridge_due', who: ['투자사 심사역', '🧑‍💻'], bg: '⏰', lines: ['브릿지 만기입니다. 갚으시든지, 더 비싼 이자로 연장하시든지.'],
      choices: [
        { t: '20억을 갚는다', s: '현금 −20억', c: 'cash >= 30', why: '현금이 모자랍니다', r: '깨끗이 갚았습니다.', fx: [{ op: 'repay', amt: 20 }] },
        { t: '연장한다', s: '가산금리 +0.6%p', r: '이자가 더 붙었습니다.', bad: true, fx: [add('p.spread', 0.006, 0, 0.1)] },
        { t: '주식으로 바꿔 준다', s: '빚 20억 → 지분 {n(min(15, 2000/(val+20)))}%', r: '빚이 지분이 됐습니다.', fx: [{ op: 'convert', amt: 20, pct: 'min(15, 2000/(val+20))' }] }] } },
  { id: 'ch_ipo_pitch', name: '증권사들의 방문', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_ipo_pitch', who: ['증권사 IPO 본부장', '👨‍💼'], bg: '🤝', lines: ['인터뷰 잘 봤습니다. 상장하실 때 저희가 수수료를 깎아 드리겠습니다.'],
      choices: [
        { t: '기억해 두겠다', s: '상장 때 주관 수수료 −0.5%p', r: '명함을 따로 챙겼습니다.', fx: [flag('ipoPitch', 0)] },
        { t: '아직 멀었다고 한다', s: '변화 없음', r: '정중히 돌려보냈습니다.', fx: [] }] } },
  { id: 'ch_defect_claim', name: '집단 민원', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_defect_claim', who: ['소비자 단체', '📢'], bg: '📢', lines: ['그때 나간 불량품 구매자 300명이 모였습니다. 교환과 보상을 요구합니다.'],
      choices: [
        { t: '전부 새 제품으로 바꿔 준다', s: '재고 1.5억 · 브랜드 +1%', r: '교환 행사를 열었습니다.', fx: [{ op: 'wd', amt: 1.5 }, add('st.brand', 0.01, 0.5, 3)] },
        { t: '수리만 해 준다', s: '0.5억 · 브랜드 −2%', r: '불만이 남았습니다.', bad: true, fx: [sp(0.5, 'sga'), add('st.brand', -0.02, 0.5, 3)] }] } },
  { id: 'ch_export_order', name: '해외 첫 대량 주문', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_export_order', who: ['해외 바이어', '🧑‍💼'], bg: '🚢', lines: ['샘플 반응이 좋습니다. 컨테이너 열 개 분량을 주문하겠습니다.'],
      choices: [
        { t: '선적한다', s: '8주간 판매 +10% · 외상 길어짐', r: '첫 컨테이너가 떠났습니다.', fx: [mod('demand', 1.1, 8), mod('arSlow', 1.15, 8)] },
        { t: '선금 50%를 받으면 하겠다', s: '협상', p: 0.5, y: { r: '선금이 들어왔습니다.', fx: [mod('demand', 1.08, 8)] }, n: { r: '주문이 반으로 줄었습니다.', fx: [mod('demand', 1.04, 8)] } }] } },
  { id: 'ch_investor_push', name: '투자자의 재촉', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_investor_push', who: ['투자사 대표', '🧑‍💼'], bg: '⏳', lines: ['투자한 지 반년입니다. 상장 계획표를 이사회에 올려 주시죠.'],
      choices: [
        { t: '계획표를 만든다', s: '1억 · 투자자 신뢰 +4%', r: '3년 계획표를 올렸습니다.', fx: [sp(1, 'sga'), add('st.invTrust', 0.04, 0.5, 1.5)] },
        { t: '실적부터 보자고 한다', s: '투자자 신뢰 −3%', r: '표정이 굳었습니다.', bad: true, fx: [add('st.invTrust', -0.03, 0.5, 1.5)] }] } },
  { id: 'ch_reg_due', name: '포장재 의무 시행', chain: true, bad: true, cool: 1, cond: '!f.epr',
    scene: { id: 'ch_reg_due', who: ['대관 담당', '🧑‍💼'], bg: '📦', lines: ['포장재 부담금이 오늘부터 붙습니다. 미뤄 둔 그 건입니다.'],
    choices: [
    { t: '급히 포장을 바꾼다', s: '5억 · 4주간 판매 −3%', r: '포장 공정을 바꾸느라 출하가 잠깐 밀렸습니다.', bad: true, fx: [sp(5, 'sga'), mod('demand', 0.97, 4), flag('epr', 0)] },
    { t: '부담금을 내며 천천히 바꾼다', s: '24주간 원자재값 +3%', r: '부담금이 원가에 붙었습니다.', bad: true, fx: [mod('mat', 1.03, 24), flag('epr', 0)] }] } },
  { id: 'ch_injury_press', name: '산재 은폐 보도', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_injury_press', who: ['경제지 기자', '🧑‍💻'], bg: '📰', lines: ['공장에서 다친 분 이야기를 들었습니다. 왜 신고하지 않으셨죠?'],
      choices: [
        { t: '사실을 인정하고 사과한다', s: '1억 · 브랜드 −3% · 사기 +2', r: '안전 대책을 함께 발표했습니다.', bad: true, fx: [sp(1, 'sga'), add('st.brand', -0.03, 0.5, 3), add('st.morale', 2, 0, 100)] },
        { t: '모르는 일이라고 한다', s: '브랜드 −7%', p: 0.3, pl: '묻힐 확률', y: { r: '기사가 작게 나갔습니다.', fx: [add('st.brand', -0.01, 0.5, 3)] }, n: { r: '거짓말까지 드러났습니다.', bad: true, fx: [add('st.brand', -0.07, 0.5, 3), add('st.morale', -6, 0, 100), add('st.invTrust', -0.04, 0.5, 1.5)] } }] } },
  { id: 'ch_supplier_back', name: '협력사의 보답', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_supplier_back', who: ['협력사 사장', '🧑‍🔧'], bg: '🤝', lines: ['그때 덕에 살았습니다. 모터 단가를 4% 내려 드리겠습니다.'],
      choices: [
        { t: '고맙게 받는다', s: '원자재값 −4% (24주)', r: '악수를 길게 했습니다.', fx: [mod('mat', 0.96, 24), flag('supplierHelp', 48)] },
        { t: '대신 납기를 당겨 달라고 한다', s: '안전 재고 효과 +1주', r: '납기가 빨라졌습니다.', fx: [add('p.safetyWk', 1, 0, 3), flag('supplierHelp', 48)] }] } },
  { id: 'ch_cb_convert', name: '전환사채 전환 청구', chain: true, bad: false, cool: 1, cond: 'debt >= 50',
    scene: { id: 'ch_cb_convert', who: ['메자닌 펀드 매니저', '🧑‍💼'], bg: '🔁', vars: { pct: 'min(20, 5000/(val+50))' },
      lines: ['1년 됐습니다. 50억을 주식으로 바꾸겠습니다. 지분 {n(pct)}%입니다.'],
      choices: [
        { t: '전환해 준다', s: '빚 50억 → 지분 {n(pct)}% · 내 지분 줄어듦', r: '빚이 사라지고 주주가 늘었습니다.', fx: [{ op: 'convert', amt: 50, pct: 'pct' }] },
        { t: '현금으로 갚는다', s: '현금 −50억 · 웃돈 2억', c: 'cash >= 60', why: '현금이 모자랍니다', r: '웃돈을 얹어 갚았습니다.', fx: [{ op: 'repay', amt: 50 }, sp(2, 'sga')] }] } },
  { id: 'ch_csr_back', name: '지역 신문 기사', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_csr_back', who: ['지역 신문 기자', '🗞️'], bg: '🗞️', lines: ['그때 가전 배달 다니신 직원분들 이야기를 쓰고 싶습니다.'],
      choices: [
        { t: '직원들을 소개한다', s: '브랜드 +3% · 사기 +3', r: '기사가 포털 메인에 걸렸습니다.', fx: [add('st.brand', 0.03, 0.5, 3), add('st.morale', 3, 0, 100)] },
        { t: '조용히 넘어간다', s: '사기 +1', r: '사내 게시판에만 올렸습니다.', fx: [add('st.morale', 1, 0, 100)] }] } },
  { id: 'ch_global_cert', name: '현지 인증 요구', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_global_cert', who: ['해외 유통사 MD', '🌏'], bg: '📋', lines: ['현지 전기 인증이 아직이네요. 한 달 안에 못 받으면 매대에서 뺍니다.'],
      choices: [
        { t: '급행으로 받는다', s: '2.5억', r: '인증서가 제때 나왔습니다.', fx: [sp(2.5, 'sga')] },
        { t: '일반 절차로 간다', s: '8주간 판매 −4%', r: '두 달 동안 매대에서 빠졌습니다.', bad: true, fx: [mod('demand', 0.96, 8)] }] } },
  { id: 'ch_leak_press', name: '폭언 사건 보도', chain: true, bad: true, cool: 1,
    scene: { id: 'ch_leak_press', who: ['방송 기자', '🎙️'], bg: '📰', lines: ['그 팀장 사건, 부서만 옮겼다면서요. 녹취가 있습니다.'],
      choices: [
        { t: '징계하고 사과한다', s: '브랜드 −2% · 사기 +2', r: '늦었지만 바로잡았습니다.', fx: [add('st.brand', -0.02, 0.5, 3), add('st.morale', 2, 0, 100)] },
        { t: '개인 일이라고 한다', s: '브랜드 −5% · 사기 −5', r: '불매 글이 올라왔습니다.', bad: true, fx: [add('st.brand', -0.05, 0.5, 3), add('st.morale', -5, 0, 100)] }] } },

  // ---- 4판: 반복 완화용 새 사건 + 2~3단계 이어지는 사건 묶음 6종 + 상장/1조 순간 ----
  // [묶음 1: 3단계 · 규제·품질] 친환경 설계 기준(에코디자인)
  { id: 'ev_ecodesign', name: '친환경 설계 기준', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 60,
    scene: { id: 'ev_ecodesign', who: ['품질인증팀장', '🧑‍🔬'], bg: '♻️',
      lines: ['대기전력과 재생 플라스틱 비율 기준이 내년부터 높아집니다. 지금 손볼까요?'],
      choices: [
        { t: '친환경 부품으로 미리 바꾼다', s: '2억 · 10주 뒤 인증 실사', c: 'cash >= 3', why: '현금이 모자랍니다', r: '설계 변경안을 먼저 잡았습니다.', fx: [sp(2, 'sga'), flag('ecoReady', 32), later('ch_eco_audit', 10)] },
        { t: '유예 신청서를 낸다', s: '0.5억 · 절반 확률로 유예 인정', p: 0.5, pl: '유예 인정 확률',
          y: { r: '유예 대상으로 분류됐습니다.', fx: [sp(0.5, 'sga'), flag('ecoReady', 32), later('ch_eco_audit', 10)] },
          n: { r: '예외 대상이 아니라는 답이 왔습니다.', bad: true, fx: [sp(0.5, 'sga'), later('ch_eco_audit', 10)] } },
        { t: '시행 전까지 미룬다', s: '비용 없음 · 10주 뒤 실사', r: '단속 일정을 보며 기다립니다.', fx: [later('ch_eco_audit', 10)] }] } },
  { id: 'ch_eco_audit', name: '친환경 현장 실사', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_eco_audit', who: ['인증 심사원', '📋'], bg: '♻️',
      lines: ['에코디자인 현장 실사입니다.', { if: 'f.ecoReady', t: '미리 맞춰 둔 설계 자료가 있습니다.' }, { if: '!f.ecoReady', t: '재생 원료 비율이 기준에 모자랍니다.' }],
      choices: [
        { t: '정식 친환경 마크를 신청한다', s: '{f.ecoReady?"1억 · 브랜드 +3%":"3.5억 · 원자재값 +3%"}', r: '인증 절차를 마쳤습니다.', fx: [{ op: 'if', if: 'f.ecoReady', then: [sp(1, 'sga'), add('st.brand', 0.03, 0.5, 3)], else: [sp(3.5, 'sga'), mod('mat', 1.03, 12)] }, later('ch_eco_market', 10)] },
        { t: '일부 모델만 맞추고 소명한다', s: '0.8억 · 실패 시 8주간 판매 −6%', p: 'f.ecoReady?0.75:0.4', pl: '소명 통과 확률',
          y: { r: '일부 예외를 인정받았습니다.', fx: [sp(0.8, 'sga'), later('ch_eco_market', 10)] },
          n: { r: '시정 명령으로 구형 출하가 묶였습니다.', bad: true, fx: [sp(2, 'sga'), mod('demand', 0.94, 8), later('ch_eco_market', 10)] } }] } },
  { id: 'ch_eco_market', name: '친환경 매대 제안', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_eco_market', who: ['유통사 바이어', '🏬'], bg: '🌿',
      lines: ['백화점이 친환경 가전 전용 코너를 엽니다. 우리 제품도 심사 대상입니다.'],
      choices: [
        { t: '전용 코너 입점을 추진한다', s: '1.5억 · 성사 시 10주간 판매 +9%', c: 'cash >= 3', why: '현금이 모자랍니다', p: 'f.ecoReady?0.75:0.45', pl: '입점 확률',
          y: { r: '입구 코너에 친환경 마크 제품이 깔렸습니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.09, 10), add('st.brand', 0.03, 0.5, 3)] },
          n: { r: '기준 점수에 못 미쳐 탈락했습니다.', bad: true, fx: [sp(1.5, 'sga')] } },
        { t: '기존 매대만 지킨다', s: '판로 +1%', r: '무리하지 않고 기존 매대를 유지합니다.', fx: [add('st.reach', 0.01, 0.5, 4)] }] } },

  // [묶음 2: 3단계 · 사람·노조] 교대제·근무시간 개편
  { id: 'ev_shift_plan', name: '교대제 개편 건의', major: false, bad: false, w: 1.5, cond: 'yr >= 1', cool: 56,
    scene: { id: 'ev_shift_plan', who: ['인사팀장', '🧑‍💼'], bg: '🕒',
      lines: ['현장 반장들이 격주 금요일 단축 근무와 교대 조 개편을 건의했습니다.'],
      choices: [
        { t: '한 달 시범 운영을 한다', s: '사기 +4 · 4주간 생산 변동 · 5주 뒤 점검', p: 0.7, pl: '순조로운 출발 확률',
          y: { r: '시범 근무표를 짰습니다.', fx: [flag('shiftTest', 18), add('st.morale', 4, 0, 100), mod('prodCap', 0.97, 4), later('ch_shift_trial', 5)] },
          n: { r: '첫 주 교대 인계에 혼선이 생겼습니다.', bad: true, fx: [flag('shiftTest', 18), add('st.morale', 2, 0, 100), mod('prodCap', 0.93, 4), later('ch_shift_trial', 5)] } },
        { t: '수당만 소폭 올린다', s: '인건비 +2% · 사기 +2', r: '근무표는 두고 수당을 올렸습니다.', fx: [add('p.staff', 0.02, 0.8, 3), add('st.morale', 2, 0, 100)] },
        { t: '납기 때문에 거절한다', s: '사기 −4 · 6주 뒤 현장 재건의', r: '현장 표정이 굳었습니다.', bad: true, fx: [add('st.morale', -4, 0, 100), later('ch_shift_trial', 6)] }] } },
  { id: 'ch_shift_trial', name: '교대제 시범 한 달 뒤', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_shift_trial', who: ['공장장', '👷'], bg: '🕒',
      lines: [{ if: 'f.shiftTest', t: '시범 운영 한 달째입니다. 불량은 줄었는데 잔업 시간이 빠듯합니다.' }, { if: '!f.shiftTest', t: '지난번 거절 뒤 현장 이직 문의가 늘었습니다. 근무표를 다시 보잡니다.' }],
      choices: [
        { t: '정식 제도로 묶는다', s: '안착하면 생산 +4% · 엇나가면 생산 −7%', p: 'f.shiftTest?0.65:0.35', pl: '안착 확률',
          y: { r: '조 편성이 자리를 잡아 생산성이 올랐습니다.', fx: [add('st.morale', 5, 0, 100), mod('prodCap', 1.04, 12), later('ch_shift_settle', 10)] },
          n: { r: '교대 공백이 생겨 생산이 흔들립니다.', bad: true, fx: [mod('prodCap', 0.93, 8), add('p.staff', 0.02, 0.8, 3), later('ch_shift_settle', 10)] } },
        { t: '외부 컨설팅으로 조를 다시 짠다', s: '0.8억 · 사기 −2 · 10주 뒤 정산', r: '작업 동선부터 다시 맞춥니다.', fx: [sp(0.8, 'cogs'), add('st.morale', -2, 0, 100), later('ch_shift_settle', 10)] }] } },
  { id: 'ch_shift_settle', name: '새 근무표 분기 정산', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_shift_settle', who: ['생산직 대표', '🧑‍🏭'], bg: '📋',
      lines: ['새 근무표 석 달째입니다. 남은 병목을 어떻게 풀지 정해야 합니다.'],
      choices: [
        { t: '설비 지그를 고쳐 시간을 번다', s: '1.5억 · 성공 시 가공비 −4%', p: 0.65, pl: '개선 확률',
          y: { r: '작업 시간이 줄어 야근이 사라졌습니다.', fx: [sp(1.5, 'cogs'), mod('proc', 0.96, 16), add('st.morale', 3, 0, 100)] },
          n: { r: '기대한 만큼 속도가 안 납니다.', bad: true, fx: [sp(1.5, 'cogs'), add('st.morale', -2, 0, 100)] } },
        { t: '교대 수당으로 정리한다', s: '인건비 +2% · 사기 +3', r: '수당 조정을 끝으로 갈등을 덮었습니다.', fx: [add('p.staff', 0.02, 0.8, 3), add('st.morale', 3, 0, 100)] }] } },

  // [묶음 3: 3단계 · 영업·거래처] 대형 건설사 빌트인 납품
  { id: 'ev_b2b_bid', name: '건설사 빌트인 입찰', major: false, bad: false, w: 1.4, cond: 'yr >= 1 && st.reach >= 1.0', cool: 48,
    scene: { id: 'ev_b2b_bid', who: ['영업이사', '🧑‍💼'], bg: '🏗️',
      lines: ['대형 건설사가 2,000세대 아파트 빌트인 납품 입찰을 열었습니다. 마진은 박하지만 물량이 큽니다.'],
      choices: [
        { t: '2,000세대 본입찰에 들어간다', s: '0.8억 · 낙찰 시 8주간 판매 +6%', p: 0.58, pl: '낙찰 확률',
          y: { r: '낙찰됐습니다. 모델하우스 시제품 준비에 들어갑니다.', fx: [sp(0.8, 'sga'), mod('demand', 1.06, 8), later('ch_b2b_sample', 8)] },
          n: { r: '단가 경쟁에서 밀렸습니다.', bad: true, fx: [sp(0.8, 'sga')] } },
        { t: '모델하우스 소량 납품만 제안한다', s: '6주간 판매 +3% · 8주 뒤 현장 점검', r: '부담이 적은 소량 계약부터 땄습니다.', fx: [mod('demand', 1.03, 6), later('ch_b2b_sample', 8)] },
        { t: '대금 회수가 길어 빠진다', s: '변화 없음', r: '건설 현장은 어음이 길다며 접었습니다.', fx: [] }] } },
  { id: 'ch_b2b_sample', name: '모델하우스 현장 점검', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_b2b_sample', who: ['현장 소장', '👷'], bg: '🏗️',
      lines: ['모델하우스에 시제품을 달았습니다. 마감 틈새가 2mm 뜬다고 보완을 요구합니다.'],
      choices: [
        { t: '본사 전담 설치팀을 내려보낸다', s: '1.5억 · 거래처 신뢰 +3%', r: '사흘 만에 마감을 맞춰 소장이 고개를 끄덕였습니다.', fx: [sp(1.5, 'sga'), add('st.custTrust', 0.03, 0.5, 1.5), later('ch_b2b_balance', 10)] },
        { t: '지역 협력사에 보완을 맡긴다', s: '성공 시 판매 +6% · 실패 시 재시공 2.5억', p: 0.55, pl: '합격 확률',
          y: { r: '깔끔하게 통과했습니다.', fx: [mod('demand', 1.06, 8), later('ch_b2b_balance', 10)] },
          n: { r: '마감이 엉성해 재시공 비용이 들었습니다.', bad: true, fx: [sp(2.5, 'sga'), add('st.custTrust', -0.03, 0.5, 1.5), later('ch_b2b_balance', 10)] } }] } },
  { id: 'ch_b2b_balance', name: '빌트인 준공 잔금 정산', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_b2b_balance', who: ['재무이사', '👩‍💼'], bg: '🏢',
      lines: ['아파트 준공 검사가 끝났습니다. 건설사가 잔금 지급 방식과 후속 단지를 묻습니다.'],
      choices: [
        { t: '조기 정산 할인으로 현금을 받는다', s: '현금 +2.5억 · 판로 +2%', r: '현금을 바로 당겨 유동성을 확보했습니다.', fx: [{ op: 'gain', amt: 2.5 }, add('st.reach', 0.02, 0.5, 4)] },
        { t: '정가대로 받고 후속 단지를 노린다', s: '성사 시 10주간 판매 +7% · 실패 시 회수 지연', p: 'st.custTrust>=1?0.6:0.35', pl: '후속 수주 확률',
          y: { r: '다음 3,000세대 단지도 우리 제품으로 정해졌습니다.', fx: [mod('demand', 1.07, 10), add('st.reach', 0.04, 0.5, 4)] },
          n: { r: '잔금이 어음으로 나와 회수가 8주 느려졌습니다.', bad: true, fx: [mod('arSlow', 1.2, 8)] } }] } },

  // [묶음 4: 3단계 · 돈·은행·투자자] 사모펀드 조건부 자금(RCPS)
  { id: 'ev_pe_club', name: '사모펀드 투자 제안', major: false, bad: false, w: 1.4, cond: '!listed && yr >= 1 && val >= 1200', cool: 60,
    scene: { id: 'ev_pe_club', who: ['사모펀드 본부장', '🧑‍💼'], bg: '💼',
      lines: ['상장 전 성장 자금으로 40억을 넣겠습니다. 다만 실적 약정이 들어간 우선주입니다.'],
      choices: [
        { t: '실사에 들어간다', s: '6주 뒤 실사 조건 협의', p: 0.8, pl: '예비 실사 통과 확률',
          y: { r: '비밀유지각서를 쓰고 자료실을 열었습니다.', fx: [later('ch_pe_dd', 6)] },
          n: { r: '추가 회계 자료 정리에 자문비가 들었습니다.', fx: [sp(0.4, 'sga'), later('ch_pe_dd', 6)] } },
        { t: '조건이 까다로워 거절한다', s: '변화 없음', r: '지분과 약정 부담을 피했습니다.', fx: [] }] } },
  { id: 'ch_pe_dd', name: '사모펀드 실사 조정', chain: true, bad: false, cool: 1, cond: '!listed',
    scene: { id: 'ch_pe_dd', who: ['사모펀드 심사역', '🧑‍💻'], bg: '📑',
      lines: ['실사해 보니 재고 회전이 조금 느립니다. 지분율을 5%로 맞추거나 대출형으로 가죠.'],
      choices: [
        { t: '우선주 40억을 받는다', s: '현금 +40억 · 지분 5% 내줌 · 반년 뒤 점검', r: '40억이 납입됐습니다. 분기 실적 보고가 붙습니다.', fx: [{ op: 'equity', amt: 40, pct: 5 }, add('st.invTrust', 0.02, 0.5, 1.5), later('ch_pe_exit', 24)] },
        { t: '20억 회사채로만 받는다', s: '현금 +20억 · 이자 조금 높음 · 지분 유지', r: '지분을 지키고 20억만 채권으로 받았습니다.', fx: [{ op: 'borrow', amt: 20, add: 0.015 }, later('ch_pe_exit', 24)] },
        { t: '협상을 접는다', s: '실사비 0.5억', r: '조건이 안 맞아 철수했습니다.', fx: [sp(0.5, 'sga')] }] } },
  { id: 'ch_pe_exit', name: '약정 성과 중간 점검', chain: true, bad: false, cool: 1, cond: '!listed',
    scene: { id: 'ch_pe_exit', who: ['사모펀드 본부장', '🧑‍💼'], bg: '📊',
      lines: ['약정한 반년 점검일입니다. 영업이익과 상장 준비 진척을 보겠습니다.'],
      choices: [
        { t: '실적 숫자로 정면 보고한다', s: '통과 시 투자자 신뢰 +4% · 미달 시 가산 조건', p: 'ebit1 > 0 ? 0.7 : 0.4', pl: '심사 통과 확률',
          y: { r: '실적 흐름이 좋다며 추가 투자 의향까지 보였습니다.', fx: [add('st.invTrust', 0.04, 0.5, 1.5)] },
          n: { r: '목표 미달로 가산 조건과 신뢰 하락을 맞았습니다.', bad: true, fx: [add('st.invTrust', -0.04, 0.5, 1.5), add('p.spread', 0.004, 0, 0.1)] } },
        { t: '월간 보고로 전환하며 양해를 구한다', s: '체력 −8 · 투자자 신뢰 +1%', r: '실무 보고를 늘리는 선에서 정리했습니다.', fx: [add('st.energy', -8, 0, 100), add('st.invTrust', 0.01, 0.5, 1.5)] }] } },

  // [묶음 5: 3단계 · 경쟁사·언론] 디자인 도용 카피캣 대응
  { id: 'ev_viral_copy', name: '디자인 카피캣 등장', major: true, bad: true, h: 0.025, cond: 'st.brand >= 1.0', cool: 64,
    fore: '온라인몰에 우리와 닮은 저가 제품 등록',
    prep: [{ id: 'p_copyproof', t: '디자인권·시판 증거를 미리 묶어 둔다', s: '0.5억 · 가처분 인용률 +24%p', cond: '!f.copyProof', r: '출원 자료와 판매 시점 증빙을 정리했습니다.', fx: [sp(0.5, 'sga'), flag('copyProof', 22)] }],
    scene: { id: 'ev_viral_copy', who: ['마케팅이사', '👩‍🎨'], bg: '🕵️',
      lines: ['신생 업체가 우리 주력 제품 외관과 색상을 베껴 반값에 팔기 시작했습니다.'],
      choices: [
        { t: '판매금지 가처분을 낸다', s: '2억 · 8주 뒤 결정', c: 'cash >= 4', why: '현금이 모자랍니다', p: 'f.copyProof?0.72:0.48', pl: '가처분 승소 확률',
          y: { r: '법원이 판매 중지 결정을 내렸습니다.', fx: [sp(2, 'sga'), flag('copyWon', 22), later('ch_copy_injunction', 8)] },
          n: { r: '가처분이 기각돼 여론전으로 넘어가야 합니다.', bad: true, fx: [sp(2, 'sga'), later('ch_copy_injunction', 8)] } },
        { t: '정품 비교 영상을 먼저 올린다', s: '1억 · 브랜드 +2% · 8주 뒤 후속', r: '내부 부품 차이를 뜯어 보여 주었습니다.', fx: [sp(1, 'sga'), add('st.brand', 0.02, 0.5, 3), later('ch_copy_injunction', 8)] },
        { t: '신기능 모델로 따돌린다', s: '6주간 판매 −4% · 기술력 +2%', r: '법적 다툼 대신 차기작 개발에 집중합니다.', fx: [mod('demand', 0.96, 6), add('st.tech', 0.02, 0.5, 3)] }] } },
  { id: 'ch_copy_injunction', name: '카피캣 플랫폼 대응', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_copy_injunction', who: ['온라인 MD', '👩‍💻'], bg: '🛒',
      lines: ['오픈마켓마다 모조품과 후기 비교 글이 같이 뜨고 있습니다. 어떻게 정리할까요?'],
      choices: [
        { t: '플랫폼에 일괄 판매 중단을 요구한다', s: '성공 시 경쟁 압력 완화 · 10주 뒤 합의', p: 'f.copyWon?0.8:0.5', pl: '차단 수용 확률',
          y: { r: '주요 몰 세 곳이 유사 상품을 내렸습니다.', fx: [add('st.comp', 0.03, 0.6, 1), later('ch_copy_after', 10)] },
          n: { r: '몰 측이 본안 판결을 기다리겠다며 버팁니다.', bad: true, fx: [add('st.comp', -0.02, 0.6, 1), later('ch_copy_after', 10)] } },
        { t: '정품 보상 판매 행사를 연다', s: '1.5억 · 6주간 판매 +5%', r: '유사품 반납 시 할인 쿠폰을 줘 고객을 되돌렸습니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.05, 6), later('ch_copy_after', 10)] }] } },
  { id: 'ch_copy_after', name: '디자인 분쟁 마무리', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_copy_after', who: ['변리사', '⚖️'], bg: '⚖️',
      lines: ['모조품 업체가 물량을 접으면서 합의를 타진해 왔습니다.'],
      choices: [
        { t: '손해배상금을 끝까지 받아 낸다', s: '받아 내면 +3억 · 브랜드 +2%', p: 'f.copyWon?0.75:0.35', pl: '배상 수령 확률',
          y: { r: '합의금 3억이 입금되고 사과문이 올라왔습니다.', fx: [{ op: 'gain', amt: 3 }, add('st.brand', 0.02, 0.5, 3)] },
          n: { r: '상대 법인이 폐업해 변호사 비용만 남았습니다.', bad: true, fx: [sp(0.5, 'sga')] } },
        { t: '재발 방지 각서만 받고 끝낸다', s: '브랜드 +2%', r: '업계에서 우리 정품 기준을 다시 보게 됐습니다.', fx: [add('st.brand', 0.02, 0.5, 3)] }] } },

  // [묶음 6: 2단계 · 가족·사장 개인] 대학 선배의 하청 청탁
  { id: 'ev_alumni_help', name: '대학 선배의 납품 청탁', major: false, bad: false, w: 1.5, cool: 56,
    scene: { id: 'ev_alumni_help', who: ['대학 선배', '🤝'], bg: '☕',
      lines: ['내가 포장 박스 공장을 새로 냈어. 단가 맞출 테니 일감 조금만 줘.'],
      choices: [
        { t: '시험 물량만 맡겨 본다', s: '0.8억 · 8주 뒤 납기·품질 검증', p: 0.7, pl: '기한 내 입고 확률',
          y: { r: '부자재 물량 일부를 시험 발주했습니다.', fx: [sp(0.8, 'cogs'), later('ch_alumni_after', 8)] },
          n: { r: '초도 입고가 늦어져 현장 일정이 조금 밀렸습니다.', fx: [sp(0.8, 'cogs'), mod('prodCap', 0.97, 2), later('ch_alumni_after', 8)] } },
        { t: '정식 입찰로만 받겠다고 선을 긋는다', s: '체력 −3', r: '사적인 부탁은 어렵다고 분명히 말했습니다.', fx: [add('st.energy', -3, 0, 100)] },
        { t: '밥만 사고 정중히 거절한다', s: '0.1억', r: '예전 이야기로 넘기고 거절했습니다.', fx: [sp(0.1, 'sga')] }] } },
  { id: 'ch_alumni_after', name: '선배 공장 시험 납품 결과', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_alumni_after', who: ['구매이사', '🧑‍💼'], bg: '📦',
      lines: ['선배 분 회사에서 보낸 시험 물량 검수가 끝났습니다. 보고드리겠습니다.'],
      choices: [
        { t: '검수 결과대로 정식 계약 여부를 정한다', s: '성공 시 원가 −3% · 실패 시 재작업 1.5억', p: 0.55, pl: '품질 합격 확률',
          y: { r: '인쇄와 강도가 모두 합격입니다. 포장비가 내려갑니다.', fx: [mod('mat', 0.97, 16), add('st.custTrust', 0.02, 0.5, 1.5)] },
          n: { r: '박스 모서리가 터져 재포장 비용이 나갔습니다.', bad: true, fx: [sp(1.5, 'cogs'), add('st.morale', -2, 0, 100)] } },
        { t: '오해가 쌓이기 전에 여기서 끝낸다', s: '체력 −4', r: '시험 물량만 정산하고 계약을 닫았습니다.', fx: [add('st.energy', -4, 0, 100)] }] } },

  // ---- 얇은 갈래 보강: 가족·사장 개인 (Major 2, Minor 5) ----
  { id: 'ev_family_event', name: '가족 병원 입원', major: false, bad: true, w: 1.5, cool: 48,
    scene: { id: 'ev_family_event', who: ['가족', '🏥'], bg: '🏥',
      lines: ['부모님이 갑자기 입원하셔서 이번 주 수술 일정에 같이 있어야 합니다.'],
      choices: [
        { t: '임원진에 전결을 맡기고 병원을 지킨다', s: '체력 +8 · 임원진 처리 결과는 확률', p: 0.65, pl: '무탈 처리 확률',
          y: { r: '임원들이 회의와 결재를 빈틈없이 챙겼습니다.', fx: [add('st.energy', 8, 0, 100), add('st.morale', 2, 0, 100)] },
          n: { r: '급한 발주 결재가 꼬여 추가 경비가 들었습니다.', bad: true, fx: [add('st.energy', 8, 0, 100), sp(1.5, 'sga')] } },
        { t: '밤마다 병실에서 서류를 본다', s: '체력 −12 · 투자자 신뢰 +1%', r: '체력은 빠졌지만 일정은 하나도 안 밀렸습니다.', fx: [add('st.energy', -12, 0, 100), add('st.invTrust', 0.01, 0.5, 1.5)] }] } },
  { id: 'ev_ceo_speech', name: '모교 창업 특강', major: false, bad: false, w: 1.5, cond: 'yr >= 1', cool: 48,
    scene: { id: 'ev_ceo_speech', who: ['비서실장', '👩‍💻'], bg: '🎓',
      lines: ['모교 공과대학과 중소기업 포럼에서 기조연설을 부탁했습니다.'],
      choices: [
        { t: '직접 나가 경험담을 나눈다', s: '체력 −8 · 호응 시 브랜드 +3% · 신뢰 +2%', p: 0.6, pl: '호응 확률',
          y: { r: '강연 영상이 커뮤니티에 퍼지며 인재 지원도 늘었습니다.', fx: [add('st.energy', -8, 0, 100), add('st.brand', 0.03, 0.5, 3), add('st.invTrust', 0.02, 0.5, 1.5)] },
          n: { r: '청중 반응이 무덤덤해 명함만 돌리고 왔습니다.', fx: [add('st.energy', -8, 0, 100), add('st.brand', 0.01, 0.5, 3)] } },
        { t: '홍보팀 대독으로 대신한다', s: '체력 −2', r: '짧은 인사말만 보냈습니다.', fx: [add('st.energy', -2, 0, 100)] }] } },
  { id: 'ev_ceo_health_check', name: '대표 정밀 검진', major: false, bad: false, w: 1.4, cond: 'energy < 65', cool: 48,
    scene: { id: 'ev_ceo_health_check', who: ['주치의', '🩺'], bg: '🩺',
      lines: ['혈압과 간 수치가 경고선입니다. 이대로 강행하면 연말 버티기 어렵습니다.'],
      choices: [
        { t: '사흘 쉬며 정밀 검사를 받는다', s: '0.5억 · 체력 +18 · 투자자 신뢰 +2%', r: '큰 이상은 없어 안도하고 체력을 회복했습니다.', fx: [sp(0.5, 'sga'), add('st.energy', 18, 0, 100), add('st.invTrust', 0.02, 0.5, 1.5)] },
        { t: '약만 처방받고 바로 출근한다', s: '체력 +5 또는 악화(−10)', p: 0.55, pl: '버틸 확률',
          y: { r: '다행히 큰 탈 없이 고비를 넘겼습니다.', fx: [add('st.energy', 5, 0, 100)] },
          n: { r: '회의 중 어지럼증으로 소동이 나 이사회가 걱정합니다.', bad: true, fx: [add('st.energy', -10, 0, 100), add('st.invTrust', -0.02, 0.5, 1.5)] } }] } },
  { id: 'ev_friend_startup', name: '옛 동료의 투자 부탁', major: false, bad: false, w: 1.5, cond: 'cash > 25', cool: 56,
    scene: { id: 'ev_friend_startup', who: ['옛 직장 동료', '🧑‍🔧'], bg: '🚀',
      lines: ['소형 모터 제어 스타트업을 차렸는데 시제품 자금이 3억 모자랍니다.'],
      choices: [
        { t: '전략 제휴로 3억을 댄다', s: '3억 · 성공 시 기술 +2% · 회수 4억', c: 'cash >= 10', why: '현금이 모자랍니다', p: 0.45, pl: '사업 성공 확률',
          y: { r: '양산에 성공했습니다. 우리도 그 모터를 받아 쓰기로 했고, 댄 돈은 4억이 되어 돌아왔습니다.', fx: [sp(3, 'sga'), { op: 'gain', amt: 4 }, add('st.tech', 0.02, 0.5, 3)] },
          n: { r: '양산 문턱을 못 넘어 시제품만 남았습니다.', bad: true, fx: [sp(3, 'sga'), add('st.tech', 0.01, 0.5, 3)] } },
        { t: '정중히 거절한다', s: '체력 −2', r: '사적인 자금 지원은 어렵다고 말했습니다.', fx: [add('st.energy', -2, 0, 100)] }] } },
  { id: 'ev_ceo_award', name: '모범 납세자 추천', major: false, bad: false, w: 1.5, cond: 'yr >= 2 && val >= 2000 && ebit1 > 0', cool: 64,
    scene: { id: 'ev_ceo_award', who: ['재무이사', '👩‍💼'], bg: '🏅',
      lines: ['지역 상공회의소에서 모범 납세자·경영인상 후보로 추천하고 싶답니다.'],
      choices: [
        { t: '공적서를 내고 심사를 받는다', s: '0.5억 · 수상 시 브랜드 +3% · 은행 신뢰 +3%', p: 0.6, pl: '선정 확률',
          y: { r: '표창을 받아 은행 금리 우대와 언론 소개가 따라왔습니다.', fx: [sp(0.5, 'sga'), add('st.brand', 0.03, 0.5, 3), add('st.bankTrust', 0.03, 0.5, 1.5)] },
          n: { r: '아쉽게 심사에서 떨어졌습니다.', fx: [sp(0.5, 'sga'), add('st.brand', 0.01, 0.5, 3)] } },
        { t: '조용히 사양한다', s: '사기 +1', r: '내실부터 다지겠다고 답했습니다.', fx: [add('st.morale', 1, 0, 100)] }] } },
  { id: 'ev_burnout_staff', name: '임원진 야근 피로', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 44,
    scene: { id: 'ev_burnout_staff', who: ['비서실장', '👩‍💻'], bg: '☕',
      lines: ['대표님이 주말마다 출근하시니 본부장들도 눈치 보느라 한 달째 못 쉬고 있습니다.'],
      choices: [
        { t: '주말 보고 금지령을 내린다', s: '체력 +8 · 사기 +5 (긴급건 누락 위험)', p: 0.7, pl: '무탈 적용 확률',
          y: { r: '금요일 오후 다섯 시 이후 메신저를 닫았습니다.', fx: [add('st.energy', 8, 0, 100), add('st.morale', 5, 0, 100)] },
          n: { r: '주말 긴급건 확인이 늦어 추가 경비가 들었습니다.', bad: true, fx: [add('st.energy', 8, 0, 100), add('st.morale', 2, 0, 100), sp(0.5, 'sga')] } },
        { t: '성수기만 비상 체제를 유지한다', s: '체력 −5 · 사기 −4 · 4주간 판매 +3%', r: '당장 출하는 맞췄지만 사무실 표정이 어둡습니다.', bad: true, fx: [add('st.energy', -5, 0, 100), add('st.morale', -4, 0, 100), mod('demand', 1.03, 4)] }] } },
  { id: 'ev_succession_talk', name: '부사장 직제 신설', major: false, bad: false, w: 1.4, cond: 'yr >= 3 && val >= 2000', cool: 72,
    scene: { id: 'ev_succession_talk', who: ['이사회 의장', '🧑‍⚖️'], bg: '🪑',
      lines: ['회사 덩치가 커졌습니다. 대표님 혼자 다 챙기기엔 결재선이 길어졌습니다.'],
      choices: [
        { t: '부사장을 세워 권한을 나눈다', s: '인건비 +2% · 체력 +10 · 투자자 신뢰 +3%', r: '영업·생산 결재 속도가 눈에 띄게 빨라졌습니다.', fx: [add('p.staff', 0.02, 0.8, 3), add('st.energy', 10, 0, 100), add('st.invTrust', 0.03, 0.5, 1.5)] },
        { t: '아직은 직접 챙기겠다고 한다', s: '체력 −8 · 판단에 따라 신뢰 또는 사기 하락', p: 0.5, pl: '무난히 소화할 확률',
          y: { r: '꼼꼼한 현장 장악력을 인정받았습니다.', fx: [add('st.energy', -8, 0, 100), add('st.invTrust', 0.02, 0.5, 1.5)] },
          n: { r: '결재가 밀려 임원들 불만이 커졌습니다.', bad: true, fx: [add('st.energy', -8, 0, 100), add('st.morale', -3, 0, 100)] } }] } },

  // ---- 경쟁사 보강 (Major 2, Minor 5) ----
  { id: 'ev_rival_dump', name: '경쟁사 연말 덤핑', major: true, bad: true, h: 0.025, cond: 'yr >= 1', cool: 64,
    fore: '경쟁사의 재고 떨이 저가 공세 조짐',
    prep: [{ id: 'p_dumpprep', t: '주력 모델 묶음 구성을 준비한다', s: '1억 · 방어 성공률 +25%p', cond: '!f.dumpPrep', r: '가격을 직접 안 내리고 버틸 세트 상품을 짰습니다.', fx: [sp(1, 'sga'), flag('dumpPrep', 12)] }],
    scene: { id: 'ev_rival_dump', who: ['영업이사', '🧑‍💼'], bg: '🏷️',
      lines: ['경쟁사가 구형 재고를 20% 깎아 풀었습니다. 매장마다 우리 제품 옆에 빨간 가격표가 붙었습니다.'],
      choices: [
        { t: '우리도 일시 특가로 맞불을 놓는다', s: '6주간 판매가 −5% · 판매 +4%', r: '할인 폭은 줄이고 매대 점유는 지켰습니다.', fx: [mod('price', 0.95, 6), mod('demand', 1.04, 6)] },
        { t: '무상 보증 1년 연장으로 맞선다', s: '1.5억 · 성공 시 브랜드 +3%', p: 'f.dumpPrep?0.75:0.5', pl: '방어 확률',
          y: { r: '소비자들이 보증 기간을 보고 우리 제품을 골랐습니다.', fx: [sp(1.5, 'sga'), add('st.brand', 0.03, 0.5, 3)] },
          n: { r: '당장 싼 가격에 밀려 6주간 판매가 빠졌습니다.', bad: true, fx: [sp(1.5, 'sga'), mod('demand', 0.94, 6)] } },
        { t: '제값을 지키며 버틴다', s: '6주간 판매 −8%', r: '할인 경쟁에 안 들어갔지만 매출이 잠시 줄었습니다.', bad: true, fx: [mod('demand', 0.92, 6)] }] } },
  { id: 'ev_rival_recall', name: '경쟁사 리콜 반사이익', major: false, bad: false, w: 1.5, cool: 44,
    scene: { id: 'ev_rival_recall', who: ['마케팅팀', '📈'], bg: '📰',
      lines: ['경쟁사 에어프라이어가 발화 문제로 리콜에 들어갔습니다. 문의가 우리 쪽으로 몰립니다.'],
      choices: [
        { t: '안전 시험 성적서를 전면에 알린다', s: '1.5억 · 성공 시 8주간 판매 +9% · 역풍 위험', c: 'cash >= 4', why: '현금이 모자랍니다', p: 0.65, pl: '호응 확률',
          y: { r: '신뢰할 수 있는 회사로 입소문이 났습니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.09, 8), add('st.brand', 0.03, 0.5, 3)] },
          n: { r: '남의 악재를 이용한다는 댓글이 달렸습니다.', bad: true, fx: [sp(1.5, 'sga'), add('st.brand', -0.01, 0.5, 3)] } },
        { t: '조용히 물량만 늘려 빈자리를 채운다', s: '6주간 판매 +5%', r: '유통사 요청에 맞춰 조용히 납품량을 늘렸습니다.', fx: [mod('demand', 1.05, 6)] }] } },
  { id: 'ev_rival_ad', name: '경쟁사 검색광고 독점', major: false, bad: true, w: 1.5, cool: 36,
    scene: { id: 'ev_rival_ad', who: ['온라인 MD', '👩‍💻'], bg: '📱',
      lines: ['경쟁사가 검색 키워드 단가를 두 배로 부르며 첫 화면 상단을 다 쓸어 갔습니다.'],
      choices: [
        { t: '광고비를 일시 증액해 맞붙는다', s: '2억 · 성공 시 브랜드 +2%', c: 'cash >= 5', why: '현금이 모자랍니다', p: 0.55, pl: '노출 방어 확률',
          y: { r: '핵심 키워드 상단 자리를 되찾았습니다.', fx: [sp(2, 'sga'), add('st.brand', 0.02, 0.5, 3)] },
          n: { r: '단가만 올라가고 클릭 전환이 떨어졌습니다.', bad: true, fx: [sp(2, 'sga'), mod('demand', 0.96, 6)] } },
        { t: '오프라인 체험 매대에 집중한다', s: '0.8억 · 판로 +2%', r: '온라인 출혈을 피해 매장 시연에 힘을 실었습니다.', fx: [sp(0.8, 'sga'), add('st.reach', 0.02, 0.5, 4)] }] } },
  { id: 'ev_rival_bankrupt', name: '중소 경쟁사 정리 매물', major: false, bad: false, w: 1.5, cond: 'yr >= 2', cool: 60,
    scene: { id: 'ev_rival_bankrupt', who: ['조사팀장', '🕵️'], bg: '🏢',
      lines: ['시장 4위 업체가 자금난으로 사업을 접습니다. 인력과 거래처가 풀렸습니다.'],
      choices: [
        { t: '핵심 개발·영업 인력을 영입한다', s: '2억 · 성공 시 기술·판로 +3%', c: 'cash >= 5', why: '현금이 모자랍니다', p: 0.6, pl: '흡수 성공 확률',
          y: { r: '경력자 여섯 명이 바로 합류했습니다.', fx: [sp(2, 'sga'), add('st.tech', 0.03, 0.5, 3), add('st.reach', 0.03, 0.5, 4)] },
          n: { r: '기존 팀과 마찰만 생기고 핵심 인력은 놓쳤습니다.', bad: true, fx: [sp(2, 'sga'), add('p.staff', 0.02, 0.8, 3)] } },
        { t: '빈 거래처 매대만 챙긴다', s: '판로 +3%', r: '인건비 부담 없이 유통망만 넓혔습니다.', fx: [add('st.reach', 0.03, 0.5, 4)] }] } },
  { id: 'ev_rival_oem', name: '협력사 물량 쟁탈전', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 44,
    scene: { id: 'ev_rival_oem', who: ['구매이사', '🧑‍💼'], bg: '🔩',
      lines: ['경쟁사가 우리 모터 협력사에 웃돈을 얹어 주며 생산 라인을 먼저 잡으려 합니다.'],
      choices: [
        { t: '연간 물량 보증으로 선을 긋는다', s: '1.2억 · 12주간 원자재값 −2%', r: '선발주 조건으로 라인을 묶었습니다.', fx: [sp(1.2, 'cogs'), mod('mat', 0.98, 12)] },
        { t: '보조 협력사를 급히 키운다', s: '성공 시 신뢰 +2% · 실패 시 원가 상승', p: 0.55, pl: '대체 성공 확률',
          y: { r: '두 번째 협력사가 금세 품질을 맞췄습니다.', fx: [add('st.custTrust', 0.02, 0.5, 1.5)] },
          n: { r: '부품 수급이 꼬여 원가와 납기가 흔들렸습니다.', bad: true, fx: [mod('mat', 1.04, 8), mod('prodCap', 0.95, 4)] } }] } },
  { id: 'ev_rival_bundle', name: '경쟁사 혼수 패키지', major: false, bad: true, w: 1.5, cool: 40,
    scene: { id: 'ev_rival_bundle', who: ['영업팀장', '🧑‍💼'], bg: '🎁',
      lines: ['경쟁사가 에어프라이어·청소기·가습기 3종 묶음 할인으로 혼수 시장을 휩씁니다.'],
      choices: [
        { t: '우리도 2종 세트 특판을 연다', s: '6주간 판매가 −4% · 판매 +5%', r: '묶음 할인으로 급한 수요 이탈을 막았습니다.', fx: [mod('price', 0.96, 6), mod('demand', 1.05, 6)] },
        { t: '단품 성능 비교표로 맞선다', s: '0.8억 · 성공 시 브랜드 +2%', p: 0.5, pl: '설득 확률',
          y: { r: '따로 사는 게 낫다는 후기가 퍼졌습니다.', fx: [sp(0.8, 'sga'), add('st.brand', 0.02, 0.5, 3)] },
          n: { r: '할인 폭에 밀려 판매가 조금 빠졌습니다.', bad: true, fx: [sp(0.8, 'sga'), mod('demand', 0.95, 6)] } }] } },
  { id: 'ev_rival_merge', name: '경쟁사 합병 소식', major: true, bad: true, h: 0.025, cond: 'yr >= 2', cool: 64,
    fore: '경쟁 가전 두 곳의 인수합병 논의',
    prep: [{ id: 'p_custlock', t: '주요 유통사와 연간 공급 계약을 갱신한다', s: '1억 · 거래처 신뢰 +3%', r: '유통망 이탈부터 먼저 막았습니다.', fx: [sp(1, 'sga'), add('st.custTrust', 0.03, 0.5, 1.5)] }],
    scene: { id: 'ev_rival_merge', who: ['조사팀장', '🕵️'], bg: '⚔️',
      lines: ['중견 경쟁사 두 곳이 합쳤습니다. 구매력과 광고 물량에서 큰 압박이 옵니다.'],
      choices: [
        { t: '주력 모델 가격 경쟁력을 높인다', s: '12주간 판매가 −4% · 경쟁 압력 완화', r: '가격 문턱을 낮춰 점유율을 방어했습니다.', fx: [mod('price', 0.96, 12), add('st.comp', -0.02, 0.6, 1)] },
        { t: '신기술 개발에 돈을 더 싣는다', s: '2.5억 · 성공 시 기술력 +4%', c: 'cash >= 5', why: '현금이 모자랍니다', p: 0.6, pl: '개발 성과 확률',
          y: { r: '성능 격차를 벌리는 쪽으로 방향을 잡았습니다.', fx: [sp(2.5, 'sga'), add('st.tech', 0.04, 0.5, 3), add('st.comp', -0.02, 0.6, 1)] },
          n: { r: '과제가 기대보다 더뎌 성과가 작았습니다.', bad: true, fx: [sp(2.5, 'sga'), add('st.tech', 0.01, 0.5, 3), add('st.comp', -0.03, 0.6, 1)] } },
        { t: '당장은 지켜본다', s: '경쟁 압력 커짐', r: '통합 과정이 순탄치 않을 것이라며 버팁니다.', bad: true, fx: [add('st.comp', -0.05, 0.6, 1)] }] } },

  // ---- 사람·노조 보강 (Major 1, Minor 4) ----
  { id: 'ev_safety_union', name: '현장 환기·안전 요구', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 44,
    scene: { id: 'ev_safety_union', who: ['안전관리자', '⛑️'], bg: '🏭',
      lines: ['사출 라인 반장들이 환기 팬 증설과 야간 안전수당을 요구하고 있습니다.'],
      choices: [
        { t: '환기 설비를 즉시 보강한다', s: '설비 2억 · 사기 +5', c: 'cash >= 4', why: '현금이 모자랍니다', r: '공장 공기가 달라지자 현장 불만이 가라앉았습니다.', fx: [{ op: 'capex', amt: 2 }, add('st.morale', 5, 0, 100)] },
        { t: '안전수당만 소폭 올린다', s: '인건비 +2% · 사기 +2', r: '급여로 보상해 달랬습니다.', fx: [add('p.staff', 0.02, 0.8, 3), add('st.morale', 2, 0, 100)] },
        { t: '다음 분기 예산으로 미룬다', s: '작업 거부 위험', p: 0.45, pl: '무사히 넘어갈 확률',
          y: { r: '아쉬워하면서도 작업을 이어 갔습니다.', fx: [add('st.morale', -2, 0, 100)] },
          n: { r: '일부 작업자가 작업을 멈춰 3주간 생산이 줄었습니다.', bad: true, fx: [add('st.morale', -6, 0, 100), mod('prodCap', 0.92, 3)] } }] } },
  { id: 'ev_team_conflict', name: '영업·개발 충돌', major: false, bad: false, w: 1.5, cool: 40,
    scene: { id: 'ev_team_conflict', who: ['비서실장', '👩‍💻'], bg: '💬',
      lines: ['신형 모델 출시일을 두고 영업은 "당장 내자", 개발은 "두 달 더 보자"며 맞섰습니다.'],
      choices: [
        { t: '개발팀 손을 들어 완성도를 높인다', s: '기술력 +2% · 4주간 판매 −3% · 사기 −1', r: '출시는 늦췄지만 초기 불량 걱정을 덜었습니다.', fx: [add('st.tech', 0.02, 0.5, 3), mod('demand', 0.97, 4), add('st.morale', -1, 0, 100)] },
        { t: '영업팀 손을 들어 성수기에 맞춘다', s: '4주간 판매 +4% · 사기 −2', r: '일정은 맞췄는데 연구소가 밤을 새웁니다.', fx: [mod('demand', 1.04, 4), add('st.morale', -2, 0, 100)] },
        { t: '직접 중재 회의를 주재한다', s: '체력 −6 · 합의 시 사기 +3', p: 0.65, pl: '원만한 합의 확률',
          y: { r: '핵심 기능만 먼저 내고 나머지는 2차로 나눴습니다.', fx: [add('st.energy', -6, 0, 100), add('st.morale', 3, 0, 100)] },
          n: { r: '양쪽 다 불만이 남아 회의실 분위기가 무겁습니다.', bad: true, fx: [add('st.energy', -6, 0, 100), add('st.morale', -1, 0, 100)] } }] } },
  { id: 'ev_key_engineer_ill', name: '품질팀장 장기 병가', major: false, bad: true, w: 1.5, cool: 48,
    scene: { id: 'ev_key_engineer_ill', who: ['인사팀장', '🧑‍💼'], bg: '🏥',
      lines: ['베테랑 품질팀장이 허리 수술로 두 달 자리를 비웁니다. 대행을 정해야 합니다.'],
      choices: [
        { t: '외부 품질 전문가를 임시 계약한다', s: '1.5억 · 사기 +1', r: '외부 자문이 들어와 검수 기준이 유지됐습니다.', fx: [sp(1.5, 'sga'), add('st.morale', 1, 0, 100)] },
        { t: '내부 차장에게 전권을 맡긴다', s: '성공 시 사기 +3 · 실패 시 불량·생산 차질', p: 0.6, pl: '무난히 메울 확률',
          y: { r: '차장이 기대 이상으로 팀을 잘 끌었습니다.', fx: [add('st.morale', 3, 0, 100)] },
          n: { r: '검수 누락이 생겨 재작업하느라 라인이 밀렸습니다.', bad: true, fx: [mod('prodCap', 0.94, 4), add('st.brand', -0.02, 0.5, 3)] } }] } },
  { id: 'ev_wage_gap', name: '경력직 연봉 역전 논란', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 48,
    scene: { id: 'ev_wage_gap', who: ['인사팀장', '🧑‍💼'], bg: '💸',
      lines: ['동종 업계 경력직 채용 공고의 연봉이 우리 대리·과장급보다 높다는 글이 사내 익명방에 돌았습니다.'],
      choices: [
        { t: '기존 핵심 인력 연봉을 보정한다', s: '인건비 +3% · 사기 +5', r: '연봉 테이블을 손보자 불만이 잦아들었습니다.', fx: [add('p.staff', 0.03, 0.8, 3), add('st.morale', 5, 0, 100)] },
        { t: '성과 연동 보상 기준을 공개한다', s: '0.8억 · 설득 시 사기 +3', p: 0.65, pl: '납득할 확률',
          y: { r: '평가 기준이 투명해지며 분위기가 가라앉았습니다.', fx: [sp(0.8, 'sga'), add('st.morale', 3, 0, 100)] },
          n: { r: '말뿐이라는 반응 속에 이직 준비자가 늘었습니다.', bad: true, fx: [sp(0.8, 'sga'), add('st.morale', -4, 0, 100)] } }] } },
  { id: 'ev_ai_tool', name: '업무 자동화 도구 도입', major: false, bad: false, w: 1.4, cond: 'yr >= 1', cool: 56,
    scene: { id: 'ev_ai_tool', who: ['IT 팀장', '💻'], bg: '🤖',
      lines: ['고객센터 응대와 도면 검수에 자동화 도구를 넣으면 인력 효율이 오른답니다.'],
      choices: [
        { t: '전 부서 도입과 교육을 지원한다', s: '2억 · 안착 시 인건비 −4% · 기술 +3%', c: 'cash >= 4', why: '현금이 모자랍니다', p: 0.7, pl: '현장 안착 확률',
          y: { r: '반복 문서 작업이 줄어 잔업이 눈에 띄게 빠졌습니다.', fx: [sp(2, 'sga'), mod('payroll', 0.96, 24), add('st.tech', 0.03, 0.5, 3)] },
          n: { r: '교육만 길어지고 현장에서는 예전 방식을 씁니다.', bad: true, fx: [sp(2, 'sga'), add('st.morale', -2, 0, 100)] } },
        { t: '개발·CS 일부만 시범 적용한다', s: '0.8억 · 기술력 +1%', r: '부담 없이 작은 성과부터 챙겼습니다.', fx: [sp(0.8, 'sga'), add('st.tech', 0.01, 0.5, 3)] }] } },

  // ---- 언론·평판 보강 (Major 1, Minor 4) ----
  { id: 'ev_consumer_show', name: '소비자 방송 비교 실험', major: false, bad: false, w: 1.5, cool: 44,
    scene: { id: 'ev_consumer_show', who: ['홍보팀장', '📣'], bg: '📺',
      lines: ['소비자 방송에서 시중 가전 다섯 개 브랜드 소음·내구성 비교 실험을 찍는답니다.'],
      choices: [
        { t: '시험 제품과 기술 자료를 적극 낸다', s: '0.5억 · 1위 시 브랜드 +5% · 판매 +6%', p: 0.6, pl: '호평 확률',
          y: { r: '내구성 부문 1위로 방송돼 주문이 몰렸습니다.', fx: [sp(0.5, 'sga'), add('st.brand', 0.05, 0.5, 3), mod('demand', 1.06, 6)] },
          n: { r: '소음 수치가 아쉽게 나와 입방아에 올랐습니다.', bad: true, fx: [sp(0.5, 'sga'), add('st.brand', -0.03, 0.5, 3)] } },
        { t: '별도 대응 없이 지켜본다', s: '무작위 결과', p: 0.5, pl: '무난할 확률',
          y: { r: '무난한 중상위권 점수로 지나갔습니다.', fx: [add('st.brand', 0.01, 0.5, 3)] },
          n: { r: '설명 부족으로 아쉬운 평가가 나갔습니다.', bad: true, fx: [add('st.brand', -0.02, 0.5, 3)] } }] } },
  { id: 'ev_podcast_viral', name: '자취 커뮤니티 레시피 화제', major: false, bad: false, w: 1.5, cool: 44,
    scene: { id: 'ev_podcast_viral', who: ['마케팅팀', '📈'], bg: '🍳',
      lines: ['생활 커뮤니티에서 우리 미니 에어프라이어 전용 레시피 글이 조회수 50만을 넘겼습니다.'],
      choices: [
        { t: '레시피 챌린지 경품 행사를 연다', s: '0.8억 · 흥행 시 6주간 판매 +5%', p: 0.65, pl: '흥행 확률',
          y: { r: '후기 사진이 쏟아지며 품절 대열에 올랐습니다.', fx: [sp(0.8, 'sga'), mod('demand', 1.05, 6), add('st.brand', 0.02, 0.5, 3)] },
          n: { r: '참여가 예상보다 적어 잔잔한 홍보에 그쳤습니다.', fx: [sp(0.8, 'sga'), mod('demand', 1.02, 6)] } },
        { t: '공식 몰 링크만 달아 자연 확산을 본다', s: '4주간 판매 +3% · 브랜드 +1%', r: '추가 비용 없이 잔잔하게 매출이 붙었습니다.', fx: [mod('demand', 1.03, 4), add('st.brand', 0.01, 0.5, 3)] }] } },
  { id: 'ev_fake_mall', name: '브랜드 사칭 가짜 몰', major: false, bad: true, w: 1.5, cool: 44,
    scene: { id: 'ev_fake_mall', who: ['고객센터장', '🎧'], bg: '🚨',
      lines: ['우리 로고를 도용한 사기 사이트에서 반값 결제를 유도해 피해 전화가 빗발칩니다.'],
      choices: [
        { t: '수사 의뢰와 포털 주의 광고를 낸다', s: '1.2억 · 브랜드 +1%', r: '빠른 공지로 추가 피해를 막아 신뢰를 얻었습니다.', fx: [sp(1.2, 'sga'), add('st.brand', 0.01, 0.5, 3)] },
        { t: '자사 홈페이지 배너로만 안내한다', s: '확산 시 브랜드 −4% · 판매 −4%', p: 0.5, pl: '조기 진화 확률',
          y: { r: '사칭 사이트가 금세 닫혀 큰 피해 없이 끝났습니다.', fx: [add('st.brand', -0.01, 0.5, 3)] },
          n: { r: '피해자 모임 글이 퍼지며 애꿎은 원성을 들었습니다.', bad: true, fx: [add('st.brand', -0.04, 0.5, 3), mod('demand', 0.96, 4)] } }] } },
  { id: 'ev_green_award', name: '친환경 가전 브랜드 후보', major: false, bad: false, w: 1.5, cond: 'st.tech >= 1.05', cool: 52,
    scene: { id: 'ev_green_award', who: ['홍보팀장', '📣'], bg: '🌿',
      lines: ['소비자 단체가 뽑는 저전력·친환경 생활가전 대상 최종 후보에 올랐습니다.'],
      choices: [
        { t: '전시 부스와 홍보 자료를 준비한다', s: '1억 · 수상 시 브랜드 +4% · 신뢰 +2%', p: 0.65, pl: '수상 확률',
          y: { r: '대상을 받아 포장과 광고에 엠블럼을 붙입니다.', fx: [sp(1, 'sga'), add('st.brand', 0.04, 0.5, 3), add('st.invTrust', 0.02, 0.5, 1.5)] },
          n: { r: '입선으로 만족해야 했습니다.', fx: [sp(1, 'sga'), add('st.brand', 0.01, 0.5, 3)] } },
        { t: '서류만 낸다', s: '브랜드 +1%', r: '비용 없이 이름만 올렸습니다.', fx: [add('st.brand', 0.01, 0.5, 3)] }] } },
  { id: 'ev_ceo_interview', name: '경제지 커버스토리 요청', major: false, bad: false, w: 1.4, cond: 'yr >= 1 && st.brand >= 1.0', cool: 52,
    scene: { id: 'ev_ceo_interview', who: ['경제지 기자', '🧑‍💻'], bg: '🎤',
      lines: ['가전 시장에서 돌풍을 일으킨 대표님 인터뷰를 지면 1면에 싣고 싶습니다.'],
      choices: [
        { t: '실적과 기술 로드맵을 직접 밝힌다', s: '체력 −6 · 호평 시 신뢰 +4% · 브랜드 +3%', p: 0.65, pl: '기사 호평 확률',
          y: { r: '기사 반응이 뜨거워 증권가와 유통사 문의가 쇄도했습니다.', fx: [add('st.energy', -6, 0, 100), add('st.invTrust', 0.04, 0.5, 1.5), add('st.brand', 0.03, 0.5, 3)] },
          n: { r: '목표가 과장됐다는 반론 칼럼이 따라붙었습니다.', bad: true, fx: [add('st.energy', -6, 0, 100), add('st.invTrust', -0.02, 0.5, 1.5)] } },
        { t: '현장 직원과 품질 철학을 강조한다', s: '브랜드 +3% · 사기 +3', r: '공장 직원들 사진이 함께 실려 사내 분위기가 좋았습니다.', fx: [add('st.brand', 0.03, 0.5, 3), add('st.morale', 3, 0, 100)] },
        { t: '서면 답변으로 정중히 대체한다', s: '브랜드 +1%', r: '무난하게 단신으로 나갔습니다.', fx: [add('st.brand', 0.01, 0.5, 3)] }] } },

  // ---- 규제·세무 보강 (Major 1, Minor 4) ----
  { id: 'ev_env_check', name: '지자체 환경 폐기물 점검', major: false, bad: true, w: 1.5, cond: 'yr >= 1', cool: 48,
    scene: { id: 'ev_env_check', who: ['공장장', '👷'], bg: '📋',
      lines: ['시청 환경지도과에서 사출 폐기물과 도장 집진기 점검을 나왔습니다.'],
      choices: [
        { t: '위탁 처리 대장부터 맞춰 제출한다', s: '1억 · 지적 시 과태료 2.5억', p: 0.75, pl: '통과 확률',
          y: { r: '경미한 보완 권고만 받고 끝났습니다.', fx: [sp(1, 'cogs'), add('st.morale', 1, 0, 100)] },
          n: { r: '보관 기준 위반으로 과태료를 맞았습니다.', bad: true, fx: [sp(2.5, 'sga')] } },
        { t: '외부 환경 컨설팅을 붙여 정리한다', s: '1.8억', r: '전문 업체가 대장을 정리해 깔끔히 통과했습니다.', fx: [sp(1.8, 'sga')] }] } },
  { id: 'ev_rnd_tax_credit', name: '연구개발비 세액공제 환급', major: false, bad: false, w: 1.5, cond: 'p.rndLevel >= 1', cool: 52,
    scene: { id: 'ev_rnd_tax_credit', who: ['세무대리인', '🧮'], bg: '📑',
      lines: ['지난 연구 인건비와 시제품 재료비를 정리하면 세액공제 환급이 가능해 보입니다.'],
      choices: [
        { t: '경정청구를 신청한다', s: '성사 시 현금 +1.5억 · 탈락 시 수수료 0.3억', p: 0.65, pl: '환급 승인 확률',
          y: { r: '국세청 심사를 통과해 1.5억이 통장에 들어왔습니다.', fx: [{ op: 'gain', amt: 1.5 }] },
          n: { r: '증빙 부족으로 인정받지 못했습니다.', fx: [sp(0.3, 'sga')] } },
        { t: '세무조사 빌미가 될까 봐 보류한다', s: '은행 신뢰 +1%', r: '보수적인 회계 기조를 지켰습니다.', fx: [add('st.bankTrust', 0.01, 0.5, 1.5)] }] } },
  { id: 'ev_customs_audit', name: '관세청 원산지 사후 검증', major: false, bad: true, w: 1.5, cond: 'f.export', cool: 48,
    scene: { id: 'ev_customs_audit', who: ['무역팀장', '🚢'], bg: '🛃',
      lines: ['수출 제품 원산지 증명서의 국산 부품 비율을 증명하라는 검증 공문이 왔습니다.'],
      choices: [
        { t: '관세사를 선임해 소명한다', s: '1.2억 · 실패 시 추징 2.5억', p: 0.75, pl: '인정 확률',
          y: { r: 'FTA 원산지 요건을 깔끔하게 인정받았습니다.', fx: [sp(1.2, 'sga'), add('st.custTrust', 0.01, 0.5, 1.5)] },
          n: { r: '협력사 원산지 확인서가 빠져 추징을 냈습니다.', bad: true, fx: [sp(2.5, 'sga')] } },
        { t: '내부 팀이 직접 서류를 맞춘다', s: '체력 −5 · 실패 시 추징 3.5억 · 판매 −4%', p: 0.5, pl: '인정 확률',
          y: { r: '직접 서류를 모아 비용을 아꼈습니다.', fx: [add('st.energy', -5, 0, 100), add('st.custTrust', 0.01, 0.5, 1.5)] },
          n: { r: '서류 누락으로 관세 추징과 선적 지연을 맞았습니다.', bad: true, fx: [sp(3.5, 'sga'), mod('demand', 0.96, 4)] } }] } },
  { id: 'ev_privacy_fine', name: '개인정보 약관 시정 권고', major: false, bad: true, w: 1.5, cool: 48,
    scene: { id: 'ev_privacy_fine', who: ['IT 팀장', '💻'], bg: '🔐',
      lines: ['자사몰 회원가입 동의 화면이 개정 개인정보보호법 기준에 안 맞아 시정 권고가 왔습니다.'],
      choices: [
        { t: '약관과 시스템을 즉시 고친다', s: '0.8억 · 보안 점검 24주', r: '주말 동안 동의 화면과 DB 분리를 마쳤습니다.', fx: [sp(0.8, 'sga'), flag('secure', 24)] },
        { t: '소명서만 내고 다음 개편에 반영한다', s: '과태료 2.5억 위험', p: 0.55, pl: '계도 종료 확률',
          y: { r: '기한 내 개선 계획서를 받아줘 과태료를 면했습니다.', fx: [add('st.invTrust', 0.01, 0.5, 1.5)] },
          n: { r: '시정 불이행으로 과태료와 공표 처분을 받았습니다.', bad: true, fx: [sp(2.5, 'sga'), add('st.brand', -0.02, 0.5, 3)] } }] } },
  { id: 'ev_safety_recall_rule', name: '전원 코드 안전 기준 개정', major: true, bad: true, h: 0.025, cond: 'yr >= 1', cool: 64,
    fore: '가전 전원 코드·플러그 절연 기준 강화 예고',
    prep: [{ id: 'p_cert2', t: '부품 규격을 신형으로 미리 바꾼다', s: '1.2억 · 인증 24주', cond: '!f.certified', r: '신규 규격 코드선으로 발주를 전환했습니다.', fx: [sp(1.2, 'cogs'), flag('certified', 24)] }],
    scene: { id: 'ev_safety_recall_rule', who: ['품질인증팀장', '🧑‍🔬'], bg: '🔌',
      lines: ['개정된 전원 코드 기준이 다음 주 발효됩니다. 창고 물량 처리가 걸렸습니다.'],
      choices: [
        { t: '보유 재고 코드선을 일괄 교체한다', s: '2억 · 8주간 원자재값 +2%', r: '출고 전 부품 교체로 판매 중지를 막았습니다.', fx: [sp(2, 'cogs'), mod('mat', 1.02, 8)] },
        { t: '기존 재고 유예 인정 신청을 낸다', s: '승인 시 0.5억 · 거부 시 3억과 출하 차질', p: 'f.certified?0.7:0.4', pl: '유예 승인 확률',
          y: { r: '이미 생산된 물량은 소진 판매를 허가받았습니다.', fx: [sp(0.5, 'sga')] },
          n: { r: '유예가 거절돼 재고 재작업과 출하 지연을 겪었습니다.', bad: true, fx: [sp(3, 'sga'), mod('demand', 0.95, 6)] } }] } },

  // ---- 돈·은행·투자자 보강 (Major 1, Minor 4) ----
  { id: 'ev_policy_fund', name: '정책자금 저금리 공고', major: false, bad: false, w: 1.5, cond: '!listed && room > 10', cool: 52,
    scene: { id: 'ev_policy_fund', who: ['재무이사', '👩‍💼'], bg: '🏛️',
      lines: ['중소기업 진흥 정책자금 15억 공고가 떴습니다. 시중보다 연 1.2%p 쌉니다.'],
      choices: [
        { t: '사업계획서를 내고 신청한다', s: '0.3억 · 선정 시 15억 저리 대출', p: 0.6, pl: '선정 확률',
          y: { r: '심사를 통과해 15억 저금리 자금을 받았습니다.', fx: [sp(0.3, 'sga'), { op: 'borrow', amt: 15, add: -0.012 }, add('st.bankTrust', 0.02, 0.5, 1.5)] },
          n: { r: '예산이 조기 소진돼 다음 회차로 밀렸습니다.', fx: [sp(0.3, 'sga')] } },
        { t: '서류 부담 때문에 건너뛴다', s: '변화 없음', r: '이번 회차는 신청하지 않습니다.', fx: [] }] } },
  { id: 'ev_factoring', name: '매출채권 조기 현금화', major: false, bad: false, w: 1.5, cond: 'ar > 45', cool: 44,
    scene: { id: 'ev_factoring', who: ['은행 기업금융팀', '🏦'], bg: '💳',
      lines: ['대형 유통사 받을 돈 중 15억을 먼저 현금으로 바꿔 드릴 수 있습니다.'],
      choices: [
        { t: '15억을 먼저 당겨 현금을 확보한다', s: '현금 +15억 · 8주간 회수 빨라짐 · 심사 조건 변동', p: 0.7, pl: '우대 조건 승인 확률',
          y: { r: '묶여 있던 외상 일부가 바로 통장으로 들어왔습니다.', fx: [{ op: 'borrow', amt: 15, add: 0.005 }, mod('arSlow', 0.85, 8)] },
          n: { r: '수수료 0.4억이 더 붙었지만 급한 현금은 채웠습니다.', fx: [{ op: 'borrow', amt: 15, add: 0.008 }, sp(0.4, 'sga'), mod('arSlow', 0.85, 8)] } },
        { t: '수수료를 아끼려 만기까지 기다린다', s: '은행 신뢰 +1%', r: '정상 결제일에 맞춰 받기로 했습니다.', fx: [add('st.bankTrust', 0.01, 0.5, 1.5)] }] } },
  { id: 'ev_investor_visit', name: '투자사 포트폴리오 점검', major: false, bad: false, w: 1.5, cond: '!listed', cool: 44,
    scene: { id: 'ev_investor_visit', who: ['투자사 심사역', '🧑‍💻'], bg: '📊',
      lines: ['이번 반기 주력 방향을 물으러 왔습니다. 수익성 개선과 판로 확대 중 어디에 무게를 두시죠?'],
      choices: [
        { t: '원가 절감과 수익성을 약속한다', s: '투자자 신뢰 +3% · 8주간 가공비 −2%', r: '공정 효율화 숫자를 보여 줘 호평을 받았습니다.', fx: [add('st.invTrust', 0.03, 0.5, 1.5), mod('proc', 0.98, 8)] },
        { t: '외형 성장과 판로 확장을 내세운다', s: '설득 시 신뢰 +3% · 판로 +2%', p: 0.6, pl: '공감 확률',
          y: { r: '유통망 확장 계획을 믿고 추가 지원을 약속했습니다.', fx: [add('st.invTrust', 0.03, 0.5, 1.5), add('st.reach', 0.02, 0.5, 4)] },
          n: { r: '현금 소진을 걱정하며 보수적으로 보자는 반응입니다.', bad: true, fx: [add('st.invTrust', -0.02, 0.5, 1.5)] } }] } },
  { id: 'ev_bank_collateral', name: '담보 재평가 한도 축소', major: false, bad: true, w: 1.5, cond: 'debt > 35', cool: 48,
    scene: { id: 'ev_bank_collateral', who: ['은행 심사역', '👨‍💼'], bg: '🏦',
      lines: ['정기 여신 재평가에서 설비 가치가 낮게 잡혔습니다. 10억을 갚지 않으면 한도를 줄이겠습니다.'],
      choices: [
        { t: '10억을 먼저 갚아 한도를 지킨다', s: '현금 −10억 · 은행 신뢰 +4%', c: 'cash >= 15', why: '현금이 모자랍니다', r: '선상환으로 기존 한도와 우대금리를 지켰습니다.', fx: [{ op: 'repay', amt: 10 }, add('st.bankTrust', 0.04, 0.5, 1.5)] },
        { t: '수주 잔고 자료를 내고 유예를 요청한다', s: '실패 시 은행 신뢰 −6% · 금리 +0.3%p', p: 'ebit1 > 0 ? 0.65 : 0.35', pl: '유예 승인 확률',
          y: { r: '영업이익 흐름을 인정받아 한도를 그대로 유지했습니다.', fx: [add('st.bankTrust', 0.01, 0.5, 1.5)] },
          n: { r: '유예가 거절돼 한도가 줄고 가산금리가 붙었습니다.', bad: true, fx: [add('st.bankTrust', -0.06, 0.5, 1.5), add('p.spread', 0.003, 0, 0.1)] } }] } },
  { id: 'ev_corp_card_audit', name: '투자자 분기 지출 감사', major: false, bad: false, w: 1.4, cond: 'yr >= 1 && !listed', cool: 60,
    scene: { id: 'ev_corp_card_audit', who: ['투자사 감사팀', '🕵️'], bg: '📑',
      lines: ['상장 준비를 앞두고 접대비·광고비 집행 내역을 한 번 훑어보자고 합니다.'],
      choices: [
        { t: '외부 회계 검토 보고서를 같이 낸다', s: '1.5억 · 투자자·은행 신뢰 상승', r: '투명한 관리 체계에 투자자들이 만족했습니다.', fx: [sp(1.5, 'sga'), add('st.invTrust', 0.05, 0.5, 1.5), add('st.bankTrust', 0.03, 0.5, 1.5)] },
        { t: '내부 결산 자료만 제출한다', s: '지적 시 신뢰 −4% · 사기 −2', p: 0.6, pl: '무사 통과 확률',
          y: { r: '큰 지적 없이 가볍게 마무리됐습니다.', fx: [add('st.invTrust', 0.02, 0.5, 1.5)] },
          n: { r: '일부 증빙이 모호하다는 지적이 나와 분위기가 식었습니다.', bad: true, fx: [add('st.invTrust', -0.04, 0.5, 1.5), add('st.morale', -2, 0, 100)] } }] } },

  // ---- 영업·거래처 & 생산·품질 보강 (Major 1, Minor 3) ----
  { id: 'ev_season_promo', name: '플랫폼 계절 기획전', major: false, bad: false, w: 1.5, cool: 36,
    scene: { id: 'ev_season_promo', who: ['온라인 MD', '👩‍💻'], bg: '🛒',
      lines: ['이사·혼수 시즌 메인 배너에 우리 가전 세 모델을 올리겠냐고 제안이 왔습니다.'],
      choices: [
        { t: '쿠폰비를 대고 메인 배너에 들어간다', s: '1.5억 · 대박 시 6주간 판매 +7%', c: 'cash >= 4', why: '현금이 모자랍니다', p: 0.65, pl: '흥행 확률',
          y: { r: '첫 주말부터 주문량이 크게 뛰었습니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.07, 6)] },
          n: { r: '경쟁 행사와 겹쳐 기대보다 주문이 덜 붙었습니다.', fx: [sp(1.5, 'sga'), mod('demand', 1.03, 6)] } },
        { t: '재고 사은품으로만 참여한다', s: '재고 0.8억 · 6주간 판매 +5%', r: '현금 지출 없이 재고 사은품으로 물량을 뺐습니다.', fx: [{ op: 'wd', amt: 0.8 }, mod('demand', 1.05, 6)] }] } },
  { id: 'ev_b2b_corp_gift', name: '대기업 명절 임직원 특판', major: false, bad: false, w: 1.5, cool: 40,
    scene: { id: 'ev_b2b_corp_gift', who: ['영업이사', '🧑‍💼'], bg: '🎁',
      lines: ['대기업 계열사가 임직원 선물용으로 소형 가전 3,000대 일괄 납품을 문의했습니다.'],
      choices: [
        { t: '4주 납기 조건으로 물량을 받는다', s: '납품 시 +2억 · 지연 시 지체상금 1.5억', p: 'util < 0.9 ? 0.75 : 0.45', pl: '기한 준수 확률',
          y: { r: '제때 납품을 마쳐 2억 수익과 추가 문의를 얻었습니다.', fx: [{ op: 'gain', amt: 2 }, add('st.reach', 0.02, 0.5, 4)] },
          n: { r: '일부 납기가 밀려 지체상금을 물고 신뢰가 깎였습니다.', bad: true, fx: [sp(1.5, 'cogs'), add('st.custTrust', -0.03, 0.5, 1.5)] } },
        { t: '단가가 안 맞아 정중히 사양한다', s: '거래처 신뢰 +1%', r: '무리한 납기보다 기존 유통사 물량을 지켰습니다.', fx: [add('st.custTrust', 0.01, 0.5, 1.5)] }] } },
  { id: 'ev_raw_yield', name: '원료 로트 수축 불량', major: false, bad: true, w: 1.5, cool: 40,
    scene: { id: 'ev_raw_yield', who: ['공장장', '👷'], bg: '🔧',
      lines: ['새로 들어온 플라스틱 원료에서 사출 수축 불량이 6% 나와 치수가 흔들립니다.'],
      choices: [
        { t: '전량 반품하고 정상 원료를 기다린다', s: '2주간 생산 −12% · 거래처 신뢰 +1%', r: '출하 품질을 지키려 잠시 속도를 늦췄습니다.', fx: [mod('prodCap', 0.88, 2), add('st.custTrust', 0.01, 0.5, 1.5)] },
        { t: '금형 온도를 맞춰 가며 그냥 쓴다', s: '0.5억 · 불량 시 재고 1.5억 폐기', p: 0.55, pl: '공정 보정 확률',
          y: { r: '온도 조절이 맞아떨어져 손실 없이 넘겼습니다.', fx: [sp(0.5, 'cogs')] },
          n: { r: '외관 불량이 섞여 재고 폐기와 클레임이 났습니다.', bad: true, fx: [{ op: 'wd', amt: 1.5 }, add('st.brand', -0.02, 0.5, 3)] } }] } },
  { id: 'ev_export_fair', name: '해외 가전 박람회 참가', major: false, bad: false, w: 1.4, cond: 'yr >= 1 && !f.export', cool: 52,
    scene: { id: 'ev_export_fair', who: ['해외사업팀장', '🌏'], bg: '✈️',
      lines: ['해외 바이어들이 모이는 가전 박람회 부스 자리가 났습니다. 어떻게 나갈까요?'],
      choices: [
        { t: '대형 부스를 내고 바이어 상담을 연다', s: '2.5억 · 성공 시 시범 수출 판로(+6%)', c: 'cash >= 5', why: '현금이 모자랍니다', p: 0.6, pl: '계약 성사 확률',
          y: { r: '현지 유통사 세 곳과 24주 시범 수출 계약을 땄습니다.', fx: [sp(2.5, 'sga'), add('st.reach', 0.06, 0.5, 4), flag('export', 24)] },
          n: { r: '명함만 잔뜩 받고 실계약은 다음으로 밀렸습니다.', fx: [sp(2.5, 'sga'), add('st.reach', 0.02, 0.5, 4)] } },
        { t: '소형 부스로 시장 반응만 본다', s: '1억 · 판로 +3%', r: '적은 비용으로 현지 가격대와 반응을 확인했습니다.', fx: [sp(1, 'sga'), add('st.reach', 0.03, 0.5, 4)] },
        { t: '이번 전시회는 건너뛴다', s: '변화 없음', r: '국내 물량 소화에 집중합니다.', fx: [] }] } },

  // ---- 상장(IPO) 순간 장면 (ipo_day 이후 상장사 첫 주에 3갈래로 이어짐) ----
  { id: 'ch_ipo_moment', name: '상장 첫날의 여운', chain: true, bad: false, cool: 1,
    scene: { id: 'ch_ipo_moment', who: ['비서실장', '🔔'], bg: '📈',
      lines: [
        { if: 'listed && pxp >= 15', t: '상장 첫날 시초가가 공모가를 크게 웃돌며 장내 박수가 터졌습니다.' },
        { if: 'listed && pxp >= -3 && pxp < 15', t: '상장 종소리가 울렸습니다. 주가는 공모가 부근에서 차분하게 출발했습니다.' },
        { if: 'listed && pxp < -3', t: '상장식은 끝났지만 주가가 공모가 아래로 밀리며 장내 공기가 무겁습니다.' },
        { if: '!listed', t: '상장 기념 타종 순간이 눈앞에 그려집니다. 이제 시장의 시선이 달라집니다.' },
      ],
      choices: [
        { t: '임직원과 상장 기념 타운홀을 연다', s: '2억 · 사기 +8 · 브랜드 +3%', c: 'cash >= 4', why: '현금이 모자랍니다', r: '전 직원이 로비에 모여 첫 거래 화면을 보며 환호했습니다.', fx: [sp(2, 'sga'), add('st.morale', 8, 0, 100), add('st.brand', 0.03, 0.5, 3)] },
        { t: '기관 애프터미팅으로 공모 자금 계획을 알린다', s: '1억 · 성공 시 주가 +4% · 신뢰 +4%', p: 0.65, pl: '시장 호응 확률',
          y: { r: '성장 투자 계획에 기관 매수세가 붙었습니다.', fx: [sp(1, 'sga'), { op: 'px', mul: 1.04 }, add('st.invTrust', 0.04, 0.5, 1.5)] },
          n: { r: '단기 실적 질문이 쏟아져 보수적 리포트가 나왔습니다.', bad: true, fx: [sp(1, 'sga'), { op: 'px', mul: 0.97 }] } },
        { t: '기념식 없이 바로 현장으로 복귀한다', s: '체력 −4 · 투자자 신뢰 +2%', r: '상장은 시작일 뿐이라며 공장과 회의실로 돌아갔습니다.', fx: [add('st.energy', -4, 0, 100), add('st.invTrust', 0.02, 0.5, 1.5)] }] } },

  // ---- 회사 가치 1조 달성 순간 장면 (3가지 이상 갈래) ----
  { id: 'ev_milestone_1jo', name: '기업가치 1조 돌파', special: true, major: false, bad: false, cond: 'val >= 10000 && !f.hit1jo', cool: 9999,
    scene: { id: 'ev_milestone_1jo', who: ['재무이사', '🏆'], bg: '🏆',
      lines: [
        { if: 'listed && stake >= 40', t: '축하합니다. 시가총액·회사 가치가 {n(val)}억, 1조를 넘었고 지분 {n(stake)}%도 탄탄합니다.' },
        { if: 'listed && stake < 40', t: '회사 가치가 {n(val)}억으로 1조를 넘었습니다. 다만 지분 {n(stake)}%라 주주 시선도 큽니다.' },
        { if: '!listed', t: '비상장 상태로 회사 가치 {n(val)}억, 1조 클럽에 올랐습니다. 이제 선택의 시간입니다.' },
      ],
      choices: [
        { t: '전 직원 1조 달성 특별 격려금을 쏜다', s: '5억 · 사기 +10 · 브랜드 +4%', c: 'cash >= 8', why: '현금이 모자랍니다', r: '천억 회사에서 시작해 1조까지 온 날, 사내에 박수가 그치지 않았습니다.', fx: [sp(5, 'sga'), add('st.morale', 10, 0, 100), add('st.brand', 0.04, 0.5, 3), flag('hit1jo', 0)] },
        { t: '1조 기념 간담회에서 차기 비전을 발표한다', s: '2억 · 호응 시 투자자 신뢰 +5%{listed?" · 주가 +4%":""}', p: 0.65, pl: '시장 호응 확률',
          y: { r: '소형 가전을 넘어 생활가전 대표주라는 평가가 실렸습니다.', fx: [sp(2, 'sga'), add('st.invTrust', 0.05, 0.5, 1.5), { op: 'px', mul: 1.04 }, flag('hit1jo', 0)] },
          n: { r: '{listed?"고점 부담론이 나오며 주가가 잠깐 출렁였습니다.":"너무 들뜬 것 아니냐는 뒷말이 나오며 반응이 미지근했습니다."}', bad: true, fx: [sp(2, 'sga'), { op: 'px', mul: 0.96 }, flag('hit1jo', 0)] } },
        { t: '조용히 다음 설비·연구 투자에 집중한다', s: '기술력 +3% · 체력 −5', r: '숫자에 취하지 않겠다며 다음 분기 계획표를 열었습니다.', fx: [add('st.tech', 0.03, 0.5, 3), add('st.energy', -5, 0, 100), flag('hit1jo', 0)] }] } },
];

C.data = C.data || {};
C.data.events = events;
if (typeof module !== 'undefined') module.exports = C.data;
})(typeof window !== 'undefined' ? window : globalThis);
