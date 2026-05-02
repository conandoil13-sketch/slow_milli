export const gameConfig = {
  projectName: "kidmilli-traffic-game",
  catchphrase: "키드밀리 자꾸 차가 밀리",
  audioEnabled: false,
  hapticsEnabled: true,
  notes: [
    "kdmilli-face.png 부재 시 원형 MILLI 스티커 fallback 사용",
    "정적 사이트 기준으로 GitHub Pages 배포 가능해야 함",
  ],
};

export const routeOptions = [
  {
    id: "main-road",
    label: "큰길로 간다",
    outcomes: [
      { weight: 15, minutes: -2 },
      { weight: 25, minutes: 0 },
      { weight: 40, minutes: 2 },
      { weight: 20, minutes: 4 },
    ],
    flavor: {
      success: ["큰길이 의외로 뚫렸습니다", "신호가 한 번에 풀렸습니다"],
      failure: ["교차로에서 차가 밀립니다", "앞차가 계속 브레이크를 밟습니다"],
    },
  },
  {
    id: "overpass",
    label: "순환고가도로를 탄다",
    outcomes: [
      { weight: 15, minutes: -5 },
      { weight: 15, minutes: -2 },
      { weight: 30, minutes: 4 },
      { weight: 40, minutes: 7 },
    ],
    flavor: {
      success: ["고가도로가 뻥 뚫렸습니다", "진출로까지 한 번에 갑니다"],
      failure: ["진출로부터 막힙니다", "고가 위에서 갇혔습니다"],
    },
  },
  {
    id: "alley",
    label: "골목길로 빠진다",
    outcomes: [
      { weight: 10, minutes: -8 },
      { weight: 10, minutes: -4 },
      { weight: 15, minutes: 0 },
      { weight: 35, minutes: 5 },
      { weight: 30, minutes: 10 },
    ],
    flavor: {
      success: ["아무도 모르는 길이 열렸습니다", "신호 없이 빠져나왔습니다"],
      failure: ["막다른 골목입니다", "쓰레기차 뒤에 섰습니다", "양방향 통행이 아닙니다"],
    },
  },
];

export const resultMessages = {
  success: [
    "차는 밀렸지만 출연은 안 밀림",
    "프로듀서보다 먼저 도착",
    "목걸이 받을 시간은 있음",
    "플로우는 살아있습니다",
  ],
  failure: [
    "오늘도 차가 밀리",
    "녹화는 시작됐고 차는 아직도 밀림",
    "키드밀리 자꾸 차가 밀리",
    "제작진 전화 5통",
  ],
  special: [
    "내비: 1분 뒤 도착 / 현실: 야차의 세계행",
    "아직 도로 위입니다",
    "차가 밀리다 못해 세계관이 바뀜",
  ],
};
