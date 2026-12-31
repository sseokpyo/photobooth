'use strict';
// 문구·색·프레임·스티커는 config.js 에서 바꿉니다. 이 파일은 동작 코드입니다.
// 사진은 브라우저 안에서만 처리되며 어디로도 전송하지 않습니다.

const C = window.BOOTH;
const $ = id => document.getElementById(id);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');

const freshState = () => ({
  layout: C.layouts[0].id,
  theme: C.themes[0].id,
  filter: C.filters[0].id,
  footerText: null,   // 직접 적은 사진 위 문구. null 이면 프레임에 정해 둔 문구를 씁니다.
  showDate: C.showDate,
  photos: [],   // 고른 사진. { shot, pic, w, h, zoom, ox, oy }  pic.img = 얼굴을 보정한 그림
  level: C.retouchStart,   // 얼굴 보정 세기(0~100). 네 장에 똑같이 적용합니다.
  items: [],    // 스티커·글자. { type, value|img, x, y, size, rot, color, font }
});
let state = freshState();
let shots = [];     // 찍은 사진 전부
let scene = 'start';
let saved = true;
let selItem = -1, selSlot = -1, drag = null;

const byId = (list, id) => list.find(x => x.id === id) || list[0];
const layout = () => byId(C.layouts, state.layout);
const theme = () => byId(C.themes, state.theme);
const nextYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() > 9 ? 1 : 0); };   // 11월부터는 다가오는 해
const caption = (t = theme()) => state.footerText ?? (t.text ?? C.footerText).replace('{year}', nextYear());
const slotCount = (l = layout()) => l.cols * l.rows;
const picked = () => state.photos.filter(Boolean).length;
const wait = ms => new Promise(r => setTimeout(r, ms));
const newCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const phone = matchMedia('(max-width: 760px) and (orientation: portrait)');
const touch = matchMedia('(pointer: coarse)').matches;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const MAX_PHOTO = 1600;   // 사진 긴 변(px). 휴대폰 메모리가 모자라지 않게 줄입니다.
const fillRange = input => input.style.setProperty('--p', (input.value - input.min) / (input.max - input.min));   // 손잡이 왼쪽을 채웁니다.
const press = (box, test) => { for (const b of $(box).children) b.setAttribute('aria-pressed', !!test(b)); };

function makeButton(box, onclick, ...content) {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(...content);
  b.onclick = onclick;
  $(box).append(b);
  return b;
}

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

// ── 화면 넘기기 ─────────────────────────────────────────────
const enter = {
  start() {},
  choose() { $('toSelect').hidden = !shots.length; drawLayouts(); },
  shoot: startCamera,
  select() { $('previewHolder').append(canvas); buildContact(); syncPicks(); Retouch.load().catch(() => {}); },
  face: openFace,
  decorate() {
    $('editHolder').append(canvas);
    $('toast').classList.remove('on');
    history.length = 0;
    $('undo').disabled = true;
    buildThemes(); buildFilters(); sync();
    bakeFaces();
  },
  finish() { $('printHolder').prepend(canvas); saved = false; $('restart').textContent = '처음으로'; $('toClip').hidden = !canClip(); },
};
// 휴대폰의 뒤로 가기로도 앞 화면에 돌아가도록 화면마다 방문 기록을 남깁니다.
// move: push(앞으로) | replace(지금 기록을 바꿈) | none(뒤로 가기로 온 경우)
function go(name, move = 'push') {
  if (name === scene) move = 'none';
  const depth = window.history.state?.depth || 0;
  if (move === 'push') window.history.pushState({ scene: name, depth: depth + 1 }, '');
  if (move === 'replace') window.history.replaceState({ scene: name, depth }, '');
  if (scene === 'shoot') stopCamera();
  if (scene === 'face') closeFace();
  scene = name;
  selItem = selSlot = -1;
  $('loupe').hidden = true;
  document.body.dataset.scene = name;
  $('progress').style.setProperty('--step', ['start', 'choose', 'shoot', 'select', 'face', 'decorate', 'finish'].indexOf(name));
  for (const s of document.querySelectorAll('.scene')) s.hidden = s.id !== name;
  enter[name]();
  resize();
  if (name === 'finish') makeResult();
  $(name).querySelector('h1, h2, canvas')?.focus({ preventScroll: true });
}
window.history.replaceState({ scene: 'start', depth: 0 }, '');
window.addEventListener('popstate', e => {
  let name = e.state?.scene || 'start';
  if (name === 'select' && !shots.length) name = 'choose';
  if (['face', 'decorate', 'finish'].includes(name) && picked() < slotCount()) name = shots.length ? 'select' : 'choose';
  go(name, 'none');
});
for (const b of document.querySelectorAll('.back')) b.onclick = () => window.history.back();
window.addEventListener('beforeunload', e => { if (shots.length && !saved) e.preventDefault(); });

function fitInside(el, holder, w, h, max = Infinity) {
  const s = getComputedStyle(holder);
  const bw = holder.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  const bh = holder.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
  const k = Math.min(bw / w, bh / h, max);
  el.style.width = w * k + 'px';
  el.style.height = h * k + 'px';
}
function resize() {
  const l = layout();
  if (scene === 'choose') sizeLayouts();
  if (scene === 'shoot') (phone.matches ? $('finder') : $('shoot').querySelector('.rail')).prepend($('count'));
  if (scene === 'shoot') fitInside($('finder'), $('finderHolder'), l.cellW, l.cellH);
  if (scene === 'select') sizeContact();
  if (scene === 'face') fitInside($('faceView'), $('faceHolder'), l.cellW, l.cellH);
  if (['select', 'decorate', 'finish'].includes(scene)) {
    const { w, h } = pageSize();
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.style.setProperty('--print-w', w / 300 + 'in');
    fitInside(canvas, canvas.parentElement, w, h, 1);
    Object.assign($('result').style, { width: canvas.style.width, height: canvas.style.height });
    if (scene === 'finish') $('finish').style.setProperty('--photo-w', canvas.style.width);
    draw();
  }
}
window.addEventListener('resize', resize);

// ── 되돌리기 ────────────────────────────────────────────────
const history = [];
const copyState = () => ({
  ...state,
  photos: state.photos.map(p => p && { ...p }),
  items: state.items.map(i => ({ ...i })),
});
function remember(snapshot = copyState()) {
  history.push(snapshot);
  if (history.length > 50) history.shift();
  $('undo').disabled = false;
}
function undo() {
  if (!history.length) return;
  state = history.pop();
  selItem = selSlot = -1;
  $('undo').disabled = !history.length;
  sync();
}
$('undo').onclick = undo;

// ── 사진 용지 그리기 ────────────────────────────────────────
// 순서: 바탕(drawBack) → 사진 → 모서리 장식과 글씨(drawFront) → 스티커
function pageSize(l = layout()) {
  return {
    w: l.side * 2 + l.cols * l.cellW + (l.cols - 1) * l.gap,
    h: l.top + l.rows * l.cellH + (l.rows - 1) * l.gap + l.bottom,
  };
}
function slots(l = layout()) {
  return Array.from({ length: slotCount(l) }, (_, i) => ({
    x: l.side + (i % l.cols) * (l.cellW + l.gap),
    y: l.top + Math.floor(i / l.cols) * (l.cellH + l.gap),
    w: l.cellW, h: l.cellH,
  }));
}
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function place(g, x, y, scale, turn, paint) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, scale); paint(); g.restore();
}

const BOW = {
  tails: new Path2D('M0 4C-8 28-18 44-34 60L-20 60-14 70C-2 50 2 28 4 6ZM0 4C8 28 18 44 34 60L20 60 14 70C2 50-2 28-4 6Z'),
  loops: new Path2D('M0 0C-20-30-58-36-58-8-58 20-22 18 0 0ZM0 0C20-30 58-36 58-8 58 20 22 18 0 0Z'),
  folds: new Path2D('M-6-2C-22-14-40-16-46-8M6-2C22-14 40-16 46-8'),
};
const LEAF = new Path2D('M0 0C6-10 14-8 18-18 26-12 32-20 40-26 44-16 54-20 64-24 60-14 66-6 58 0 60 8 50 8 46 16 38 10 30 18 22 12 14 14 8 8 0 0Z');

