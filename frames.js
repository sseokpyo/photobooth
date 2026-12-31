// 프레임 장식 그림. 한눈에 보려면 docs/frames.svg 를 여세요. (Figma 에 끌어다 놓으면 도형으로 열립니다)
// 그림(art)은 가운데가 0,0 이고 대략 100×100 크기입니다. d = 선, f = 채움색, s = 테두리색, n = 테두리 굵기, r = 회전(도)
window.FRAMES = (() => {
  const dot = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`;
  const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
  const spin = (count, part) => Array.from({ length: count }, (_, i) => ({ ...part, r: i * 360 / count }));
  const HEART = 'M0 42C-72-4-46-50-20-44-8-42 0-32 0-24 0-32 8-42 20-44 46-50 72-4 0 42Z';
  const STAR = 'M0-50C4-12 12-4 50 0 12 4 4 12 0 50-4 12-12 4-50 0-12-4-4-12 0-50Z';
  const MAPLE = 'M0-50L10-30 24-38 20-14 36-26 40-16 52-16 42 0 46 8 20 22 22 32 2 28 3 54H-3L-2 28-22 32-20 22-46 8-42 0-52-16-40-16-36-26-20-14-24-38-10-30Z';
  const BALLOON = 'M0-48C26-48 36-28 34-10 32 10 14 26 0 32-14 26-32 10-34-10-36-28-26-48 0-48Z';
  const balloon = (f, shine) => [{ d: 'M0 34C-8 52 8 62 0 84', s: '#00000040', n: 2.5 }, { d: BALLOON, f }, { d: 'M-6 38L0 30 6 38Z', f }, { d: 'M-20-14C-20-26-14-34-6-37', s: shine, n: 5 }];
  const tulip = (f, dark) => [{ d: 'M0 0V62', s: '#4f8a56', n: 6 }, { d: 'M0 60C-26 52-30 30-28 16-12 24-2 40 0 60ZM0 60C24 54 30 36 28 22 12 28 2 44 0 60Z', f: '#5f9d63' },
    { d: 'M-26-38C-14-34-8-28 0-44 8-28 14-34 26-38 34-8 22 8 0 8-22 8-34-8-26-38Z', f }, { d: 'M0-44C12-26 12-6 0 8-12-6-12-26 0-44Z', f: dark }];

  const art = {
    heart: [{ d: HEART, f: '#e8476a' }, { d: 'M-34-12C-34-24-28-30-20-31', s: '#ffffffb0', n: 6 }],
    heartRed: [{ d: HEART, f: '#d3263f' }, { d: 'M-34-12C-34-24-28-30-20-31', s: '#ffffff90', n: 6 }],
    heartMini: [{ d: HEART, f: '#f7a9bb' }],
    star: [{ d: STAR, f: '#f2c14e' }],
    starWhite: [{ d: STAR, f: '#fff8e6' }],
    sun: [{ d: dot(0, 0, 50), f: '#e5432d' }],
    pouch: [
      { d: 'M-30-36C-20-42-12-30 0-38 12-30 20-42 30-36L16-12H-16Z', f: '#e8b54a' },
      { d: 'M-18-12C-62 6-60 54 0 54S62 6 18-12Z', f: '#d9304a' }, { d: 'M-22-16H22V-6H-22Z', f: '#f3cf72' },
      { d: dot(0, 22, 17), f: '#f3cf72' }, { d: box(-5.5, 16.5, 11, 11), f: '#d9304a' },
      { d: 'M18-10C30-8 34 2 30 12', s: '#f3cf72', n: 4 }, { d: 'M25 12H35L37 34H23Z', f: '#f3cf72' }],
    sheep: [
      { d: 'M-16 26V46M-4 30V48M14 30V48M26 26V46', s: '#4a3b3b', n: 7 },
      { d: dot(-24, 6, 19) + dot(-10, -14, 21) + dot(14, -16, 21) + dot(32, 2, 19) + dot(20, 20, 18) + dot(-6, 20, 20) + dot(4, 0, 26), f: '#fffaf1' },
      { d: dot(-52, -16, 10, 6) + dot(-22, -20, 10, 6), f: '#4a3b3b' }, { d: dot(-37, -8, 15, 19), f: '#4a3b3b' },
      { d: dot(-43, -9, 2.6) + dot(-31, -9, 2.6), f: '#fff' }, { d: dot(-44, -27, 9) + dot(-32, -30, 10), f: '#fffaf1' },
      { d: 'M-50 10C-40 18-28 16-20 8L-18 16C-28 26-42 26-52 18Z', f: '#d9304a' }],
    blossom: [...spin(5, { d: 'M0 2C-30-14-26-46-10-50L0-41 10-50C26-46 30-14 0 2Z', f: '#fbb9cb' }), ...spin(5, { d: 'M0-6V-22', s: '#e2718f', n: 2.5 }), { d: dot(0, 0, 7), f: '#e2718f' }],
    blossomPale: [...spin(5, { d: 'M0 2C-30-14-26-46-10-50L0-41 10-50C26-46 30-14 0 2Z', f: '#fff3f6' }), ...spin(5, { d: 'M0-6V-20', s: '#f08fa9', n: 2.5 }), { d: dot(0, 0, 7), f: '#f08fa9' }],
    petal: [{ d: 'M0 46C-34 18-28-28-10-46L0-32 10-46C28-28 34 18 0 46Z', f: '#fbb9cb' }],
    tulipRed: tulip('#e8536b', '#f27d8d'), tulipYellow: tulip('#f3bd3f', '#f9d576'), tulipPink: tulip('#f29bb7', '#f9bfd0'),
    ring: [{ d: dot(0, 0, 36), s: '#fffdf6', n: 26 }, ...spin(4, { d: 'M-14-33.2A36 36 0 0 1 14-33.2', s: '#ef5a4c', n: 26 })],
    starfish: [{ d: 'M0-46C8-46 9-18 16-14 24-12 46-20 48-12 48-4 26 6 23 13 22 22 36 42 29 47 21 50 8 32 0 32-8 32-21 50-29 47-36 42-22 22-23 13-26 6-48-4-48-12-46-20-24-12-16-14-9-18-8-46 0-46Z', f: '#f7a35c' },
      { d: dot(0, -26, 3) + dot(0, -8, 3) + dot(22, -4, 3) + dot(-22, -4, 3) + dot(13, 24, 3) + dot(-13, 24, 3), f: '#fff0d6' }],
    melon: [{ d: 'M-54-20H54C54 14 30 42 0 42S-54 14-54-20Z', f: '#2f8f4e' }, { d: 'M-47-20H47C47 10 26 34 0 34S-47 10-47-20Z', f: '#eaf6d8' }, { d: 'M-41-20H41C41 6 23 28 0 28S-41 6-41-20Z', f: '#ee4f5a' },
      { d: dot(-22, -8, 2.6, 4.4) + dot(0, -8, 2.6, 4.4) + dot(22, -8, 2.6, 4.4) + dot(-11, 8, 2.6, 4.4) + dot(11, 8, 2.6, 4.4), f: '#3a1f24' }],
    lemon: [{ d: 'M34-34C44-52 62-50 66-46 58-32 46-28 34-34Z', f: '#5da35a' }, { d: 'M-50 26C-40-20-10-46 26-38 32-42 40-40 42-34 44-28 42-24 38-22 40 14 10 42-34 36-40 42-50 40-52 34-53 31-52 28-50 26Z', f: '#ffd23f' }, { d: 'M-26 6C-18-10-6-20 8-24', s: '#fff1a8', n: 6 }],
    slice: [{ d: dot(0, 0, 46), f: '#ffd23f' }, { d: dot(0, 0, 39), f: '#fffbe3' }, ...spin(8, { d: 'M0-5L-11-31C-6-36 6-36 11-31Z', f: '#ffdf6b' })],
    maple: [{ d: MAPLE, f: '#cf4a26', s: '#cf4a26', n: 4 }, { d: 'M0 44V-26M0 20L-30-6M0 20L30-6', s: '#f0a06a', n: 2.5 }],
    mapleGold: [{ d: MAPLE, f: '#e79a2b', s: '#e79a2b', n: 4 }, { d: 'M0 44V-26M0 20L-30-6M0 20L30-6', s: '#fbd58d', n: 2.5 }],
    ginkgo: [{ d: 'M0 14V52', s: '#c99a1e', n: 5 }, { d: 'M0 26C-8 8-26 0-52-8-46-38-18-50-3-40L0-20 3-40C18-50 46-38 52-8 26 0 8 8 0 26Z', f: '#f4c93b' }, { d: 'M0 18L-30-20M0 18L30-20M0 18L-14-30M0 18L14-30', s: '#dba92a', n: 2 }],
    pumpkin: [{ d: 'M-4-26C-6-38 0-46 10-48L14-40C8-38 6-32 6-26Z', f: '#5d7f3a' }, { d: dot(-26, 8, 24, 32) + dot(26, 8, 24, 32), f: '#e56f14' }, { d: dot(0, 8, 24, 35), f: '#f58a22' },
      { d: 'M-26-2L-16-14-8-2ZM26-2L16-14 8-2ZM-30 12L-18 16-12 10-4 17 4 17 12 10 18 16 30 12C24 32 10 34 0 34S-24 32-30 12Z', f: '#2b1530' }],
    ghost: [{ d: 'M-34 48V-10C-34-34-18-48 0-48S34-34 34-10V48L22 37 11 48 0 37-11 48-22 37Z', f: '#fdfbff' }, { d: dot(-12, -12, 5, 7) + dot(12, -12, 5, 7) + dot(0, 6, 6, 8), f: '#2b1530' }, { d: dot(-22, 0, 5, 3) + dot(22, 0, 5, 3), f: '#f7b6c6' }],
    bat: [{ d: 'M0-8L5-18 10-9C20-22 36-22 56-16 46-8 44 2 44 12 34 4 26 6 20 14 14 8 6 10 0 20-6 10-14 8-20 14-26 6-34 4-44 12-44 2-46-8-56-16-36-22-20-22-10-9L-5-18Z', f: '#0e0614' }],
    cake: [{ d: 'M-22-18V-38M0-18V-42M22-18V-38', s: '#7fb7e6', n: 6 }, { d: 'M-22-58C-14-48-16-40-22-40S-30-48-22-58ZM0-62C8-52 6-44 0-44S-8-52 0-62ZM22-58C30-48 28-40 22-40S14-48 22-58Z', f: '#ffb52e' },
      { d: 'M-42-18H42V44H-42Z', f: '#f7c98f' }, { d: 'M-42 14H42V24H-42Z', f: '#fff6ea' }, { d: 'M-46-22H46V-6C46 8 32 8 30-2 28 10 14 10 12 0 10 12-8 12-10 0-12 10-28 10-30-2-32 8-46 8-46-6Z', f: '#ff9db5' },
      { d: dot(-24, -13, 2.5) + dot(-4, -12, 2.5) + dot(16, -13, 2.5) + dot(34, -12, 2.5), f: '#fff' }, { d: 'M-56 44H56C54 52 46 54 40 54H-40C-46 54-54 52-56 44Z', f: '#fffdf8' }],
    balloonPink: balloon('#ff8fab', '#ffffffa0'), balloonBlue: balloon('#7fb7e6', '#ffffffa0'), balloonYellow: balloon('#ffce54', '#ffffffa0'),
  };

  const at = (name, x, y, k = 1, turn = 0) => ({ art: name, x, y, k, turn });
  const range = (from, to, step) => { const out = []; for (let v = from; v < to; v += step) out.push(v); return out; };
  // 용지 끝에서 끝까지 이어지는 물결·능선. 높이는 아래에서부터 잽니다.
  const wave = (w, h, high, size, tall, shift, f) => ({ f, d: `M0 ${h}V${h - high}` + range(-shift, w, size).map(x => `C${x + size * 0.3} ${h - high - tall} ${x + size * 0.7} ${h - high + tall} ${x + size} ${h - high}`).join('') + `V${h}Z` });
  // 여백에만 뿌리는 색종이. 늘 같은 자리에 놓이고, 문구와 날짜 자리는 비웁니다.
  const confetti = (w, h, l, colors) => {
    let seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = [], unit = Math.max(1, l.side / 30);
    for (let i = 0; i < 400 && out.length < 110; i++) {
      const x = rnd() * w, y = rnd() * h, inTop = y < l.top - 8, inBottom = y > h - l.bottom + 8;
      if (!inTop && !inBottom && x > l.side - 6 && x < w - l.side + 6) continue;
      if ((inTop && Math.abs(x - w / 2) < 160 * unit) || (inBottom && x < 190 * unit)) continue;
      out.push({ d: i % 3 ? box(-6, -3, 12, 6) : dot(0, 0, 4.4), f: colors[i % colors.length], x, y, turn: rnd() * 180, k: unit * (0.7 + rnd() * 0.5) });
    }
    return out;
  };

  // 바탕 무늬: 사진 뒤에 깔립니다.
  const back = {
    check: (w, h) => [{ f: '#f3a9bd', d: range(0, h, 40).map((y, r) => range(r % 2 ? 40 : 0, w, 80).map(x => box(x, y, 40, 40)).join('')).join('') }],
    grid: (w, h) => [{ s: '#b9cbe0', n: 2, d: range(15, w, 30).map(x => `M${x} 0V${h}`).join('') + range(15, h, 30).map(y => `M0 ${y}H${w}`).join('') }],
    film: (w, h, l) => [{ f: '#f4f1ea', d: range(14, h - 20, 34).map(y => [l.side * 0.24, w - l.side * 0.76].map(x => box(x, y, l.side * 0.52, 18)).join('')).join('') }],
    gold: (w, h, l) => confetti(w, h, l, ['#f2c14e', '#fff1c9', '#c98f2c', '#e8d6a4']),
    birthday: (w, h, l) => confetti(w, h, l, ['#ff8fab', '#7fb7e6', '#ffce54', '#8fd3a8']),
  };
  // 모서리 장식: 사진 가장자리를 살짝 덮습니다. u = 용지 크기에 따른 배율
  const front = {
    hearts: (w, h, l, u) => [at('heart', w - 62 * u, h - 74 * u, 1.05 * u, 14), at('heartMini', w - 132 * u, h - 40 * u, 0.5 * u, -16), at('heart', 48 * u, 58 * u, 0.62 * u, -18), at('heartMini', 92 * u, 34 * u, 0.32 * u, 12), at('heartMini', w - 24 * u, h * 0.3, 0.42 * u, 18), at('heartMini', 20 * u, h * 0.66, 0.38 * u, -14)],
    sunrise: (w, h, l, u) => [at('sun', w - 150 * u, h - 74 * u, 1.55 * u), wave(w, h, 62 * u, 300 * u, 34 * u, 90 * u, '#f6b48e'), wave(w, h, 34 * u, 240 * u, 26 * u, 150 * u, '#f08f6c'), at('starWhite', 44 * u, 44 * u, 0.4 * u), at('star', w - 44 * u, 50 * u, 0.5 * u)],
    pouch: (w, h, l, u) => [at('pouch', w - 74 * u, h - 74 * u, 1.3 * u, 8), at('star', w - 158 * u, h - 44 * u, 0.34 * u), at('blossomPale', 48 * u, 56 * u, 0.78 * u, 10), at('star', 96 * u, 30 * u, 0.24 * u), at('star', w - 40 * u, 46 * u, 0.42 * u), at('blossomPale', w - 20 * u, h * 0.32, 0.4 * u, 30)],
    gold: (w, h, l, u) => [at('star', w - 62 * u, h - 66 * u, 1.15 * u), at('starWhite', w - 126 * u, h - 40 * u, 0.42 * u), at('star', 46 * u, 56 * u, 0.8 * u), at('starWhite', 92 * u, 28 * u, 0.3 * u), at('star', w - 24 * u, h * 0.31, 0.42 * u), at('starWhite', 22 * u, h * 0.7, 0.36 * u)],
    sheep: (w, h, l, u) => [wave(w, h, 34 * u, 260 * u, 18 * u, 60 * u, '#9ccf9a'), at('sheep', w - 88 * u, h - 74 * u, 1.35 * u), at('star', 46 * u, 48 * u, 0.5 * u), at('starWhite', w - 48 * u, 46 * u, 0.5 * u), at('starWhite', w - 22 * u, h * 0.3, 0.3 * u)],
    blossom: (w, h, l, u) => [at('blossom', w - 62 * u, h - 66 * u, 1.2 * u, 12), at('blossomPale', w - 136 * u, h - 42 * u, 0.68 * u, 40), at('blossomPale', w - 28 * u, h - 148 * u, 0.62 * u, -12), at('blossom', 46 * u, 54 * u, 0.86 * u, -8), at('blossomPale', 102 * u, 30 * u, 0.46 * u, 24),
      at('petal', w - 18 * u, h * 0.3, 0.26 * u, 40), at('petal', 18 * u, h * 0.52, 0.24 * u, -35), at('petal', w - 60 * u, 34 * u, 0.24 * u, 70), at('petal', w - 20 * u, h * 0.6, 0.2 * u, 110)],
    tulip: (w, h, l, u) => [at('tulipYellow', w - 176 * u, h - 52 * u, 0.78 * u, -4), at('tulipRed', w - 124 * u, h - 70 * u, 1.02 * u, 3), at('tulipPink', w - 72 * u, h - 56 * u, 0.86 * u, -5), at('tulipYellow', w - 28 * u, h - 66 * u, 0.96 * u, 7), at('heartMini', 44 * u, 44 * u, 0.4 * u, -14), at('heartMini', w - 44 * u, 44 * u, 0.4 * u, 14)],
    sea: (w, h, l, u) => [wave(w, h, 66 * u, 150 * u, 24 * u, 40 * u, '#8fd0e8'), wave(w, h, 40 * u, 170 * u, 24 * u, 110 * u, '#5bb3d9'), at('ring', w - 72 * u, h - 82 * u, 1.05 * u, 18), at('starfish', w - 158 * u, h - 38 * u, 0.52 * u, -14), at('starfish', 44 * u, 50 * u, 0.6 * u, 12)],
    melon: (w, h, l, u) => [at('melon', w - 74 * u, h - 62 * u, 1.3 * u, -16), at('melon', 54 * u, 50 * u, 0.74 * u, 18), at('melon', w - 26 * u, h * 0.31, 0.4 * u, -28)],
    lemon: (w, h, l, u) => [at('slice', w - 136 * u, h - 48 * u, 0.86 * u, 10), at('lemon', w - 64 * u, h - 74 * u, 1.15 * u, 6), at('lemon', 52 * u, 52 * u, 0.7 * u, -20), at('slice', w - 38 * u, 42 * u, 0.56 * u, 20)],
    maple: (w, h, l, u) => [at('ginkgo', w - 142 * u, h - 46 * u, 0.82 * u, -26), at('maple', w - 66 * u, h - 74 * u, 1.3 * u, 24), at('mapleGold', 48 * u, 56 * u, 0.82 * u, -22), at('maple', 100 * u, 30 * u, 0.4 * u, 30), at('ginkgo', w - 40 * u, 44 * u, 0.6 * u, 28), at('mapleGold', w - 22 * u, h * 0.31, 0.4 * u, 40)],
    halloween: (w, h, l, u) => [at('pumpkin', w - 72 * u, h - 66 * u, 1.3 * u, 4), at('ghost', w - 156 * u, h - 62 * u, 0.82 * u, -8), at('bat', 62 * u, 50 * u, 0.9 * u, -10), at('bat', w - 54 * u, 40 * u, 0.66 * u, 12), at('star', w - 20 * u, h * 0.3, 0.3 * u)],
    birthday: (w, h, l, u) => [at('cake', w - 78 * u, h - 70 * u, 1.28 * u), at('balloonBlue', 36 * u, 62 * u, 0.86 * u, -10), at('balloonPink', 84 * u, 48 * u, 0.7 * u, 8), at('balloonYellow', w - 44 * u, 54 * u, 0.8 * u, 8)],
  };
  // 글씨 뒤에 바탕색을 까는 무늬
  return { art, back, front, plate: new Set(['tartan', 'stripe', 'check', 'grid']) };
})();
