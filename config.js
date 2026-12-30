// ─────────────────────────────────────────────────────────────
//  뾰토이즘 설정 파일
//  이 파일만 고치면 문구·색·프레임·스티커를 바꿀 수 있습니다.
//  고친 뒤 저장하고 브라우저에서 새로고침(F5) 하세요.
// ─────────────────────────────────────────────────────────────
window.BOOTH = {
  appTitle: '뾰토이즘',                 // 브라우저 탭 제목
  headline: '뾰토이즘',                 // 첫 화면 이름 (\n = 줄바꿈)
  footerText: 'Merry Christmas',        // 사진 위쪽 가운데에 들어갈 문구
  showDate: true,                       // 사진 아래 날짜 표시
  shots: 8,                             // 촬영할 사진 수 (이 중에서 골라 담습니다)
  countdown: 5,                         // 촬영 간격(초): 3, 5, 10 중 하나
  mirror: true,                         // 카메라 좌우 반전(거울 모드)
  sound: true,                          // 카운트다운·셔터 소리
  fileName: 'photo',                    // 저장 파일 이름 앞부분

  // 컷 배치(px, 300px = 1인치). cols×rows = 골라 담을 사진 수, cellW/cellH = 사진 한 칸
  // gap = 칸 사이 간격, side = 옆 여백, top = 위 문구 영역, bottom = 아래 날짜 영역
  layouts: [
    { id: 'strip4', name: '세로 네 컷', cols: 1, rows: 4, cellW: 540, cellH: 395, gap: 10, side: 30, top: 84,  bottom: 106 },
    { id: 'grid4',  name: '네모 네 컷', cols: 2, rows: 2, cellW: 553, cellH: 780, gap: 14, side: 40, top: 104, bottom: 122 },
    { id: 'row4',   name: '가로 네 컷', cols: 4, rows: 1, cellW: 427, cellH: 460, gap: 10, side: 31, top: 64,  bottom: 76 },
  ],

  // 프레임. bg = 바탕색, ink = 글자색
  // decor = none(없음) | ribbon(리본) | tree(전구 트리) | snow(눈송이) | holly(호랑가시)
  //         tartan(체크) | stripe(줄무늬)
  themes: [
    { id: 'white',  name: '화이트',     bg: '#ffffff', ink: '#111111', decor: 'none' },
    { id: 'black',  name: '블랙',       bg: '#0e0e0e', ink: '#ffffff', decor: 'none' },
    { id: 'ribbon', name: '리본',       bg: '#f6f2ea', ink: '#8c0f1b', decor: 'ribbon' },
    { id: 'tree',   name: '트리',       bg: '#123c2e', ink: '#f7ecd2', decor: 'tree' },
    { id: 'snow',   name: '눈송이',     bg: '#9db6cc', ink: '#ffffff', decor: 'snow' },
    { id: 'cherry', name: '체리',       bg: '#b0121f', ink: '#fff1dc', decor: 'holly' },
    { id: 'tartan', name: '타탄',       bg: '#1d4336', ink: '#fff3dc', decor: 'tartan' },
    { id: 'stripe', name: '줄무늬',     bg: '#fffdf8', ink: '#b0121f', decor: 'stripe' },
  ],

  // 사진 보정. css 값은 CSS filter 문법입니다.
  filters: [
    { id: 'none',  name: '원본',   css: 'none' },
    { id: 'bright',name: '화사한', css: 'brightness(1.1) saturate(1.08) contrast(0.95)' },
    { id: 'warm',  name: '따뜻한', css: 'sepia(0.22) saturate(1.25) brightness(1.04)' },
    { id: 'cool',  name: '맑은',   css: 'hue-rotate(-8deg) saturate(0.9) brightness(1.07)' },
    { id: 'film',  name: '필름',   css: 'contrast(0.9) saturate(0.78) sepia(0.14) brightness(1.06)' },
    { id: 'mono',  name: '흑백',   css: 'grayscale(1) contrast(1.1)' },
  ],

  // 얼굴 보정. 손잡이 하나로 네 장의 보정 세기(0~100)를 함께 조절합니다.
  // retouchStart = 처음 세기(0 이면 보정 없이 시작), max = 세기가 100일 때 항목별 값(0~100)
  retouchStart: 30,
  retouch: [
    { id: 'skin',  name: '피부 결', max: 90 },
    { id: 'tone',  name: '피부 톤', max: 50 },
    { id: 'eye',   name: '눈 크기', max: 50 },
    { id: 'jaw',   name: '턱선',    max: 60 },
    { id: 'cheek', name: '볼',      max: 30 },
    { id: 'nose',  name: '코',      max: 30 },
  ],

  // 스티커. stickers.js 에 있는 이름을 적습니다. '😎' 같은 이모지를 그대로 적어도 됩니다.
  stickers: [
    'shades', 'bow', 'bunny', 'cherry', 'cat', 'fireheart', 'whisker', 'checker',      // 하트 선글라스, 왕리본, 토끼 귀, 체리, 고양이 귀, 불꽃 하트, 고양이 수염, 체커 하트
    'blush', 'flower', 'tiara', 'chrome', 'click', 'kkk', 'ppyo', 'lips',               // 볼터치, 스마일 꽃, 티아라, 크롬 별, 찰칵!, ㅋㅋㅋ, 뾰토이즘, 키스
    'butterfly', 'pixel', 'disco', 'bolt', 'gummy', 'milk', 'phone', 'sparkle',        // 나비, 픽셀 하트, 디스코볼, 번개, 곰젤리, 딸기우유, 폴더폰, 반짝이
  ],

  // 인터넷에서 내려받는 글꼴(어느 기기에서나 같은 모양). 쓰지 않으려면 '' 로 두세요.
  fontCss: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&family=Instrument+Serif&family=Jua&family=Nanum+Myeongjo:wght@700&family=Nanum+Pen+Script&display=swap',
  // 글자에 쓰는 글꼴과 색. weight = 굵기(400 보통, 700 굵게)
  fonts: [
    { name: '고딕',   weight: 700, css: 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif' },
    { name: '명조',   weight: 700, css: '"Nanum Myeongjo", NanumMyeongjo, Batang, serif' },
    { name: '손글씨', weight: 400, css: '"Nanum Pen Script", "휴먼편지체", cursive' },
    { name: '둥근',   weight: 400, css: 'Jua, "Malgun Gothic", sans-serif' },
  ],
  textColors: ['#ffffff', '#111111', '#b0121f', '#123c2e', '#e2b04a', '#f2a7b5'],
};