function bow(g) {
  g.fillStyle = '#a51522'; g.fill(BOW.tails);
  g.fillStyle = '#c9202f'; g.fill(BOW.loops);
  g.strokeStyle = '#8c0f1b'; g.lineWidth = 2.5; g.lineCap = 'round'; g.stroke(BOW.folds);
  g.fillStyle = '#a51522'; g.beginPath(); g.roundRect(-9, -10, 18, 20, 6); g.fill();
}
function holly(g) {
  for (const [deg, color] of [[-24, '#0d4030'], [-128, '#14553f']])
    place(g, 0, 0, 1, deg * Math.PI / 180, () => { g.fillStyle = color; g.fill(LEAF); });
  g.fillStyle = '#fff1dc';
  for (const [x, y] of [[0, 4], [13, 10], [1, 18]]) circle(g, x, y, 9);
}
function snowflake(g) {
  g.strokeStyle = '#fff'; g.lineWidth = 5.5; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) place(g, 0, 0, 1, k * Math.PI / 3, () => {
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(100, 0);
    for (const s of [-1, 1]) { g.moveTo(50, 0); g.lineTo(74, 24 * s); g.moveTo(74, 0); g.lineTo(90, 16 * s); }
    g.stroke();
  });
}
function lightTree(g) {
  const colors = ['#f6d58a', '#fff6e0', '#e9b04c'], s = 27;
  g.shadowColor = '#ffcf7a'; g.shadowBlur = 10;
  for (let r = 0; r < 9; r++) for (let i = 0; i <= r; i++) {
    g.fillStyle = colors[(r * 2 + i) % 3];
    circle(g, (i - r / 2) * s, r * s * 0.9, s * 0.2);
  }
  g.fillStyle = '#f6d58a';
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 - Math.PI / 2, r = k % 2 ? 6 : 24;
    g.lineTo(Math.cos(a) * r, -s * 0.9 + Math.sin(a) * r);
  }
  g.fill();
}

// 바탕 무늬
const BACK = {
  tartan(g, w, h) {
    for (const [at, size, color, alpha] of [[-20, 28, '#a3202d', 0.5], [20, 3, '#f3dca4', 0.7], [34, 8, '#0b1c17', 0.4]]) {
      g.fillStyle = color; g.globalAlpha = alpha;
      for (let x = at; x < w; x += 76) g.fillRect(x, 0, size, h);
      for (let y = at; y < h; y += 76) g.fillRect(0, y, w, size);
    }
  },
  stripe(g, w, h, t) {
    g.fillStyle = t.ink;
    for (let x = 10; x < w; x += 40) g.fillRect(x, 0, 20, h);
  },
};
// 모서리 장식. 사진 가장자리를 살짝 덮습니다. u = 용지 크기에 따른 배율
const CORNER = {
  ribbon(g, w, h, l, u) {
    const y = h - l.bottom + 14 * u;
    g.fillStyle = '#c9202f';
    g.fillRect(0, y - 6 * u, w, 12 * u);
    place(g, w - 108 * u, y, 1.2 * u, 0, () => bow(g));
  },
  tree(g, w, h, l, u) { place(g, w - 122 * u, h - 292 * u, u, 0, () => lightTree(g)); },
  snow(g, w, h, l, u) {
    for (const [x, y, r, turn] of [[56 * u, 118 * u, 0.74, 0.1], [w - 80 * u, h - 118 * u, 0.98, 0.3], [w - 204 * u, h - 52 * u, 0.34, 0], [w - 34 * u, h * 0.276, 0.4, 0.2]])
      place(g, x, y, r * u, turn, () => snowflake(g));
  },
  holly(g, w, h, l, u) {
    place(g, 66 * u, 104 * u, 1.25 * u, 0.35, () => holly(g));
    place(g, w - 76 * u, h - 110 * u, 1.5 * u, 3.3, () => holly(g));
  },
};

// frames.js 의 그림을 그립니다.
const paths = new Map();
const pathOf = d => paths.get(d) || paths.set(d, new Path2D(d)).get(d);
function paintArt(g, list) {
  for (const o of list) place(g, o.x || 0, o.y || 0, o.k || 1, (o.turn || 0) * Math.PI / 180, () => {
    for (const p of o.art ? FRAMES.art[o.art] : [o]) {
      g.save();
      if (p.r) g.rotate(p.r * Math.PI / 180);
      if (p.f) { g.fillStyle = p.f; g.fill(pathOf(p.d)); }
      if (p.s) { g.strokeStyle = p.s; g.lineWidth = p.n; g.lineCap = p.n > 20 ? 'butt' : 'round'; g.lineJoin = 'round'; g.stroke(pathOf(p.d)); }
      g.restore();
    }
  });
}

function drawBack(g, l, t) {
  const { w, h } = pageSize(l);
  g.save();
  g.fillStyle = t.bg;
  g.fillRect(0, 0, w, h);
  BACK[t.decor]?.(g, w, h, t);
  if (FRAMES.back[t.decor]) paintArt(g, FRAMES.back[t.decor](w, h, l));
  g.restore();
}
function drawFront(g, l, t, text, showDate) {
  const { w, h } = pageSize(l);
  g.save();
  g.shadowColor = '#0005'; g.shadowBlur = 8;   // 밝은 사진 위에서도 장식이 보이게
  const u = w >= 1200 && h >= 1200 ? 1.6 : Math.min(1, h / 700), plate = FRAMES.plate.has(t.decor);
  CORNER[t.decor]?.(g, w, h, l, u);
  g.shadowColor = '#0000002e'; g.shadowBlur = 6;
  if (FRAMES.front[t.decor]) paintArt(g, FRAMES.front[t.decor](w, h, l, u));
  g.restore();

  const label = (str, x, y, font, align) => {
    needFont(font, str);
    g.font = font;
    g.textAlign = align; g.textBaseline = 'middle';
    const width = g.measureText(str).width, size = parseFloat(font.match(/([\d.]+)px/)[1]);
    if (plate) {                  // 무늬 위에서는 글씨 뒤에 바탕색을 깝니다.
      g.fillStyle = t.bg;
      g.fillRect(align === 'left' ? x - 12 : x - width / 2 - 18, y - size * 0.75, width + (align === 'left' ? 24 : 36), size * 1.5);
    }
    g.fillStyle = t.ink;
    g.fillText(str, x, y, w - l.side * 2);
  };
  g.save();
  if (text) {
    const size = l.top * 0.46;
    label(text, w / 2, l.top / 2, /[ㄱ-힣]/.test(text)
      ? `700 ${size * 0.78}px "Nanum Myeongjo", NanumMyeongjo, "나눔명조", Batang, serif`
      : `400 ${size}px "Instrument Serif", "Sitka Display", Georgia, serif`, 'center');
  }
  if (showDate) {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    const y = h - l.bottom * (t.decor === 'ribbon' ? 0.36 : 0.5), x = l.side + (plate ? 12 : 0);
    label(`${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`, x, y, `400 ${l.bottom * 0.2}px "Malgun Gothic", sans-serif`, 'left');
  }
  g.restore();
}

// 인터넷 글꼴은 처음 쓸 때 내려받고, 도착하면 다시 그립니다. 못 받으면 기기 글꼴로 그립니다.
const askedFonts = new Set();
function needFont(font, text) {
  const key = font.replace(/[\d.]+px/, '20px');
  if (askedFonts.has(key + text) || document.fonts.check(key, text)) return;
  askedFonts.add(key + text);
  document.fonts.load(key, text).then(list => { if (list.length) redrawAll(); }).catch(() => {});
}
function redrawAll() {
  if (scene === 'choose') { drawLayouts(); resize(); }
  if (scene === 'select') draw();
  if (scene === 'decorate') { buildThemes(); sync(); }
  if (scene === 'finish') { draw(); makeResult(); }
}

// 사진 보정. 아이폰은 캔버스 filter 를 지원하지 않아 config.js 의 CSS 값을 읽어 직접 계산합니다.
const TONE = {
  brightness: v => [[v, 0, 0, 0, v, 0, 0, 0, v], 0],
  contrast: v => [[v, 0, 0, 0, v, 0, 0, 0, v], 127.5 * (1 - v)],
  saturate: v => [[0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v], 0],
  grayscale: v => TONE.saturate(1 - v),
  sepia: v => [[1 - 0.607 * v, 0.769 * v, 0.189 * v, 0.349 * v, 1 - 0.314 * v, 0.168 * v, 0.272 * v, 0.534 * v, 1 - 0.869 * v], 0],
  'hue-rotate': v => {
    const c = Math.cos(v * Math.PI / 180), s = Math.sin(v * Math.PI / 180);
    return [[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072], 0];
  },
};
const toned = new WeakMap();   // 사진마다 마지막 보정 결과를 기억합니다.
function tone(img, css) {
  if (css === 'none') return img;
  if (toned.get(img)?.css === css) return toned.get(img).out;
  const steps = [...css.matchAll(/([\w-]+)\((-?[\d.]+)(%?)/g)].filter(m => TONE[m[1]]).map(m => TONE[m[1]](m[2] / (m[3] ? 100 : 1)));
  const out = newCanvas(img.width, img.height), g = out.getContext('2d');
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, out.width, out.height), d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], v = d[i + 1], b = d[i + 2];
    for (const [m, add] of steps) {
      const x = m[0] * r + m[1] * v + m[2] * b + add, y = m[3] * r + m[4] * v + m[5] * b + add, z = m[6] * r + m[7] * v + m[8] * b + add;
      r = x < 0 ? 0 : x > 255 ? 255 : x; v = y < 0 ? 0 : y > 255 ? 255 : y; b = z < 0 ? 0 : z > 255 ? 255 : z;
    }
    d[i] = r; d[i + 1] = v; d[i + 2] = b;
  }
  g.putImageData(data, 0, 0);
  toned.set(img, { css, out });
  return out;
}

