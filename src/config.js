// 밸런스와 문구는 전부 여기서 조정한다.

// 같이 하기 서버 주소(wss://...). 비어 있으면 혼자 하기로만 돈다.
export const SERVER_URL = '';

// 채팅 대신 쓰는 정해진 말. 순서가 서버로 가는 번호다.
export const EMOTES = ['ㅋㅋㅋㅋ', '아 진짜', '참자 참자', '버튼 누르지 마', '같이 가요', '먼저 가세요', '집 어디예요', '포기할까'];

export const PLAYER = {
  speed: 6,
  jump: 9.4,
  gravity: 24,
  half: 0.38, // 충돌 박스 반폭
  height: 1.6,
};

export const CAMERA = { dist: 8.6, pitch: 0.36, height: 1.5, turn: 1.5, pitchMin: 0.08, pitchMax: 1.05 };

export const VITALS = {
  bpBase: 118,
  bpMax: 240,
  bpCalmPerSec: 4, // 가만두면 초당 내려가는 혈압
  bpDangerFrom: 170, // 이 위로는 혈압이 인내심을 갉아먹는다
  bpDangerDrain: 0.02,
  passiveDrain: 0.08, // 숨만 쉬어도 초당 깎이는 인내심
};

// 인내심 / 혈압 변동량
export const COST = {
  smokePerSec: 14,
  eatPerSec: 12,
  indulgeBpPerSec: 3,
  resistBpPerSec: 5.5, // 유혹을 참는 동안 오르는 혈압
  stareBpPerSec: 4.8, // 비뚤어진 것 근처에 있는 동안
  fixSign: { patience: 5, bp: 14 },
  fixTile: { patience: 3, bp: 10 },
  manhole: { patience: 5, bp: 20 },
  tileTrip: { patience: 0, bp: 5 },
  signalButton: { patience: 1, bp: 6 },
  jaywalk: { patience: 8, bp: 14 },
  carHit: { patience: 7, bp: 30 },
  pushPeople: { patience: 3, bp: 12 },
  claw: { patience: 2, bp: 9 },
  cat: { patience: 0, bp: 4 },
  phone: { patience: 3, bp: 10 },
  reset99: { patience: 6, bp: 30 },
  fall: { patience: 5, bp: 14 },
  mash: { patience: 2, bp: 15 },
  baited: { patience: 3, bp: 10 },
  popupDodge: { patience: 0, bp: 2 },
  ignoreBadge: 1,
  ignorePopup: 2,
  endured: 7, // 거슬리는 걸 하나 참고 지나갔을 때
  catReward: 12,
  pigeon: { patience: 4, bp: 18 },
  preacher: { patience: 6, bp: 16 },
  lawn: { patience: 5, bp: 8 },
  vending: { patience: 2, bp: 9 },
  drink: 5,
  cutIn: { patience: 2, bp: 14 },
  queueLeft: { patience: 4, bp: 12 },
  bread: 15,
};

export const TEMPT = { slow: 0.5, boost: 1.75, boostLinger: 1.5, drunkAfter: 1, drunkSec: 9 };

export const SIGNAL = { red: 18, green: 11, stuckSec: 5, perPress: 3, max: 45 };

export const SIGNS = { baseDeg: 3, perFix: 3.5, maxDeg: 38, reach: 3.4 };

export const CROWD = { speed: 1.35, pauseEvery: 4.5, pauseSec: 2.2 };

export const ELEVATOR = { stallAt: 14, total: 15, hold: 3, grace: 0.6, top: 12 };

export const SITE = { vanishDelay: 0.3, respawn: 2, killY: -5 };

export const PIGEON = { x: -65, z: -33.5, count: 36, away: 7 };

export const PREACHER = { x: -63, z: -20, speed: 5.2, talkSec: 5, giveUpSec: 22 };

export const QUEUE = { ahead: 5, stepSec: 3.4, cuts: 2 };

// 짧은 시간 연타 감지
export const MASH = { count: 9, windowMs: 1300, cooldown: 3, knockback: 9 };

export const ANNOY = { firstDelay: 14, minGap: 13, maxGap: 22, popupChance: 0.45, max: 2, badgeLife: 7, popupLife: 11, dodges: 5 };

export const PHONE_DELAY = 6; // 시작하고 몇 초 뒤 '알림 1'이 뜨는지

// 장소 이름은 결과 화면에만 나온다. 플레이 중에는 알려주지 않는다.
export const PLACES = ['정류장', '횡단보도', '큰길', '먹자골목', '공사장', '좁은 골목', '집 앞', '엘리베이터', '옥상', '공원', '시장', '지하철역 광장'];

export const BADGES = [
  '부재중 전화 1통',
  '읽지 않은 메시지 1',
  '업데이트 1개 남음',
  '누군가 내 글을 봤습니다',
  '장바구니에 1개 남음',
  '회사 단톡방에서 나를 불렀습니다',
];

export const POPUPS = [
  { title: '잠깐만요', body: '지금 집에 가면 후회합니다. 이유는 없습니다.', cta: '확인' },
  { title: '인내심 무료 충전', body: '버튼을 누르면 인내심이 채워질 것 같은 기분이 듭니다.', cta: '충전하기' },
  { title: '설문 1/48', body: '이 팝업이 얼마나 거슬리시나요?', cta: '매우 거슬림' },
  { title: '쿠키 안내', body: '이 게임은 쿠키를 쓰지 않습니다. 그래도 물어봅니다.', cta: '동의' },
  { title: '거의 다 됐습니다', body: '무엇이 다 됐는지는 알려드리지 않습니다.', cta: '알겠음' },
];

export const FAKE_WARNINGS = [
  { title: '문 열림 지연', body: '스페이스바를 눌러 문을 여세요', touch: '점프 버튼을 눌러 문을 여세요' },
  { title: '정원 초과', body: '한 걸음 뒤로 물러나 주세요' },
  { title: '응답 없음', body: 'W 키를 눌러 엘리베이터를 깨우세요', touch: '조이스틱을 밀어 엘리베이터를 깨우세요' },
];
