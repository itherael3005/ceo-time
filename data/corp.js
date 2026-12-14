// 상장 절차 5단계, 이사회 재신임, 주주총회 장면 글. 계산은 js/corp.js. 형식은 places.js 와 같다.
// {I.*} 는 상장 값(원·억), {b.*} 는 이사회 값. 효과 op: ipo(act) / board(d: 표 가산, promise) / sell.
(function (G) {
const C = G.CEO = G.CEO || {};
const add = (k, v, min, max) => ({ op: 'add', k, v, min, max });
const sp = (amt, to) => ({ op: 'spend', amt, to: to || 'sga' });
const ipo = (act, o) => Object.assign({ op: 'ipo', act }, o || {});
const board = (d, promise, kind) => ({ op: 'board', d, promise, kind });

const corp = [
  // ---------------------------------------------------------------- 상장 1/5
  { id: 'ipo_uw', label: '상장 추진 1/5 · 주관사', who: ['재무이사', '👩‍💼'], bg: '🏛️', vars: { I: 'ipv()' },
    lines: ['주관사 세 곳이 제안서를 냈습니다. 예상 공모가는 액면분할 후 {I.lo}~{I.hi}원 선입니다.', { if: 'f.ipoPitch', t: '수수료를 0.5%p 깎아 주겠다는 곳도 있습니다.' }],
    choices: [
      { t: '대형 증권사', s: '착수금 2억 · 수수료 3% · 기관 수요 많음 · 심사 서류 탄탄(통과 +8%p)', r: '계약서에 도장을 찍었습니다. 실사가 시작됩니다.', fx: [ipo('uw', { k: 'big' })] },
      { t: '중형 증권사', s: '착수금 1.5억 · 수수료 2.2% · 공모가 눈높이가 높음(+6%)', r: '계약서에 도장을 찍었습니다. 실사가 시작됩니다.', fx: [ipo('uw', { k: 'mid' })] },
      { t: '소형 증권사', s: '착수금 1억 · 수수료 1.5% · 기관 수요 적음 · 심사 서류 약함(−5%p)', r: '계약서에 도장을 찍었습니다. 실사가 시작됩니다.', fx: [ipo('uw', { k: 'small' })] }] },
  // ---------------------------------------------------------------- 상장 2/5
  { id: 'ipo_review', label: '상장 추진 2/5 · 예비심사', who: ['거래소 심사역', '🧑‍⚖️'], bg: '📑', vars: { I: 'ipv()' },
    lines: ['예비심사 서류를 받았습니다. 내부통제, 특수관계 거래, 실적이 이어질지를 봅니다.', { if: 'f.listingPrep', t: '준비팀이 서류를 잘 맞춰 왔네요.' }],
    choices: [
      { t: '지정감사 지적 사항부터 정리하고 청구한다', s: '1.5억', p: '0.82+I.bonus+(f.listingPrep?0.06:0)', pl: '통과 확률',
        y: { r: '통과입니다.', fx: [sp(1.5), ipo('pass')] }, n: { r: '보완 요구가 나왔습니다.', bad: true, fx: [sp(1.5), ipo('hold')] } },
      { t: '사외이사·상근감사를 먼저 갖춘다', s: '1억 · 통과하면 투자자 신뢰 오름', p: '0.72+I.bonus+(f.listingPrep?0.08:0)+(f.irHire?0.04:0)', pl: '통과 확률',
        y: { r: '통과입니다.', fx: [sp(1), add('st.invTrust', 0.03, 0.5, 1.5), ipo('pass')] }, n: { r: '보완 요구가 나왔습니다.', bad: true, fx: [sp(1), ipo('hold')] } },
      { t: '그대로 청구한다', s: '비용 없음', p: '0.6+I.bonus+(f.listingPrep?0.1:0)+(f.irHire?0.05:0)', pl: '통과 확률',
        y: { r: '통과입니다.', fx: [ipo('pass')] }, n: { r: '보완 요구가 나왔습니다.', bad: true, fx: [ipo('hold')] } }] },
  // ---------------------------------------------------------------- 상장 3/5
  { id: 'ipo_book', label: '상장 추진 3/5 · 수요예측', who: ['주관사 팀장', '👨‍💼'], bg: '📊', vars: { I: 'ipv()' },
    lines: ['수요예측 전 공모 규모는 약 {n(I.e0.O)}억입니다. 대표님 주식을 파는 구주 매출을 섞으면 통장에 돈이 생기지만 기관은 꺼립니다.'],
    choices: [
      { t: '전부 새 주식으로 (구주 매출 0%)', s: '회사로 약 {n(I.e0.cash)}억 · 내 지분 {n(I.stake)}% → {n(I.e0.stake)}%', r: '기관 주문 장부를 닫았습니다.', fx: [ipo('book', { old: 0 })] },
      { t: '구주 매출 20%', s: '회사 {n(I.e20.cash)}억 · 내 통장 {n(I.e20.me)}억 · 지분 → {n(I.e20.stake)}% · 수요 줄어듦', r: '기관 주문 장부를 닫았습니다.', fx: [ipo('book', { old: 0.2 })] },
      { t: '구주 매출 40%', s: '회사 {n(I.e40.cash)}억 · 내 통장 {n(I.e40.me)}억 · 지분 → {n(I.e40.stake)}% · 수요 크게 줄어듦', r: '기관 주문 장부를 닫았습니다.', fx: [ipo('book', { old: 0.4 })] }] },
  // ---------------------------------------------------------------- 상장 4/5
  { id: 'ipo_price', label: '상장 추진 4/5 · 공모가', who: ['주관사 팀장', '👨‍💼'], bg: '🧾', vars: { I: 'ipv()' },
    lines: ['기관 경쟁률 {I.demand}:1, 희망 밴드는 {I.lo}~{I.hi}원입니다.', { if: 'I.demand>=600', t: '밴드 위도 받아 줄 분위기입니다.' }, { if: 'I.demand<150', t: '하단도 버겁습니다.' }],
    choices: [
      { t: '밴드 위 {I.over}원', s: '공모 {n(I.eOver.O)}억 · 첫날 오를 여지 작음', c: 'I.demand>=500', why: '수요가 모자랍니다', r: '공모가를 확정했습니다. 일반 청약과 납입을 거쳐 다음 주 상장합니다.', fx: [ipo('price', { band: 'over' })] },
      { t: '상단 {I.hi}원', s: '공모 {n(I.eHi.O)}억', r: '공모가를 확정했습니다. 일반 청약과 납입을 거쳐 다음 주 상장합니다.', fx: [ipo('price', { band: 'hi' })] },
      { t: '하단 {I.lo}원', s: '공모 {n(I.eLo.O)}억 · 첫날 오를 여지 큼', r: '공모가를 확정했습니다. 일반 청약과 납입을 거쳐 다음 주 상장합니다.', fx: [ipo('price', { band: 'lo' })] }] },
  // ---------------------------------------------------------------- 상장 5/5
  { id: 'ipo_day', label: '상장 추진 5/5 · 상장일', who: ['거래소 관계자', '🔔'], bg: '📈', vars: { I: 'ipv()' },
    lines: [
      '청약과 납입이 끝났습니다. 오늘 상장합니다. 공모가 {I.px}원(경쟁률 {I.demand}:1).',
      { if: 'I.demand >= 500', t: '기관·일반 청약이 흥행해 첫날 시초가 기대가 큽니다.' },
      { if: 'I.demand >= 150 && I.demand < 500', t: '시장 분위기는 무난합니다. 장 시작 호가를 지켜봅니다.' },
      { if: 'I.demand < 150', t: '수요예측이 조용했던 만큼 첫날 변동성을 챙겨야 합니다.' },
    ],
    choices: [
      { t: '오후에 기관 대상 IR 간담회를 연다', s: '체력 −10 · 시초가에 조금 유리 · 투자자 신뢰 +3%', fx: [add('st.energy', -10, 0, 100), add('st.invTrust', 0.03, 0.5, 1.5), ipo('list', { bonus: 0.04 }), { op: 'later', id: 'ch_ipo_moment', weeks: 1 }] },
      { t: '임직원과 기념식을 연다', s: '사기 +4', fx: [add('st.morale', 4, 0, 100), ipo('list', { bonus: 0 }), { op: 'later', id: 'ch_ipo_moment', weeks: 1 }] },
      { t: '조용히 지나간다', s: '변화 없음', fx: [ipo('list', { bonus: 0 }), { op: 'later', id: 'ch_ipo_moment', weeks: 1 }] }] },

  // ---------------------------------------------------------------- 해마다: 이사회 재신임
  { id: 'board', label: '이사회 · 대표 재신임', who: ['이사회 의장', '🧑‍⚖️'], bg: '🪑', vars: { b: 'bdv()' },
    lines: ['재신임 표결입니다. 우리 쪽 {b.mine}·사외 {b.indep}·투자자 쪽 {b.inv}, 4표면 통과.', '1년 매출 {n(b.g)}%, 순이익 {n(b.ni4)}억, 사건·사고 {b.bad}건.', { if: 'b.pr', t: '{b.pr}.' }, '{b.mood}.'],
    choices: [
      { t: '내년 매출 15% 성장을 약속한다', s: '지금 표 모두 조금 유리 · 못 지키면 내년에 크게 불리', fx: [board({ all: 0.5 }, 'growth')] },
      { t: '구조조정안을 낸다', s: '인건비 −8% · 사기 −8 · 투자자 쪽 표 유리 · 내년 이익률 2%p 개선 약속', fx: [{ op: 'mul', k: 'p.staff', v: 0.92, min: 0.8 }, add('st.morale', -8, 0, 100), board({ inv: 0.9, indep: 0.3 }, 'margin')] },
      { t: '사외이사를 따로 만나 설득한다', s: '체력 −15 · 사외이사 표 유리', fx: [add('st.energy', -15, 0, 100), board({ indep: 1.0, inv: 0.2 })] }] },
  // 지분이 30% 밑으로 떨어지면
  { id: 'board_em', label: '긴급 이사회', who: ['투자자 쪽 이사', '🧑‍💼'], bg: '🪑', vars: { b: 'bdv()' },
    lines: ['지분이 {n(b.stake)}%로 내려가 긴급 이사회가 열렸습니다(우리 쪽 {b.mine}·사외 {b.indep}·투자자 쪽 {b.inv}). {b.mood}.'],
    choices: [
      { t: '실적 목표를 문서로 약속한다', s: '투자자 쪽 표 유리 · 내년 매출 15% 성장 약속', fx: [board({ inv: 0.8 }, 'growth', 'em')] },
      { t: '사외이사를 먼저 설득한다', s: '체력 −15 · 사외이사 표 유리', fx: [add('st.energy', -15, 0, 100), board({ indep: 1.0 }, null, 'em')] },
      { t: '정면으로 표결에 들어간다', s: '변화 없음', fx: [board({}, null, 'em')] }] },
  // 상장 뒤: 주주총회
  { id: 'agm', label: '주주총회 · 대표 재선임', who: ['주주총회 의장', '🎙️'], bg: '🏛️', vars: { b: 'bdv()', dv: 'Math.max(1, Math.round(min(cash*0.15, val*0.01)))' },
    lines: ['주총 대표 재선임 안건입니다. 내 지분 {n(b.stake)}%, 주가 {b.px}(공모가 대비 {b.pxp>=0?"+":""}{n(b.pxp)}%).', '1년 매출 {n(b.g)}%, 순이익 {n(b.ni4)}억. {b.mood}.'],
    choices: [
      { t: '배당을 늘린다', s: '현금 −{dv}억 · 주주 표 유리', fx: [{ op: 'dividend', amt: 'dv' }, board({ float: 0.6 })] },
      { t: '내년 매출 15% 성장을 약속한다', s: '표 조금 유리 · 못 지키면 내년에 불리', fx: [board({ all: 0.5 }, 'growth')] },
      { t: '실적으로만 설명한다', s: '변화 없음', fx: [board({})] }] },
];

C.data = C.data || {};
C.data.corp = corp;
if (typeof module !== 'undefined') module.exports = C.data;
})(typeof window !== 'undefined' ? window : globalThis);