let bgCache = { key: '', canvas: null };
function background() {
  const key = state.layout + '/' + state.theme;
  if (bgCache.key !== key) {
    const { w, h } = pageSize();
    bgCache = { key, canvas: newCanvas(w, h) };
    drawBack(bgCache.canvas.getContext('2d'), layout(), theme());
  }
  return bgCache.canvas;
}

function photoRect(p, s) {
  const k = Math.max(s.w / p.w, s.h / p.h) * p.zoom;
  const w = p.w * k, h = p.h * k;
  const mx = (w - s.w) / 2, my = (h - s.h) / 2;
  p.ox = Math.min(mx, Math.max(-mx, p.ox));
  p.oy = Math.min(my, Math.max(-my, p.oy));
  return { x: s.x - mx + p.ox, y: s.y - my + p.oy, w, h };
}
function drawPhoto(g, p, s, filter = 'none') {
  g.save();
  g.beginPath(); g.rect(s.x, s.y, s.w, s.h); g.clip();
  const r = photoRect(p, s);
  g.drawImage(tone(p.pic.img, filter), r.x, r.y, r.w, r.h);
  g.restore();
}
function drawEmpty(g, s, i, figure) {
  g.save();
  g.beginPath(); g.rect(s.x, s.y, s.w, s.h); g.clip();
  g.fillStyle = figure ? ['#d9d9d9', '#cdcdcd', '#e0e0e0', '#d3d3d3'][i % 4] : '#ececec';
  g.fillRect(s.x, s.y, s.w, s.h);
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  if (figure) {                           // 사람이 서 있는 자리 표시
    const u = Math.min(s.w, s.h), x = cx + [-0.1, 0.12, 0, 0.07][i % 4] * u;
    g.fillStyle = '#f7f7f7';
    circle(g, x, cy - u * 0.06, u * 0.18);
    circle(g, x, cy + u * 0.54, u * 0.36);
  } else {
    g.fillStyle = '#9a9a9a';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.min(s.w, s.h) * 0.2}px "Malgun Gothic", sans-serif`;
    g.fillText(i + 1, cx, cy);
  }
  g.restore();
}

const itemFont = it => `${it.weight || 700} ${it.size}px ${it.font}`;
function itemSize(it) {
  if (it.type === 'image') return { w: it.size * it.img.width / it.img.height, h: it.size };
  ctx.save();
  ctx.font = itemFont(it);
  const w = ctx.measureText(it.value).width;
  ctx.restore();
  return { w, h: it.size * 1.2 };
}

// 화면용으로 그리면 선택 표시까지, 저장·인쇄용(forExport)이면 사진만 그립니다.
function draw(forExport = scene === 'finish') {
  ctx.drawImage(background(), 0, 0);
  const filter = byId(C.filters, state.filter).css;
  slots().forEach((s, i) => {
    const p = state.photos[i];
    if (p) drawPhoto(ctx, p, s, filter); else drawEmpty(ctx, s, i);
    if (!forExport && i === selSlot) outline(s.x, s.y, s.w, s.h);
  });
  drawFront(ctx, layout(), theme(), caption(), state.showDate);
  drawItems(ctx, !forExport);
}
function drawItems(ctx, marks = false) {   // marks = 선택 표시도 그릴지
  state.items.forEach((it, i) => {
    const b = itemSize(it);
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    if (it.type === 'image') ctx.drawImage(it.img, -b.w / 2, -b.h / 2, b.w, b.h);
    else {
      needFont(itemFont(it), it.value);
      ctx.font = itemFont(it);
      ctx.fillStyle = it.color;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.value, 0, 0);
    }
    if (marks && i === selItem) {
      outline(-b.w / 2, -b.h / 2, b.w, b.h);
      handle(b.w / 2, b.h / 2, '↻');
      handle(-b.w / 2, -b.h / 2, '×');
    }
    ctx.restore();
  });
}

// 화면에 보이는 크기가 일정하도록 캔버스 배율을 곱합니다.
const px = n => n * canvas.width / (canvas.clientWidth || canvas.width);
function outline(x, y, w, h) {
  ctx.lineWidth = px(3.5); ctx.strokeStyle = '#0006'; ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = px(1.5); ctx.strokeStyle = '#fff'; ctx.strokeRect(x, y, w, h);
}
function handle(x, y, mark) {
  ctx.save();
  ctx.shadowColor = '#0007'; ctx.shadowBlur = px(6);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x, y, px(13), 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${px(17)}px sans-serif`;
  ctx.fillText(mark, x, y);
}

// ── 1·2. 시작, 모양 고르기 ──────────────────────────────────
$('enter').onclick = () => go('choose');

// 첫 화면: 여덟 칸 중 네 칸이 차례로 골라집니다.
async function playTiles() {
  // 고른 칸에 이름을 한 글자씩 띄웁니다. 칸은 매번 달라도 왼쪽 위부터 이름대로 읽힙니다.
  const name = [...C.headline.replace(/\s/g, '')];
  const letters = name.length <= C.shots ? name : ['1', '2', '3', '4'];
  for (let i = 0; i < C.shots; i++) $('tiles').append(document.createElement('i'));
  const tiles = [...$('tiles').children];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (;;) {
    if (scene === 'start') {
      for (const t of tiles) t.classList.remove('on');
      if (!still) await wait(450);
      const order = tiles.map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).slice(0, letters.length).map(o => o[1]).sort((a, b) => tiles.indexOf(a) - tiles.indexOf(b));
      for (const [i, t] of order.entries()) {
        t.textContent = letters[i];
        t.classList.add('on');
        if (!still) await wait(420);
      }
      if (still) return;
    }
    await wait(1900);
  }
}

function drawLayouts() {
  $('layouts').textContent = '';
  for (const l of C.layouts) {
    const { w, h } = pageSize(l), c = newCanvas(w / 2, h / 2), g = c.getContext('2d');
    g.scale(0.5, 0.5);
    drawBack(g, l, theme());
    slots(l).forEach((s, i) => drawEmpty(g, s, i, true));
    drawFront(g, l, theme(), caption(), state.showDate);
    makeButton('layouts', () => {
      if (state.layout !== l.id) { moveItems(l); state.layout = l.id; state.photos.length = Math.min(state.photos.length, slotCount(l)); }
      press('layouts', b => b.dataset.id === l.id);
    }, c, l.name).dataset.id = l.id;
  }
  press('layouts', b => b.dataset.id === state.layout);
}
// 실제 용지처럼 서로 같은 비율로 보여 줍니다. 세로 화면에서는 가로로 긴 용지를 아랫줄에 둡니다.
function sizeLayouts() {
  const box = $('layouts'), sizes = C.layouts.map(l => pageSize(l)), gap = parseFloat(getComputedStyle(box).columnGap);
  const tall = sizes.filter(s => s.h >= s.w), wide = sizes.filter(s => s.h < s.w);
  const rows = phone.matches && tall.length ? [tall, ...wide.map(s => [s])] : [sizes];
  const label = 44, sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const k = Math.min(...rows.map(r => (box.clientWidth - gap * (r.length - 1) - 10) / sum(r, s => s.w)),
    (box.clientHeight - label * rows.length - gap * (rows.length - 1)) / sum(rows, r => Math.max(...r.map(s => s.h))));
  [...box.children].forEach((b, i) => {
    b.firstChild.style.width = sizes[i].w * k + 'px';
    b.firstChild.style.height = sizes[i].h * k + 'px';
  });
}
// 컷 배치를 바꿔도 스티커가 같은 비율 위치에 남도록 옮깁니다.
function moveItems(next) {
  const a = pageSize(), b = pageSize(next);
  for (const it of state.items) { it.x *= b.w / a.w; it.y *= b.h / a.h; }
}
$('toShoot').onclick = () => go('shoot');
$('reshoot').onclick = () => go('shoot', 'replace');
$('toSelect').onclick = () => go('select');

