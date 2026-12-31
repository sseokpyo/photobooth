// ─────────────────────────────────────────────────────────────
//  뾰토이즘 설정 파일
//  이 파일만 고치면 문구·색·프레임·스티커를 바꿀 수 있습니다.
//  고친 뒤 저장하고 브라우저에서 새로고침(F5) 하세요.
// ─────────────────────────────────────────────────────────────
window.BOOTH = {
  appTitle: '뾰토이즘',                 // 브라우저 탭 제목
  headline: '뾰토이즘',                 // 첫 화면 이름 (\n = 줄바꿈)
  footerText: '뾰토이즘',               // 사진 위쪽 가운데에 들어갈 문구. 프레임에 text 가 있으면 그것을 씁니다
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

  // 프레임 묶음. from~to(월-일) 사이에는 '추천'에 먼저 나옵니다.
  themeGroups: [
    { id: 'basic',  name: '기본' },
    { id: 'year',   name: '새해',   from: '12-26', to: '02-20' },
    { id: 'spring', name: '봄',     from: '02-21', to: '05-31' },
    { id: 'summer', name: '여름',   from: '06-01', to: '08-31' },
    { id: 'autumn', name: '가을',   from: '09-01', to: '11-10' },
    { id: 'winter', name: '겨울',   from: '11-11', to: '12-31' },
    { id: 'party',  name: '기념일' },
  ],
  // 프레임. bg = 바탕색, ink = 글자색, decor = 장식(frames.js), text = 사진 위 문구({year}는 새해 숫자로 바뀝니다)
  themes: [
    { id: 'white',    group: 'basic',  name: '화이트',   bg: '#ffffff', ink: '#111111', decor: 'none' },
    { id: 'black',    group: 'basic',  name: '블랙',     bg: '#0e0e0e', ink: '#ffffff', decor: 'none' },
    { id: 'cream',    group: 'basic',  name: '크림',     bg: '#f3ead9', ink: '#5b4632', decor: 'none' },
    { id: 'pink',     group: 'basic',  name: '핑크',     bg: '#f8cfd9', ink: '#8a2f4c', decor: 'none' },
    { id: 'sky',      group: 'basic',  name: '하늘',     bg: '#c9e0f4', ink: '#234a6e', decor: 'none' },
    { id: 'lavender', group: 'basic',  name: '라벤더',   bg: '#d8cff0', ink: '#4a3a78', decor: 'none' },
    { id: 'check',    group: 'basic',  name: '체크',     bg: '#fff3f5', ink: '#8a2f4c', decor: 'check' },
    { id: 'grid',     group: 'basic',  name: '모눈',     bg: '#fbfcfe', ink: '#2b4a6b', decor: 'grid' },
    { id: 'film',     group: 'basic',  name: '필름',     bg: '#15130f', ink: '#f2b84b', decor: 'film' },

    { id: 'sunrise',  group: 'year',   name: '해돋이',   bg: '#fdebd3', ink: '#7a1f1f', decor: 'sunrise', text: 'Happy New Year' },
    { id: 'pouch',    group: 'year',   name: '복주머니', bg: '#f7dfe0', ink: '#a3182f', decor: 'pouch',   text: '새해 복 많이 받으세요' },
    { id: 'gold',     group: 'year',   name: '골드',     bg: '#14131a', ink: '#f2d58f', decor: 'gold',    text: 'Hello {year}' },
    { id: 'sheep',    group: 'year',   name: '아기 양',  bg: '#cfe6f5', ink: '#24506e', decor: 'sheep',   text: 'Hello {year}' },

    { id: 'blossom',  group: 'spring', name: '벚꽃',     bg: '#f6d5de', ink: '#9b3557', decor: 'blossom', text: 'Spring Day' },
    { id: 'tulip',    group: 'spring', name: '튤립',     bg: '#fbf4e2', ink: '#3f6b45', decor: 'tulip',   text: 'Hello Spring' },

    { id: 'sea',      group: 'summer', name: '바다',     bg: '#d8f0f7', ink: '#0d3f63', decor: 'sea',     text: 'Summer Vacation' },
    { id: 'melon',    group: 'summer', name: '수박',     bg: '#d5efcf', ink: '#1f6338', decor: 'melon',   text: 'Hello Summer' },
    { id: 'lemon',    group: 'summer', name: '레몬',     bg: '#fff6cc', ink: '#6b5a10', decor: 'lemon',   text: 'Fresh Day' },

    { id: 'maple',    group: 'autumn', name: '단풍',     bg: '#f5e6cf', ink: '#7a3417', decor: 'maple',   text: 'Autumn Day' },
    { id: 'halloween',group: 'autumn', name: '할로윈',   bg: '#4b2a63', ink: '#ffd9a0', decor: 'halloween', text: 'Happy Halloween' },

    { id: 'ribbon',   group: 'winter', name: '리본',     bg: '#f6f2ea', ink: '#8c0f1b', decor: 'ribbon',  text: 'Merry Christmas' },
    { id: 'tree',     group: 'winter', name: '트리',     bg: '#123c2e', ink: '#f7ecd2', decor: 'tree',    text: 'Merry Christmas' },
    { id: 'snow',     group: 'winter', name: '눈송이',   bg: '#9db6cc', ink: '#ffffff', decor: 'snow',    text: 'Winter Day' },
    { id: 'cherry',   group: 'winter', name: '체리',     bg: '#b0121f', ink: '#fff1dc', decor: 'holly',   text: 'Merry Christmas' },
    { id: 'tartan',   group: 'winter', name: '타탄',     bg: '#1d4336', ink: '#fff3dc', decor: 'tartan',  text: 'Merry Christmas' },
    { id: 'stripe',   group: 'winter', name: '줄무늬',   bg: '#fffdf8', ink: '#b0121f', decor: 'stripe',  text: 'Merry Christmas' },

    { id: 'birthday', group: 'party',  name: '생일',     bg: '#fff8ec', ink: '#b2456a', decor: 'birthday', text: 'Happy Birthday' },
    { id: 'hearts',   group: 'party',  name: '하트',     bg: '#ffe3e9', ink: '#b3234a', decor: 'hearts',  text: 'With Love' },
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
