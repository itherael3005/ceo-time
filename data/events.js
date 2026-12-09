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

const events = [
  { id: 'ev_comp', name: '경쟁사 신제품', major: true, bad: true, h: '0.15/st.brand', cool: 24,
    fore: '경쟁사가 값싼 신제품을 낼 조짐',
    prep: [{ id: 'p_comp', t: '선제 광고를 집행한다', s: '3억 · 충격이 절반으로', r: '선제 광고를 집행했습니다.', fx: [sp(3, 'sga'), flag('forewarned', 12)] }],
    scene: { id: 'ev_comp', who: ['비서실', '👩‍💻'], bg: '📱',
      vars: { dmg: 'f.forewarned?0.04:0.08', dmg0: '0.08' },
      lines: ['대표님, 경쟁사가 방금 신제품을 냈습니다. 우리 제품보다 8% 쌉니다.', { if: 'f.forewarned', t: '미리 대비해 둔 덕에 예상 피해가 8%에서 4%로 줄었습니다.' }],
      choices: [
        { t: '우리도 값을 내린다', s: '판매 유지 · 이익률 하락', r: '값을 내려 판매를 지켰습니다. 이익률은 낮아집니다.', fx: [{ op: 'mul', k: 'p.priceIdx', v: 0.96, min: 0.8 }, mod('demand', '1-dmg*0.4', 8), add('st.comp', -0.02, 0.6, 1)] },
        { t: '값은 두고 광고를 늘린다', s: '광고비 3억', c: 'cash >= 4', why: '현금이 모자랍니다', r: '광고로 맞섭니다. 판매 하락이 절반으로 줄었습니다.', fx: [sp(3, 'sga'), mod('demand', '1-dmg*0.5', 8), add('st.comp', -0.02, 0.6, 1)] },
        { t: '지켜본다', s: '판매 −{n(dmg*100)}% 예상', r: '지켜보기로 했습니다. 판매가 빠집니다.', bad: true, fx: [mod('demand', '1-dmg', 8), add('st.comp', -0.03, 0.6, 1)] }] } },

  { id: 'ev_mat', name: '원자재 급등', major: true, bad: true, h: 0.12, cool: 20,
    fore: '원자재 값 상승 조짐',
    prep: [
      { id: 'p_stock', t: '안전 재고를 1주치 늘린다', s: '현금이 묶임 · 충격 −30%', cond: 'p.safetyWk < 2', r: '안전 재고를 늘렸습니다.', fx: [add('p.safetyWk', 1, 0, 3)] },
      { id: 'p_contract', t: '원자재 장기계약을 맺는다', s: '0.5억 · 12주 · 충격 −60%', cond: '!f.matContract', r: '장기계약을 맺었습니다.', fx: [sp(0.5, 'sga'), flag('matContract', 12)] }],
    scene: { id: 'ev_mat', who: ['구매이사', '🧑‍💼'], bg: '⛽',
      vars: { up0: '0.15', up: '0.15*(f.matContract?0.4:1)*(p.safetyWk>=2?0.7:(p.safetyWk>=1?0.85:1))', saved: '(0.15-up)*100' },
      lines: ['대표님, 원자재 값이 15% 올랐습니다. 이 수준이 두 달쯤 갑니다.', { if: 'saved>0.5', t: '대비해 둔 덕에 실제 상승분은 {n(up*100)}%로 줄었습니다(막은 폭 {n(saved)}%p).' }, { if: 'saved<=0.5', t: '대비가 없어 충격이 그대로 옵니다.' }],
      choices: [
        { t: '판매가에 일부 전가한다', s: '판매가 +4% · 판매 −3% (8주)', r: '가격에 일부 반영했습니다.', fx: [mod('mat', '1+up', 8), { op: 'mul', k: 'p.priceIdx', v: 1.04, max: 1.3 }, mod('demand', 0.97, 8)] },
        { t: '감수한다', s: '원가 상승분을 회사가 부담', r: '원가 상승을 감수합니다.', bad: true, fx: [mod('mat', '1+up', 8)] },
        { t: '대체 공급처를 찾는다', s: '1억', p: 0.5, pl: '성공 확률', y: { r: '대체 공급처를 찾아 상승폭이 절반으로 줄었습니다.', fx: [sp(1, 'sga'), mod('mat', '1+up/2', 8)] }, n: { r: '마땅한 곳이 없었습니다.', bad: true, fx: [sp(1, 'sga'), mod('mat', '1+up', 8)] } }] } },

  { id: 'ev_baddebt', name: '큰 거래처 부도', major: true, bad: true, h: 0.06, cond: 'ar > 30', cool: 36,
    fore: '큰 거래처의 자금 사정 악화',
    prep: [
      { id: 'p_cins', t: '신용보험에 가입한다', s: '0.3억 · 12주 · 손실 70% 보전', cond: '!f.creditIns', r: '신용보험에 가입했습니다.', fx: [sp(0.3, 'sga'), flag('creditIns', 12)] },
      { id: 'p_split', t: '거래처를 나눈다', s: '1억 · 쏠림 −5%p', cond: 'p.conc > 0.08', r: '거래처를 나눴습니다.', fx: [sp(1, 'sga'), add('p.conc', -0.05, 0.06, 0.6)] }],
    scene: { id: 'ev_baddebt', who: ['재무이사', '👩‍💼'], bg: '📉',
      vars: { loss0: 'Math.round(ar*p.conc*10)/10', loss: 'Math.round(loss0*(f.creditIns?0.3:1)*10)/10', saved: 'Math.round((loss0-loss)*10)/10' },
      lines: ['대표님, 큰 거래처가 부도났습니다. 받을 돈 {n(loss0)}억이 묶여 있었습니다.', { if: 'saved>0', t: '신용보험이 70%를 막아 줍니다. 실제 손실 {n(loss)}억, 막은 금액 {n(saved)}억입니다.' }, { if: 'saved<=0', t: '보험이 없어 전액 손실입니다.' }],
      choices: [
        { t: '손실로 처리한다', s: '받을 돈 {n(loss0)}억 손실', r: '손실을 장부에 반영했습니다.', bad: true, fx: [{ op: 'wo', amt: 'loss0' }, { op: 'gain', amt: 'saved' }] },
        { t: '법적 대응에 나선다', s: '1억 · 일부 회수 가능', p: 0.45, pl: '회수 확률', y: { r: '파산 절차에서 일부를 건졌습니다.', fx: [sp(1, 'sga'), { op: 'wo', amt: 'loss0*0.6' }, { op: 'gain', amt: 'saved*0.6' }] }, n: { r: '회수하지 못했습니다. 소송 비용만 들었습니다.', bad: true, fx: [sp(1, 'sga'), { op: 'wo', amt: 'loss0' }, { op: 'gain', amt: 'saved' }] } }] } },

  { id: 'ev_recall', name: '제품 리콜', major: true, bad: true, h: '0.05*(f.certified?0.5:1)*(st.morale<50?1.5:1)*(p.prodStance>1?1.3:1)', cool: 40,
    fore: '제품 결함 신고가 늘고 있음',
    prep: [
      { id: 'p_cert', t: '안전 인증을 강화한다', s: '1.5억 · 위험 절반', cond: '!f.certified', r: '인증 절차를 강화했습니다.', fx: [sp(1.5, 'sga'), flag('certified', 48)] },
      { id: 'p_ins', t: '제조물 책임보험에 든다', s: '12주 · 비용 −60% · 주 0.04억', cond: '!f.ins', r: '제조물 책임보험에 가입했습니다.', fx: [flag('ins', 12)] }],
    scene: { id: 'ev_recall', who: ['품질팀장', '🧑‍🔬'], bg: '🚨',
      vars: { cost0: 'Math.round(rev1*0.35*10)/10', cost: 'Math.round(cost0*(f.ins?0.4:1)*(f.drill?0.8:1)*10)/10', saved: 'Math.round((cost0-cost)*10)/10' },
      lines: ['대표님, 제품 결함 신고가 접수됐습니다. 리콜 비용이 {n(cost0)}억으로 추산됩니다.', { if: 'saved>0', t: '보험과 대응 훈련 덕에 실제 비용은 {n(cost)}억, 막은 금액은 {n(saved)}억입니다.' }, { if: 'saved<=0', t: '대비가 없어 전액 회사가 부담합니다.' }],
      choices: [
        { t: '전량 리콜한다', s: '비용 {n(cost)}억 · 재고 2억 폐기 · 브랜드는 조금만 다침', r: '전량 리콜을 발표했습니다. 신뢰는 오히려 지켰습니다.', bad: true, fx: [sp('cost', 'sga'), { op: 'wd', amt: 2 }, add('st.brand', -0.02, 0.5, 3), flag('recalled', 16)] },
        { t: '원인 조사 후 부분 리콜한다', s: '비용 절반', p: 0.55, pl: '조기 수습 확률', y: { r: '부분 리콜로 수습했습니다.', fx: [sp('cost*0.5', 'sga'), add('st.brand', -0.04, 0.5, 3), flag('recalled', 16)] }, n: { r: '피해가 더 번져 결국 전량 리콜로 번졌습니다.', bad: true, fx: [sp('cost*1.4', 'sga'), add('st.brand', -0.10, 0.5, 3), flag('recalled', 16)] } }] } },

  { id: 'ev_fx', name: '환율 급변', major: true, bad: true, h: 0.14, cond: 'f.export', cool: 20,
    fore: '환율 급변동 우려',
    prep: [{ id: 'p_fx', t: '환율 고정 계약을 맺는다', s: '0.3억 · 12주 · 피해 −80%', cond: '!f.fxHedge', r: '환율을 고정했습니다.', fx: [sp(0.3, 'sga'), flag('fxHedge', 12)] }],
    scene: { id: 'ev_fx', who: ['재무이사', '👩‍💼'], bg: '💱',
      vars: { loss0: 'Math.round(rev1*0.12*10)/10', loss: 'Math.round(loss0*(f.fxHedge?0.2:1)*10)/10', saved: 'Math.round((loss0-loss)*10)/10' },
      lines: ['대표님, 환율이 급변해 수출 대금 환산액이 줄었습니다. 대비가 없으면 {n(loss0)}억 손실입니다.', { if: 'saved>0', t: '환율 고정 덕에 실제 손실은 {n(loss)}억, 막은 금액은 {n(saved)}억입니다.' }],
      choices: [
        { t: '손실을 감수한다', s: '손실 {n(loss)}억', r: '환차손을 반영했습니다.', bad: true, fx: [sp('loss', 'sga')] },
        { t: '수출 단가를 재협상한다', s: '성공하면 손실 40%만', p: 0.5, pl: '성공 확률', y: { r: '바이어가 단가 조정에 응했습니다.', fx: [sp('loss*0.4', 'sga')] }, n: { r: '바이어가 거절했습니다.', bad: true, fx: [sp('loss*1.2', 'sga'), add('st.custTrust', -0.02, 0.5, 1.5)] } }] } },

  { id: 'ev_talent', name: '핵심 인력 이탈', major: true, bad: true, h: '0.07*(f.retain?0.3:1)*(st.morale<55?2:1)', cond: 'st.morale < 80 || yr >= 2', cool: 30,
    fore: '핵심 인력 이직 소문',
    prep: [{ id: 'p_retain', t: '성과급 제도를 만든다', s: '0.5억 · 48주 · 위험 −70%', cond: '!f.retain', r: '성과급 제도를 도입했습니다.', fx: [sp(0.5, 'sga'), flag('retain', 48), add('st.morale', 4, 0, 100)] }],
    scene: { id: 'ev_talent', who: ['인사팀장', '🧑‍💼'], bg: '📨',
      lines: ['대표님, 개발 핵심 인력이 사직서를 냈습니다. 경쟁사로 간다는 소문입니다.', { if: 'f.retain', t: '성과급 제도 덕에 다른 인력들은 동요하지 않습니다.' }],
      choices: [
        { t: '급여를 올려 붙잡는다', s: '급여 +3% · 성공 확률 표시', p: 0.6, pl: '잔류 확률', y: { r: '잔류하기로 했습니다.', fx: [add('p.staff', 0.03, 0.8, 3), add('st.morale', 2, 0, 100)] }, n: { r: '끝내 떠났습니다. 기술 이전 우려로 분위기가 무겁습니다.', bad: true, fx: [add('p.staff', 0.03, 0.8, 3), add('st.tech', -0.05, 0.5, 3), add('st.morale', -4, 0, 100)] } },
        { t: '보내 주고 후임을 뽑는다', s: '1억 · 기술력 −4%', r: '인수인계를 마치고 후임을 뽑았습니다.', bad: true, fx: [sp(1, 'sga'), add('st.tech', -0.04, 0.5, 3)] }] } },

  { id: 'ev_order', name: '대형 주문', major: true, bad: false, h: 0.12, cond: 'st.reach >= 1.0', cool: 20,
    fore: '대형 유통사의 대량 주문 문의',
    prep: [{ id: 'p_night', t: '야간 근무를 준비한다', s: '0.8억 · 10주간 생산 능력 +12%', r: '야간 근무 체계를 마련했습니다.', fx: [sp(0.8, 'cogs'), mod('prodCap', 1.12, 10)] }],
    scene: { id: 'ev_order', who: ['영업이사', '🧑‍💼'], bg: '📦',
      vars: { room: 'Math.round((1-util)*100)', add: 'Math.round(rev1*0.075*6*10)/10' },
      lines: ['대표님, 대형 유통사가 6주 동안 평소보다 30% 더 사겠다고 합니다. 매출로 약 {n(add)}억입니다.', '공장 여유는 {n(room)}%입니다. 여유가 모자라면 놓치는 물량이 생깁니다.'],
      choices: [
        { t: '전량 수락한다 (외상 90일 조건)', s: '6주간 판매 +30% · 받을 돈이 늘어남', r: '전량 수락했습니다. 공장이 바빠집니다.', fx: [mod('demand', 1.30, 6), mod('arSlow', 1.25, 12)] },
        { t: '단가를 높여 일부만 받는다', s: '6주간 판매 +15% · 판로 +2%', r: '일부만 받기로 했습니다.', fx: [mod('demand', 1.15, 6), add('st.reach', 0.02, 0.5, 4)] },
        { t: '거절한다', s: '변화 없음', r: '무리하지 않기로 했습니다.', fx: [] }] } },

  { id: 'ev_rate', name: '금리 인상', major: true, bad: true, h: 0.07, cond: 'debt > 20', cool: 36,
    fore: '기준금리 인상 가능성',
    prep: [{ id: 'p_fixed', t: '고정금리로 바꾼다', s: '0.6억 · 48주 · 영향 없음', cond: '!f.fixedRate', r: '고정금리로 바꿨습니다.', fx: [sp(0.6, 'sga'), flag('fixedRate', 48)] }],
    scene: { id: 'ev_rate', who: ['은행 지점장', '👨‍💼'], bg: '📈',
      vars: { more: 'Math.round(debt*0.01*10)/10' },
      lines: ['대표님, 기준금리가 올랐습니다. 우리 대출 금리도 1%p 오르면 연 이자가 {n(more)}억 늘어납니다.', { if: 'f.fixedRate', t: '다행히 고정금리라 영향이 없습니다. 막은 이자 연 {n(more)}억입니다.' }],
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
        { t: '비용을 줄이며 버틴다', s: '인건비 성격 지출 −3% (12주) · 사기 −3', bad: true, r: '허리띠를 졸라맵니다.', fx: [{ op: 'market', phase: 'bust' }, add('st.invTrust', -0.05, 0.5, 1.5), mod('payroll', 0.97, 12), add('st.morale', -3, 0, 100)] },
        { t: '투자 유치 일정을 미룬다', s: '변화 없음', bad: true, r: '시장이 풀릴 때까지 기다리기로 했습니다.', fx: [{ op: 'market', phase: 'bust' }, add('st.invTrust', -0.05, 0.5, 1.5)] }] } },

  { id: 'ev_union', name: '임금 협상 요구', major: true, bad: true, h: '0.06*(f.retain?0.4:1)', cond: 'yr >= 1', cool: 40,
    fore: '임금 인상 요구 움직임',
    prep: [{ id: 'p_bonus', t: '성과급 제도를 만든다', s: '0.5억 · 48주 · 위험 −60%', cond: '!f.retain', r: '성과급 제도를 도입했습니다.', fx: [sp(0.5, 'sga'), flag('retain', 48), add('st.morale', 4, 0, 100)] }],
    scene: { id: 'ev_union', who: ['노조 대표', '🧑‍🏭'], bg: '📣',
      lines: ['임금 6% 인상을 요구합니다. 받아들이지 않으면 일부 라인이 멈출 수 있습니다.'],
      choices: [
        { t: '요구를 수용한다', s: '인건비 +5% · 사기 +5', r: '합의했습니다. 분위기가 풀렸습니다.', fx: [add('p.staff', 0.05, 0.8, 3), add('st.morale', 5, 0, 100)] },
        { t: '3% 타협안을 낸다', s: '협상', p: 0.6, pl: '타결 확률', y: { r: '3%로 타결했습니다.', fx: [add('p.staff', 0.03, 0.8, 3), add('st.morale', 1, 0, 100)] }, n: { r: '협상이 결렬돼 이틀간 라인이 멈췄습니다.', bad: true, fx: [mod('prodCap', 0.75, 2), add('p.staff', 0.04, 0.8, 3), add('st.morale', -3, 0, 100)] } },
        { t: '거부한다', s: '3주간 생산 −40% 위험', bad: true, r: '거부하자 파업이 시작됐습니다.', fx: [mod('prodCap', 0.6, 3), add('st.morale', -8, 0, 100)] }] } },

  // ---- 예고 없이 끼는 작은 일
  { id: 'ev_logis', name: '물류 지연', major: false, bad: true, w: 2, cool: 20,
    scene: { id: 'ev_logis', who: ['물류팀장', '🚛'], bg: '🚢',
      vars: { prot: 'p.safetyWk >= 1' },
      lines: ['대표님, 항만 물류가 지연돼 원자재가 3주 늦게 들어옵니다.', { if: 'prot', t: '안전 재고가 있어 생산은 이어집니다.' }, { if: '!prot', t: '안전 재고가 없어 생산이 일부 멈출 수 있습니다.' }],
      choices: [
        { t: '항공 긴급 운송을 쓴다', s: '1.5억', c: 'cash >= 3', why: '현금이 모자랍니다', r: '긴급 운송으로 막았습니다.', fx: [sp(1.5, 'cogs')] },
        { t: '기다린다', s: '안전 재고 없으면 3주간 생산 −20%', r: '기다리기로 했습니다.', fx: [{ op: 'if', if: '!prot', then: [mod('prodCap', 0.8, 3)], else: [] }] }] } },
  { id: 'ev_machine', name: '설비 고장', major: false, bad: true, w: 'f.maint?0.3:2', cool: 20,
    scene: { id: 'ev_machine', who: ['공장장', '👷'], bg: '🔧',
      lines: ['대표님, 주력 라인이 멈췄습니다.', { if: 'f.maint', t: '정비를 강화해 둔 덕에 가벼운 고장입니다.' }],
      choices: [
        { t: '긴급 수리한다', s: '2억 · 1주 생산 −10%', r: '긴급 수리했습니다.', fx: [sp(2, 'cogs'), mod('prodCap', 0.9, 1)] },
        { t: '부품이 올 때까지 기다린다', s: '비용 없음 · 4주간 생산 −20%', bad: true, r: '라인 하나가 4주간 멈춥니다.', fx: [mod('prodCap', 0.8, 4)] }] } },
  { id: 'ev_gov', name: '정부 지원 사업', major: false, bad: false, w: 2, cond: 'st.tech >= 1.03', cool: 40,
    scene: { id: 'ev_gov', who: ['지원기관 담당자', '🏛️'], bg: '🏛️',
      lines: ['기술개발 지원 사업에 신청하실 수 있습니다. 서류 준비에 0.3억이 들고, 선정되면 지원금 3억입니다.'],
      choices: [
        { t: '신청한다', s: '0.3억', p: 0.55, pl: '선정 확률', y: { r: '선정됐습니다. 지원금이 들어옵니다.', fx: [sp(0.3, 'sga'), { op: 'gain', amt: 3 }] }, n: { r: '아쉽게 탈락했습니다.', bad: true, fx: [sp(0.3, 'sga')] } },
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
];

C.data = C.data || {};
C.data.events = events;
if (typeof module !== 'undefined') module.exports = C.data;
})(typeof window !== 'undefined' ? window : globalThis);