// ── 가진 사진 넣기 ──────────────────────────────────────────
async function loadImages(files) {
  const images = [];
  for (const f of files) {
    try {
      const img = await createImageBitmap(f);
      const k = Math.min(1, MAX_PHOTO / Math.max(img.width, img.height));
      const c = newCanvas(img.width * k, img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      img.close();
      images.push(c);
    } catch { toast(`${f.name} 파일은 사진으로 열 수 없습니다.`); }
  }
  return images;
}
async function addFiles(files) {
  const append = scene === 'select';
  const images = await loadImages(files);
  if (!images.length) return;
  const all = append ? shots.concat(images) : images;
  if (all.length > C.shots) toast(`사진은 ${C.shots}장까지 넣을 수 있어 나머지는 뺐습니다.`);
  if (!append) clearPicks();
  shots = all.slice(0, C.shots);
  saved = false;
  if (append) { buildContact(); syncPicks(); resize(); } else go('select', scene === 'shoot' ? 'replace' : 'push');
}
$('useFiles').onclick = $('moreFiles').onclick = () => $('file').click();
$('file').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
const canDrop = () => scene === 'choose' || scene === 'select';
window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.toggle('drop', canDrop()); });
window.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
window.addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('drop');
  if (canDrop()) addFiles([...e.dataTransfer.files]);
});

// ── 3. 촬영 ─────────────────────────────────────────────────
const video = $('video');
let stream = null, run = 0, shooting = false, shootNow = false;
let seconds = C.countdown, mirrored = C.mirror, audio = null;
let facing = 'user', noCamera = false, awake = null;

const CAMERA_ERRORS = {
  NotAllowedError: touch ? '카메라가 막혀 있어요. 브라우저 설정에서 카메라를 허용하고 다시 들어와 주세요.' : '카메라가 막혀 있어요. 주소창의 카메라 표시를 눌러 허용해 주세요.',
  NotFoundError: '카메라를 찾지 못했어요. 가진 사진으로 만들 수 있어요.',
  NotReadableError: '다른 프로그램이 카메라를 쓰고 있어요. 닫고 다시 들어와 주세요.',
};

function beep(freq, length, volume = 0.12) {
  if (!C.sound || !audio) return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
  o.frequency.value = freq;
  v.gain.setValueAtTime(volume, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(audio.destination);
  o.start(t); o.stop(t + length);
}

function clearReel() {
  const l = layout();
  $('reel').textContent = '';
  for (let i = 0; i < C.shots; i++) {
    const li = document.createElement('li');
    li.style.aspectRatio = `${l.cellW} / ${l.cellH}`;
    $('reel').append(li);
  }
}
async function startCamera() {
  const mine = ++run;
  clearReel();
  $('count').textContent = '';
  noCamera = false;
  $('flip').hidden = true;
  $('shutter').disabled = true;
  $('shutter').textContent = '촬영 시작';
  $('shootMsg').textContent = '카메라를 켜고 있어요';
  try {
    if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError');
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (mine !== run) return s.getTracks().forEach(t => t.stop());
    stream = s;
    video.srcObject = s;
    await video.play();
    $('shutter').disabled = false;
    $('shootMsg').textContent = '준비되면 시작해 주세요';
    const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    if (mine === run) $('flip').hidden = !touch || cameras.length < 2;
  } catch (err) {
    if (mine !== run) return;
    $('shootMsg').textContent = CAMERA_ERRORS[err.name] || `카메라를 켜지 못했어요. (${err.name})`;
    noCamera = true;                      // 카메라를 못 쓰면 버튼을 사진 고르기로 바꿉니다.
    $('shutter').textContent = '가진 사진으로 만들기';
    $('shutter').disabled = false;
  }
}
$('flip').onclick = () => {
  facing = facing === 'user' ? 'environment' : 'user';
  setMirror(facing === 'user' && C.mirror);
  stopCamera();
  startCamera();
};
// 다른 앱에 다녀오면 휴대폰이 카메라를 끊으므로 다시 켭니다.
document.addEventListener('visibilitychange', () => {
  const track = stream?.getVideoTracks()[0];
  if (document.hidden || scene !== 'shoot' || !track) return;
  if (track.readyState === 'ended' || track.muted) { stopCamera(); startCamera(); } else video.play().catch(() => {});
});
function stopCamera() {
  run++;                                  // 진행 중인 촬영도 여기서 멈춥니다.
  shooting = false;
  awake?.release().catch(() => {});
  awake = null;
  $('shoot').classList.remove('shooting');
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
}
function capture() {
  const k = Math.min(1, MAX_PHOTO / Math.max(video.videoWidth, video.videoHeight));
  const c = newCanvas(video.videoWidth * k, video.videoHeight * k), g = c.getContext('2d');
  if (mirrored) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(video, 0, 0, c.width, c.height);
  return c;
}
async function countdown(mine, frames) {
  const end = performance.now() + seconds * 1000;
  let shown = 0, grabAt = 0;
  while (performance.now() < end && !shootNow) {
    if (CLIP_TYPE && performance.now() >= grabAt) { grabAt = Math.max(grabAt + 1000 / CLIP.fps, performance.now() - 40); grabFrame(frames); }
    const n = Math.ceil((end - performance.now()) / 1000);
    if (n !== shown) { shown = n; $('count').textContent = n; if (n <= 3) beep(880, 0.12); }
    await wait(40);
    if (mine !== run) return false;
  }
  shootNow = false;
  $('count').textContent = '';
  return true;
}
$('shutter').onclick = async () => {
  if (noCamera) return $('file').click();
  audio ||= new AudioContext();                  // 아이폰은 누른 순간에 켜야 소리가 납니다.
  audio.resume();
  if (shooting) { shootNow = true; return; }     // 촬영 중에 누르면 기다리지 않고 바로 찍습니다.
  const mine = run, taken = [];
  shooting = true; shootNow = false;
  navigator.wakeLock?.request('screen').then(w => { if (mine === run && shooting) awake = w; else w.release(); }).catch(() => {});   // 찍는 동안 화면이 꺼지지 않게
  $('shoot').classList.add('shooting');
  $('shutter').textContent = '지금 찍기';
  for (let i = 0; i < C.shots; i++) {
    $('shootMsg').textContent = `${i + 1} / ${C.shots}`;
    const frames = [];                   // 이 사진을 찍기 직전 장면들
    if (!await countdown(mine, frames)) return;
    const c = capture();
    clips.set(c, frames);
    taken.push(c);
    beep(1500, 0.05, 0.2); setTimeout(() => beep(700, 0.09, 0.2), 60);
    $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on');
    const l = layout(), t = newCanvas(200, 200 * l.cellH / l.cellW);
    drawPhoto(t.getContext('2d'), makePhoto(c, i), { x: 0, y: 0, w: t.width, h: t.height });
    $('reel').children[i].append(t);
    await wait(650);
    if (mine !== run) return;
  }
  shots = taken;
  saved = false;
  clearPicks();
  go('select', 'replace');
};
for (const n of [3, 5, 10]) makeButton('timers', () => { seconds = n; press('timers', b => +b.dataset.n === n); }, `${n}초`).dataset.n = n;
press('timers', b => +b.dataset.n === seconds);
function setMirror(on) {
  mirrored = on;
  video.classList.toggle('mirror', on);
  $('mirror').setAttribute('aria-pressed', on);
}
$('mirror').onclick = () => setMirror(!mirrored);
setMirror(mirrored);

// ── 4. 사진 고르기 ──────────────────────────────────────────
const clearPicks = () => { state.photos = []; };
const makePhoto = (img, shot) => ({ shot, pic: { img }, w: img.width, h: img.height, zoom: 1, ox: 0, oy: 0 });

function buildContact() {
  const l = layout();
  $('contact').textContent = '';
  shots.forEach((img, i) => {
    const c = newCanvas(420, 420 * l.cellH / l.cellW);
    drawPhoto(c.getContext('2d'), makePhoto(img, i), { x: 0, y: 0, w: c.width, h: c.height });
    makeButton('contact', () => togglePick(i), c).setAttribute('aria-label', `${i + 1}번째 사진`);
  });
  $('moreFiles').hidden = shots.length >= C.shots;
}
function sizeContact() {
  const box = $('contact'), l = layout(), n = shots.length, ratio = l.cellW / l.cellH, gap = 12;
  let best = { w: 0, c: 1 };
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c);
    const w = Math.min((box.clientWidth - gap * (c - 1)) / c, (box.clientHeight - gap * (r - 1)) / r * ratio);
    if (w > best.w) best = { w, c };
  }
  box.style.gridTemplateColumns = `repeat(${best.c}, ${best.w}px)`;
  box.style.gridAutoRows = best.w / ratio + 'px';
}
function togglePick(i) {
  const at = state.photos.findIndex(p => p?.shot === i);
  if (at >= 0) state.photos[at] = undefined;
  else {
    const free = Array.from({ length: slotCount() }, (_, k) => k).find(k => !state.photos[k]);
    if (free === undefined) return toast('다 골랐어요. 바꾸려면 고른 사진을 한 번 더 눌러 빼 주세요.');
    state.photos[free] = makePhoto(shots[i], i);
  }
  syncPicks();
  draw();
}
function syncPicks() {
  const need = slotCount(), n = picked();
  [...$('contact').children].forEach((b, i) => {
    const at = state.photos.findIndex(p => p?.shot === i);
    b.setAttribute('aria-pressed', at >= 0);
    $('contact').classList.toggle('full', n === need);
    b.querySelector('b')?.remove();
    if (at >= 0) b.append(Object.assign(document.createElement('b'), { textContent: at + 1 }));
  });
  $('selectMsg').textContent = n === need ? '다 골랐어요'
    : shots.length < need ? `사진이 ${need}장 있어야 해요. ${need - shots.length}장 더 넣어 주세요`
    : n ? `${need - n}장 더 골라 주세요` : `마음에 드는 ${need}장을 골라 주세요`;
  $('toFace').disabled = n < need;
}
$('toFace').onclick = () => go('face');

// ── 5. 얼굴 보정 ────────────────────────────────────────────
// 손잡이 하나로 네 장의 보정 세기를 함께 조절합니다.
// 화면에서는 작게 줄인 사진으로 빠르게 보여 주고, 꾸미기로 넘어간 뒤 원래 크기로 다시 만듭니다(bakeFaces).
const faceView = $('faceView'), level = $('faceLevel'), PREVIEW = 1000;
const foundFaces = new WeakMap();        // 찍은 사진 → 얼굴 점들
let facePreps = new WeakMap(), faceAt = 0, faceRun = 0, faceBusy = null, faceFailed = false, showBefore = false;
const lookNow = () => Object.fromEntries(C.retouch.map(r => [r.id, r.max * state.level / 100]));
const facesOf = p => foundFaces.get(shots[p.shot]);
const isPlain = p => !state.level || !facesOf(p)?.length;

function openFace() {
  faceAt = Math.min(faceAt, slotCount() - 1);
  const l = layout(), k = Math.min(1.8, PREVIEW / Math.max(l.cellW, l.cellH));
  Object.assign(faceView, { width: Math.round(l.cellW * k), height: Math.round(l.cellH * k) });
  $('facePicks').textContent = '';
  state.photos.forEach((p, i) => makeButton('facePicks', () => { faceAt = i; syncFace(); }, newCanvas(140, 140 * l.cellH / l.cellW)).setAttribute('aria-label', `${i + 1}번째 사진 보기`));
  state.photos.forEach((p, i) => drawFace(i));
  syncFace();
  faceBusy = findFaces();
}
function closeFace() {
  faceRun++;
  showBefore = false;
  facePreps = new WeakMap();
}
async function findFaces() {
  const mine = ++faceRun;
  faceFailed = false;
  const order = [...state.photos.keys()].sort((a, b) => (a !== faceAt) - (b !== faceAt));
  try {
    for (const i of order) {
      const src = shots[state.photos[i].shot];
      if (foundFaces.has(src)) continue;
      $('faceMsg').textContent = '얼굴을 찾고 있어요';
      await Retouch.load();
      await wait(0);
      if (mine !== faceRun) return;
      foundFaces.set(src, await Retouch.find(src));
      if (mine !== faceRun) return;
      retouch(state.photos[i]);
      drawFace(i);
      if (i === faceAt) syncFace();
    }
  } catch (err) {
    console.error(err);
    if (mine !== faceRun) return;
    faceFailed = true;
  }
  syncFace();
  if (!faceFailed) return paintRest();
}
$('faceRetry').onclick = () => { faceBusy = findFaces(); };

function retouch(p) {
  const src = shots[p.shot];
  p.pic.full = null;
  if (isPlain(p)) { p.pic.img = src; return; }
  let ready = facePreps.get(src);
  if (!ready) {
    const k = Math.min(1, PREVIEW / Math.max(src.width, src.height)), small = newCanvas(src.width * k, src.height * k);
    small.getContext('2d').drawImage(src, 0, 0, small.width, small.height);
    ready = Object.assign(Retouch.prepare(small, facesOf(p)), { out: newCanvas(small.width, small.height) });
    facePreps.set(src, ready);
  }
  p.pic.img = Retouch.render(ready, lookNow(), ready.out);
  toned.delete(p.pic.img);
}
function drawFace(i = faceAt) {
  const p = state.photos[i], fill = c => ({ x: 0, y: 0, w: c.width, h: c.height });
  // 화면마다 칸 크기가 달라 옮긴 거리(ox, oy)도 같은 비율로 맞춥니다.
  const into = (c, photo) => { const k = c.width / layout().cellW; drawPhoto(c.getContext('2d'), { ...photo, ox: photo.ox * k, oy: photo.oy * k }, fill(c)); };
  into($('facePicks').children[i].firstChild, p);
  if (i === faceAt) into(faceView, showBefore ? { ...p, pic: { img: shots[p.shot] } } : p);
}
let paintWaiting = false;
function paintSoon() {                   // 손잡이를 끄는 동안 화면 한 번에 한 번만 그립니다.
  if (paintWaiting) return;
  paintWaiting = true;
  requestAnimationFrame(() => { paintWaiting = false; if (scene === 'face') { retouch(state.photos[faceAt]); drawFace(); } });
}
// 나머지 사진도 차례로 맞춥니다. 그동안 다시 바꾸면 처음부터 합니다.
let restRun = 0;
function paintRest() {
  const mine = ++restRun;
  return faceBusy = (async () => {
    for (let i = 0; i < state.photos.length; i++) {
      await wait(0);
      if (mine !== restRun || scene !== 'face') return;
      retouch(state.photos[i]);
      drawFace(i);
    }
  })();
}
function syncFace() {
  const here = facesOf(state.photos[faceAt]);
  const searched = state.photos.every(p => facesOf(p)), any = state.photos.some(p => facesOf(p)?.length);
  press('facePicks', b => b === $('facePicks').children[faceAt]);
  level.value = state.level;
  level.disabled = faceFailed || (searched && !any);
  fillRange(level);
  $('faceValue').textContent = state.level;
  $('faceRetry').hidden = !faceFailed;
  $('faceBefore').hidden = !state.level || !here?.length;
  if (faceFailed) $('faceMsg').textContent = '얼굴 보정을 불러오지 못했어요';
  else if (here) $('faceMsg').textContent = here.length ? '얼굴을 다듬어 주세요' : '이 사진에서는 얼굴을 찾지 못했어요';
  drawFace();
}
level.oninput = () => {
  state.level = +level.value;
  fillRange(level);
  $('faceValue').textContent = state.level;
  $('faceBefore').hidden = !state.level || !facesOf(state.photos[faceAt])?.length;
  paintSoon();
};
level.onchange = () => paintRest();
// 누르고 있는 동안 원본을 보여 줍니다.
const before = on => () => { if (showBefore !== on && scene === 'face') { showBefore = on; drawFace(); } };
for (const el of [faceView, $('faceBefore')]) {
  el.addEventListener('pointerdown', before(true));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) el.addEventListener(type, before(false));
}
$('faceBefore').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') before(true)(); };
$('faceBefore').onkeyup = before(false);
$('toDecorate').onclick = () => go('decorate');

// 완성본에 쓸 원래 크기 보정. 얼굴을 아직 못 찾은 사진은 여기서 찾습니다.
let baking = Promise.resolve(), bakeRun = 0;
function bakeFaces() {
  const mine = ++bakeRun;
  return baking = (async () => {
    for (const p of state.photos) {
      const src = shots[p.shot], key = String(state.level);
      if (!state.level) { p.pic.img = src; p.pic.full = null; continue; }
      if (p.pic.full === key) continue;
      await wait(60);                    // 그사이 손가락 조작이 끼어들 수 있게
      if (mine !== bakeRun) return;
      try {
        if (!foundFaces.has(src)) foundFaces.set(src, await Retouch.find(src));
        if (mine !== bakeRun) return;
        if (!facesOf(p).length) { p.pic.img = src; continue; }
        const ready = Retouch.prepare(src, facesOf(p));
        await wait(0);
        if (mine !== bakeRun) return;
        p.pic.img = Retouch.render(ready, lookNow());
        p.pic.full = key;
      } catch (err) { console.error(err); p.pic.img = src; }
      if (scene === 'decorate' || scene === 'finish') draw();
    }
  })();
}

// ── 6. 꾸미기 ───────────────────────────────────────────────
function openTab(name) {
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === name);
  for (const d of document.querySelectorAll('.drawer')) d.hidden = d.dataset.tab !== name;
}
// 휴대폰에서 열린 탭을 한 번 더 누르면 메뉴가 접혀 사진이 커집니다.
for (const b of $('tabs').children) b.onclick = () => {
  const again = phone.matches && b.getAttribute('aria-selected') === 'true';
  $('decorate').classList.toggle('folded', again && !$('decorate').classList.contains('folded'));
  openTab(b.dataset.tab);
  resize();
};
openTab('frame');

const choose = (key, id) => () => { if (state[key] !== id) { remember(); state[key] = id; sync(); } };
// 프레임 묶음. '추천'은 화이트·블랙과 지금 철에 맞는 프레임입니다.
let group = 'pick';
const inSeason = g => {
  const d = new Date(), now = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return !!g.from && (g.from <= g.to ? now >= g.from && now <= g.to : now >= g.from || now <= g.to);
};
const themesIn = id => {
  if (id !== 'pick') return C.themes.filter(t => t.group === id);
  const season = C.themeGroups.filter(inSeason).map(g => g.id);
  return [...C.themes.slice(0, 2), ...season.flatMap(themesIn)];
};
for (const g of [{ id: 'pick', name: '추천' }, ...C.themeGroups])
  makeButton('groups', () => { group = g.id; buildThemes(); sync(); $('themes').scrollLeft = 0; }, g.name).dataset.id = g.id;
function buildThemes() {
  press('groups', b => b.dataset.id === group);
  const l = layout(), { w, h } = pageSize(l), k = 260 / Math.min(w, 900);
  $('themes').textContent = '';
  $('themes').style.setProperty('--n', w > h ? 2 : l.cols > 1 ? 3 : 4);
  for (const t of themesIn(group)) {
    const c = newCanvas(w * k, h * k), g = c.getContext('2d');
    g.scale(k, k);
    drawBack(g, l, t);
    slots(l).forEach((s, i) => drawPhoto(g, { ...state.photos[i] }, s));
    drawFront(g, l, t, caption(t), state.showDate);
    makeButton('themes', choose('theme', t.id), c, t.name).dataset.id = t.id;
  }
}
function buildFilters() {
  $('filters').textContent = '';
  for (const f of C.filters) {
    const c = newCanvas(320, 230);
    drawPhoto(c.getContext('2d'), makePhoto(state.photos[0].pic.img), { x: 0, y: 0, w: 320, h: 230 });
    makeButton('filters', choose('filter', f.id), tone(c, f.css), f.name).dataset.id = f.id;
  }
}
function sync() {
  press('themes', b => b.dataset.id === state.theme);
  press('filters', b => b.dataset.id === state.filter);
  if (document.activeElement !== $('footerText') || $('footerText').value !== caption()) $('footerText').value = caption();
  $('showDate').setAttribute('aria-pressed', state.showDate);
  syncLoupe();
  draw();
}
function syncLoupe() {
  const p = scene === 'decorate' && state.photos[selSlot];
  $('loupe').hidden = !p;
  if (p) { $('zoom').value = p.zoom; fillRange($('zoom')); }
}
let footerBefore = null;
$('footerText').onfocus = () => { footerBefore = copyState(); };
$('footerText').oninput = e => {
  if (footerBefore) { remember(footerBefore); footerBefore = null; }
  state.footerText = e.target.value;
  draw();
};
$('showDate').onclick = () => { remember(); state.showDate = !state.showDate; sync(); };
$('zoom').addEventListener('pointerdown', () => remember());
$('zoom').oninput = e => { state.photos[selSlot].zoom = +e.target.value; fillRange(e.target); draw(); };

// 스티커 그림(stickers.js)이나 이모지에 흰 테두리와 그림자를 둘러 오려 낸 스티커처럼 만듭니다.
async function stickerFace(name) {
  const s = window.STICKERS.find(x => x.id === name), M = 24;
  if (!s) {
    const c = newCanvas(280, 280), g = c.getContext('2d');
    g.font = '190px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, 140, 150);
    return c;
  }
  const k = 340 / Math.max(s.w, s.h), w = Math.round(s.w * k), h = Math.round(s.h * k), img = new Image();
  await new Promise((ok, no) => {
    img.onload = ok; img.onerror = no;
    img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w + M * 2}" height="${h + M * 2}" viewBox="${-M / k} ${-M / k} ${s.w + M * 2 / k} ${s.h + M * 2 / k}">${s.svg}</svg>`);
  });
  const c = newCanvas(w + M * 2, h + M * 2);
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}
function cutSticker(face) {
  const W = face.width, H = face.height;
  const white = newCanvas(W, H), q = white.getContext('2d');
  for (let a = 0; a < 32; a++) q.drawImage(face, Math.cos(a * Math.PI / 16) * 11, Math.sin(a * Math.PI / 16) * 11);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = '#fff'; q.fillRect(0, 0, W, H);
  const out = newCanvas(W, H), o = out.getContext('2d');
  o.shadowColor = '#0005'; o.shadowBlur = 9; o.shadowOffsetY = 4;
  o.drawImage(white, 0, 0);
  o.shadowColor = '#0000';
  o.drawImage(face, 0, 0);
  return out;
}
function addItem(it) {
  remember();
  const { w, h } = pageSize(), n = state.items.length;
  const s = slots()[n % slotCount()];     // 칸을 돌아가며 놓아 서로 겹치지 않게 합니다.
  state.items.push({ x: Math.min(w * 0.86, s.x + s.w * (n % 2 ? 0.24 : 0.76)), y: Math.min(h * 0.94, s.y + s.h * 0.76), rot: 0, ...it });
  selItem = state.items.length - 1;
  selSlot = -1;
  syncLoupe();
  draw();
}
// 긴 쪽 길이가 칸의 절반쯤 되도록 맞춥니다. 돌려주는 값은 높이입니다.
const stickerSize = (img, big = 1) => Math.min(layout().cellW, layout().cellH) * 0.5 * big * img.height / Math.max(img.width, img.height);
for (const name of C.stickers) {
  const s = window.STICKERS.find(x => x.id === name), big = s?.big || 1;
  const b = makeButton('stickers', null);
  b.setAttribute('aria-label', `스티커 ${s?.name || name}`);
  stickerFace(name).then(face => {
    const img = cutSticker(face);
    b.append(img);
    b.onclick = () => addItem({ type: 'image', img, size: stickerSize(img, big), rot: big > 1.25 ? 0 : (state.items.length % 2 ? -1 : 1) * 0.12 });
  }).catch(() => b.remove());
}
$('pickSticker').onclick = () => $('stickerFile').click();
$('stickerFile').onchange = async e => {
  const [img] = await loadImages([...e.target.files]);
  e.target.value = '';
  if (img) addItem({ type: 'image', img, size: stickerSize(img) });
};

let textFont = C.fonts[0], textColor = C.textColors[0];
for (const f of C.fonts) makeButton('fonts', e => {
  textFont = f;
  press('fonts', b => b === e.currentTarget);
}, f.name).style.fontFamily = f.css;
for (const c of C.textColors) {
  const b = makeButton('colors', () => { textColor = c; press('colors', x => x === b); });
  b.style.background = c;
  b.setAttribute('aria-label', `글자색 ${c}`);
}
press('fonts', b => b === $('fonts').firstChild);
press('colors', b => b === $('colors').firstChild);
$('addText').onclick = () => {
  const value = $('textValue').value.trim();
  if (!value) { toast('붙일 글자를 먼저 적어 주세요.'); return $('textValue').focus(); }
  const it = { type: 'text', value, size: layout().cellH * 0.2, color: textColor, font: textFont.css, weight: textFont.weight };
  it.size *= Math.min(1, pageSize().w * 0.8 / itemSize(it).w);
  addItem({ ...it, x: pageSize().w / 2 });
  if (touch) $('textValue').blur();       // 자판을 내려 사진이 보이게
};
$('textValue').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('addText').click(); };

// 용지 위에서 끌고, 키우고, 돌리기
function point(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
}
function toLocal(it, p) {
  const dx = p.x - it.x, dy = p.y - it.y, c = Math.cos(-it.rot), s = Math.sin(-it.rot);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}
function hitItem(p) {
  return state.items.findLastIndex(it => {
    const b = itemSize(it), q = toLocal(it, p);
    return Math.abs(q.x) <= b.w / 2 && Math.abs(q.y) <= b.h / 2;
  });
}
const hitSlot = p => slots().findIndex(s => p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h);
function removeItem(i) {
  remember();
  state.items.splice(i, 1);
  selItem = -1;
  draw();
}

// 두 손가락으로 벌리면 고른 스티커를 키우고 돌리며, 사진 위에서는 사진을 확대합니다.
const fingers = new Map();
let lastItem = -1;
function pinchNow() {
  const [a, b] = [...fingers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) };
}
function startPinch() {
  const before = drag?.moved ? drag.before : copyState();
  if (selItem < 0 && lastItem >= 0 && lastItem < state.items.length) {   // 고른 스티커 바깥을 짚어도 그 스티커를 계속 잡습니다.
    if (drag?.moved && drag.mode === 'pan') state.photos[selSlot] = { ...before.photos[selSlot] };
    selItem = lastItem; selSlot = -1;
  }
  const it = state.items[selItem], photo = state.photos[selSlot];
  drag = it || photo ? { mode: 'pinch', before, from: pinchNow(), it: it && { ...it }, photo: photo && { ...photo } } : null;
}
function movePinch() {
  const now = pinchNow(), { from, it, photo } = drag, k = now.dist / from.dist;
  if (it) Object.assign(state.items[selItem], { size: Math.min(1500, Math.max(20, it.size * k)), rot: it.rot + now.angle - from.angle, x: it.x + now.x - from.x, y: it.y + now.y - from.y });
  else {
    const zoom = Math.min(4, Math.max(1, photo.zoom * k));
    Object.assign(state.photos[selSlot], { zoom, ox: photo.ox * zoom / photo.zoom + now.x - from.x, oy: photo.oy * zoom / photo.zoom + now.y - from.y });
  }
}

// 사진 밖 배경도 받습니다. 한 손가락이 화면에 닿아 있으면 두 번째 손가락은 어디에 놓아도 됩니다.
$('decorate').addEventListener('pointerdown', e => {
  const p = point(e), onPhoto = e.target === canvas;
  if (e.isPrimary) fingers.clear();
  if (!fingers.size && e.target.closest('.rail, .back')) return;
  if (fingers.size === 2) return;
  fingers.set(e.pointerId, p);
  canvas.setPointerCapture(e.pointerId);
  if (fingers.size === 2) { startPinch(); syncLoupe(); return draw(); }
  lastItem = selItem;
  drag = null;
  if (!onPhoto) { drag = { mode: 'outside', at: p }; return; }
  if (selItem >= 0) {
    const it = state.items[selItem], b = itemSize(it), q = toLocal(it, p), r = px(touch ? 24 : 20);
    if (Math.hypot(q.x + b.w / 2, q.y + b.h / 2) < r) { drag = { mode: 'remove', at: p }; return; }
    if (Math.hypot(q.x - b.w / 2, q.y - b.h / 2) < r) {
      drag = { mode: 'transform', before: copyState(), size: it.size, rot: it.rot,
        dist: Math.hypot(p.x - it.x, p.y - it.y), angle: Math.atan2(p.y - it.y, p.x - it.x) };
    }
  }
  if (!drag) {
    const i = hitItem(p);
    if (i >= 0) {
      selItem = i; selSlot = -1;
      drag = { mode: 'move', before: copyState(), dx: state.items[i].x - p.x, dy: state.items[i].y - p.y };
    } else {
      selItem = -1; selSlot = hitSlot(p);
      const photo = state.photos[selSlot];
      if (photo) drag = { mode: 'pan', before: copyState(), dx: photo.ox - p.x, dy: photo.oy - p.y };
    }
  }
  syncLoupe();
  draw();
});
canvas.addEventListener('pointermove', e => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, point(e));
  if (!drag) return;
  const p = point(e);
  if (drag.at) { if (Math.hypot(p.x - drag.at.x, p.y - drag.at.y) > px(10)) drag.moved = true; return; }
  drag.moved = true;
  if (drag.mode === 'pinch') { if (fingers.size === 2) { movePinch(); syncLoupe(); } }
  else if (drag.mode === 'pan') {
    const photo = state.photos[selSlot];
    photo.ox = p.x + drag.dx; photo.oy = p.y + drag.dy;
  } else {
    const it = state.items[selItem];
    if (drag.mode === 'move') { it.x = p.x + drag.dx; it.y = p.y + drag.dy; }
    else {
      it.size = Math.min(1500, Math.max(20, drag.size * Math.hypot(p.x - it.x, p.y - it.y) / drag.dist));
      it.rot = drag.rot + Math.atan2(p.y - it.y, p.x - it.x) - drag.angle;
    }
  }
  draw();
});
function endDrag(e) {
  fingers.delete(e.pointerId);
  const done = drag;
  drag = null;
  if (!done) return;
  if (done.before) { if (done.moved) remember(done.before); return; }
  if (done.moved || e.type !== 'pointerup') return;
  if (done.mode === 'remove') return removeItem(selItem);
  selItem = selSlot = -1;                 // 배경을 톡 누르면 선택을 풉니다.
  syncLoupe();
  draw();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

let wheelTimer = 0;
canvas.addEventListener('wheel', e => {
  const photo = state.photos[selSlot];
  if (!photo || hitSlot(point(e)) !== selSlot) return;
  e.preventDefault();
  if (!wheelTimer) remember();
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelTimer = 0; }, 400);
  photo.zoom = Math.min(4, Math.max(1, photo.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
  syncLoupe();
  draw();
}, { passive: false });

document.addEventListener('keydown', e => {
  if (scene !== 'decorate' || e.target.matches('input[type=text]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
  if (selItem < 0) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return removeItem(selItem); }
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step && document.activeElement === canvas) {
    e.preventDefault();
    remember();
    state.items[selItem].x += step[0] * px(4);
    state.items[selItem].y += step[1] * px(4);
    draw();
  }
});

// ── 7. 출력 ─────────────────────────────────────────────────
$('toFinish').onclick = () => go('finish');
let result = null;   // 완성된 사진 파일
const fileName = ext => {
  const d = new Date(), two = n => String(n).padStart(2, '0');
  return `${C.fileName}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${ext}`;
};
function makeResult() {
  const mine = result = new Promise(async done => {
   await baking;                         // 얼굴 보정이 원래 크기로 끝난 뒤에
   if (scene === 'finish') draw();
   canvas.toBlob(blob => {
    done(new File([blob], fileName('png'), { type: 'image/png' }));
   });
  });
  $('result').hidden = true;
  $('share').hidden = true;
  mine.then(async file => {
    await Promise.all(canvas.getAnimations().map(a => a.finished.catch(() => {})));   // 사진이 다 나온 뒤에
    if (mine !== result || scene !== 'finish') return;
    URL.revokeObjectURL($('result').src);
    $('result').src = URL.createObjectURL(file);      // 휴대폰에서 길게 눌러 저장할 수 있는 그림
    $('result').hidden = !touch;
    $('share').hidden = !touch || isIOS || !canShare(file);
  });
}
const canShare = file => !!navigator.canShare?.({ files: [file] });
async function shareFile(file) {
  try {
    await navigator.share({ files: [file] });
    saved = true;
  } catch (err) {
    if (err.name !== 'AbortError') toast(file.type.startsWith('image') ? '공유 창을 열지 못했어요. 사진을 길게 눌러 저장해 주세요.' : '공유 창을 열지 못했어요.');
  }
}
$('share').onclick = async () => shareFile(await result);
$('save').onclick = async () => saveFile(await result);
function saveFile(file) {
  if (isIOS && canShare(file)) return shareFile(file);        // 아이폰은 공유 창의 '이미지 저장'으로 사진 앱에 들어갑니다.
  const a = document.createElement('a');
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  saved = true;
  toast(touch ? '저장했어요. 갤러리나 다운로드 폴더에서 볼 수 있어요.' : '다운로드 폴더에 저장했어요.');
}
if (isIOS) { $('save').textContent = '사진 저장·공유'; $('clipSave').textContent = '영상 저장·공유'; }
$('print').onclick = async () => { await baking; saved = true; window.print(); };
$('restart').onclick = () => {
  if (!saved) { saved = true; $('restart').textContent = '저장하지 않고 처음으로'; return; }
  state = freshState();
  shots = [];
  $('textValue').value = '';
  group = 'pick';
  openTab('frame');
  saved = true;
  const depth = window.history.state?.depth || 0;
  if (depth) window.history.go(-depth); else go('start', 'none');
};

// ── 움직이는 네 컷 ──────────────────────────────────────────
// 촬영 직전 몇 초를 작은 그림 여러 장으로 모아 두었다가, 네 칸이 움직이는 영상으로 만듭니다. 모두 기기 안에서 합니다.
const CLIP = { fps: 12, frames: 29, size: 720, hold: 0.9, loops: 2 };   // hold = 마지막에 고른 사진으로 멈춰 있는 시간(초)
const clips = new WeakMap();             // 찍은 사진 → 직전 장면들(Blob)
const CLIP_TYPE = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream
  && ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
const canClip = () => !!CLIP_TYPE && state.photos.some(p => p && clips.get(shots[p.shot])?.length > 4);

let grabber = null;
function grabFrame(list) {               // 지금 카메라 화면을 한 장 담고, 오래된 것은 버립니다.
  const k = Math.min(1, CLIP.size / Math.max(video.videoWidth, video.videoHeight)), w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
  if (!w) return;
  grabber ||= newCanvas(w, h);
  if (grabber.width !== w || grabber.height !== h) Object.assign(grabber, { width: w, height: h });
  const g = grabber.getContext('2d');
  g.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? w : 0, 0);
  g.drawImage(video, 0, 0, w, h);
  list.push(new Promise(done => grabber.toBlob(done, 'image/jpeg', 0.82)));
  if (list.length > CLIP.frames) list.shift();
}

let clipRun = 0, clipFile = null, clipUrl = '';
async function makeClip() {
  const mine = ++clipRun, stop = () => mine !== clipRun, bar = $('clipBar');
  const { w, h } = pageSize(), long = Math.max(w, h) / Math.min(w, h) > 2 ? 1248 : 1056, k = long / Math.max(w, h);
  const view = $('clipView'), g = view.getContext('2d'), filter = byId(C.filters, state.filter).css;
  Object.assign(view, { width: Math.round(w * k), height: Math.round(h * k) });
  const spots = slots().map(s => ({ x: s.x * k, y: s.y * k, w: s.w * k, h: s.h * k }));
  const cell = (p, img) => {               // 한 칸에 보이는 만큼만 잘라 색감까지 입혀 둡니다.
    const s = spots[0], c = newCanvas(s.w, s.h);
    drawPhoto(c.getContext('2d'), { ...p, pic: { img }, ox: p.ox * k, oy: p.oy * k }, { x: 0, y: 0, w: c.width, h: c.height });
    return tone(c, filter);
  };
  await baking;
  if (stop()) return;
  const front = newCanvas(view.width, view.height), fg = front.getContext('2d');
  fg.scale(k, k);
  drawFront(fg, layout(), theme(), caption(), state.showDate);
  drawItems(fg);

  const cells = [], total = state.photos.reduce((n, p) => n + (clips.get(shots[p.shot])?.length || 0), 0);
  let done = 0;
  for (const p of state.photos) {
    const list = { still: cell(p, p.pic.img), moves: [] };
    for (const blob of await Promise.all(clips.get(shots[p.shot]) || [])) {
      if (stop()) return;
      done++;
      if (!blob) continue;
      const img = await createImageBitmap(blob);
      list.moves.push(cell(p, img));
      img.close();
      bar.style.setProperty('--p', done / total * 0.4);
    }
    cells.push(list);
  }
  const paint = n => {                     // n = 몇 번째 장면인지. 다 움직이면 고른 사진을 보여 줍니다.
    g.drawImage(background(), 0, 0, view.width, view.height);
    cells.forEach(({ still, moves }, i) => g.drawImage(moves[n - (CLIP.frames - moves.length)] || (n < CLIP.frames && moves[0]) || still, spots[i].x, spots[i].y, spots[i].w, spots[i].h));
    g.drawImage(front, 0, 0);
  };
  paint(0);
  const stream = view.captureStream(30), rec = new MediaRecorder(stream, { mimeType: CLIP_TYPE, videoBitsPerSecond: 6e6 }), parts = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const ended = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('recorder')); });
  ended.catch(() => {});
  rec.start();
  const once = CLIP.frames / CLIP.fps + CLIP.hold, length = once * CLIP.loops, from = performance.now();
  for (;;) {
    const t = (performance.now() - from) / 1000;
    if (stop() || t >= length || document.hidden) break;
    paint(Math.min(CLIP.frames, Math.floor(t % once * CLIP.fps)));
    bar.style.setProperty('--p', 0.4 + t / length * 0.6);
    await wait(30);
  }
  const cut = document.hidden;
  rec.stop();
  await ended;
  stream.getTracks().forEach(t => t.stop());
  if (stop()) return;
  if (cut || !parts.length) throw new Error('interrupted');
  const type = CLIP_TYPE.split(';')[0];
  return new File(parts, fileName(type.split('/')[1]), { type });
}
async function openClip() {
  clipFile = null;
  $('clip').dataset.step = 'making';
  $('clipMsg').textContent = '영상을 만들고 있어요';
  $('clipBar').style.setProperty('--p', 0);
  if (!$('clip').open) $('clip').showModal();
  const mine = clipRun + 1;
  try {
    const file = await makeClip();
    if (!file) return;
    clipFile = file;
    URL.revokeObjectURL(clipUrl);
    $('clipVideo').src = clipUrl = URL.createObjectURL(file);
    $('clipVideo').play().catch(() => {});
    $('clipShare').hidden = isIOS || !touch || !canShare(file);   // 아이폰은 '영상 저장'이 공유 창을 엽니다.
    $('clip').dataset.step = 'done';
    $('clipMsg').textContent = '움직이는 네 컷';
  } catch (err) {
    console.error(err);
    if (mine !== clipRun) return;
    $('clip').dataset.step = 'failed';
    $('clipMsg').textContent = err.message === 'interrupted' ? '화면을 켜 둔 채로 다시 만들어 주세요' : '영상을 만들지 못했어요';
  }
}
$('toClip').onclick = openClip;
$('clipRetry').onclick = openClip;
$('clipSave').onclick = () => saveFile(clipFile);
$('clipShare').onclick = () => shareFile(clipFile);
$('clipClose').onclick = () => $('clip').close();
$('clip').onclose = () => { clipRun++; $('clipVideo').pause(); };

// 카카오톡 같은 앱 안의 브라우저에서는 카메라와 저장이 막히는 일이 많아 바깥 브라우저로 안내합니다.
const inApp = navigator.userAgent.match(/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i)?.[0];
if (inApp) {
  $('inApp').hidden = false;
  if (/kakao/i.test(inApp)) $('inApp').onclick = () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); };
  else $('inApp').textContent = '카메라가 안 되면 메뉴에서 "다른 브라우저로 열기"를 눌러 주세요';
}

// ── 앱으로 설치 ─────────────────────────────────────────────
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error);
const asApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let installAsk = null;                   // 안드로이드 크롬 등이 주는 설치 창
$('install').hidden = asApp || !!inApp || !matchMedia('(pointer: coarse)').matches;
window.addEventListener('beforeinstallprompt', e => {
  if ($('install').hidden) return;
  e.preventDefault();
  installAsk = e;
});
window.addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = async () => {
  if (installAsk) {
    const ask = installAsk;
    installAsk = null;                   // 한 번만 쓸 수 있습니다.
    ask.prompt();
    if ((await ask.userChoice).outcome === 'accepted') $('install').hidden = true;
    return;
  }
  const steps = isIOS
    ? ['브라우저의 공유 버튼(네모에서 화살표가 나오는 모양)을 눌러 주세요. 안 보이면 ⋯ 안에 있어요.', '목록을 올려 "홈 화면에 추가"를 눌러 주세요.', '오른쪽 위 "추가"를 누르면 끝이에요.']
    : ['브라우저 메뉴(⋮ 또는 ≡)를 열어 주세요.', '"홈 화면에 추가" 또는 "앱 설치"를 눌러 주세요.', '홈 화면의 뾰토이즘 아이콘으로 열어 주세요.'];
  $('howSteps').replaceChildren(...steps.map(s => Object.assign(document.createElement('li'), { textContent: s })));
  $('howTo').showModal();
};
$('howClose').onclick = () => $('howTo').close();
$('howTo').onclick = e => { if (e.target === $('howTo')) $('howTo').close(); };   // 바깥을 눌러도 닫힙니다.

if (C.fontCss) {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: C.fontCss });
  link.onload = () => { askedFonts.clear(); redrawAll(); };
  document.head.append(link);
}

document.title = C.appTitle;
$('headline').textContent = C.headline;
playTiles();
