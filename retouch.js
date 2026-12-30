'use strict';
// 얼굴 보정. 얼굴 위치는 face 폴더의 MediaPipe 가 찾고, 피부와 모양은 여기서 직접 계산합니다.
// 모두 이 기기 안에서 처리하며 사진을 밖으로 보내지 않습니다.
//
// Retouch.load()                    얼굴 인식 준비
// Retouch.find(canvas)              얼굴 찾기 → 얼굴마다 점 478개(0~1 좌표)
// Retouch.prepare(canvas, faces)    사진마다 한 번 하는 준비(피부 영역, 매끈한 피부)
// Retouch.render(ready, look, out)  look = { skin, tone, eye, jaw, cheek, length, nose, mouth } (-100~100)
window.Retouch = (() => {
  // ── 얼굴 찾기 ─────────────────────────────────────────────
  let loading = null;
  function load() {
    loading ||= (async () => {
      const base = new URL('face/', document.baseURI).href;
      const { FaceLandmarker, FilesetResolver } = await import(base + 'vision.js');
      return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base.slice(0, -1)), {
        baseOptions: { modelAssetPath: base + 'face_landmarker.task', delegate: 'CPU' },
        runningMode: 'IMAGE', numFaces: 8,
      });
    })();
    loading.catch(() => { loading = null; });   // 실패하면 다음에 다시 받습니다.
    return loading;
  }
  async function find(canvas) {
    const finder = await load(), { width: w, height: h } = canvas;
    const all = finder.detect(canvas).faceLandmarks;
    if (all.length) return all;
    // 멀리 있는 작은 얼굴은 사진을 나눠 크게 보고 다시 찾습니다.
    const side = Math.min(w, h) * 0.7, found = [];
    const steps = len => { const n = Math.ceil((len - side) / (side * 0.6)); return Array.from({ length: n + 1 }, (_, i) => (len - side) * i / n); };
    const part = Object.assign(document.createElement('canvas'), { width: Math.round(side), height: Math.round(side) }), g = part.getContext('2d');
    for (const y of steps(h)) for (const x of steps(w)) {
      g.drawImage(canvas, x, y, side, side, 0, 0, part.width, part.height);
      for (const face of finder.detect(part).faceLandmarks) {
        const pts = face.map(p => ({ x: (x + p.x * side) / w, y: (y + p.y * side) / h }));
        const size = Math.abs(pts[454].x - pts[234].x);
        if (!found.some(f => Math.hypot(f[1].x - pts[1].x, f[1].y - pts[1].y) < size * 0.6)) found.push(pts);
      }
    }
    return found;
  }

  // ── 얼굴 점 번호 ──────────────────────────────────────────
  const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  const EYES = [[33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]];
  const BROWS = [[70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]];
  const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
  const SIDES = [[127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152], [356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152]];
  const CHEEKS = [50, 280, 205, 425, 117, 346, 151];

  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const middle = (p, ids) => ({ x: ids.reduce((s, i) => s + p[i].x, 0) / ids.length, y: ids.reduce((s, i) => s + p[i].y, 0) / ids.length });

  // 고개를 기울여도 같은 결과가 나오도록 얼굴을 기준으로 한 좌표를 씁니다. a = 옆 방향, d = 턱 방향
  function measure(face, w, h) {
    const p = face.map(q => ({ x: q.x * w, y: q.y * h }));
    const H = dist(p[10], p[152]), W = Math.max(dist(p[234], p[454]), H * 0.6), o = p[168];
    const d = { x: (p[152].x - p[10].x) / H, y: (p[152].y - p[10].y) / H }, a = { x: d.y, y: -d.x };
    const local = q => ({ u: (q.x - o.x) * a.x + (q.y - o.y) * a.y, v: (q.x - o.x) * d.x + (q.y - o.y) * d.y });
    const chin = Math.max(local(p[152]).v, H * 0.3);
    // 높이마다 가운데에서 얼굴 윤곽까지의 거리. 옆을 보면 양쪽이 다릅니다.
    const edge = SIDES.map(ids => {
      const line = ids.map(i => local(p[i])).sort((m, n) => m.v - n.v);
      return Float32Array.from({ length: 65 }, (_, k) => {
        const v = k / 64 * chin;
        let i = line.findIndex(q => q.v >= v);
        if (i < 0) i = line.length - 1;
        const n = line[i], m = line[Math.max(0, i - 1)], t = n.v > m.v ? clamp((v - m.v) / (n.v - m.v), 0, 1) : 1;
        return Math.max(Math.abs(m.u + (n.u - m.u) * t), W * 0.18);
      });
    });
    const [e0, e1] = EYES.map(ids => ({ ...middle(p, ids), r: dist(p[ids[0]], p[ids[8]]) * 1.15 }));
    const reach = Math.max(W * 1.15, H * 0.95), mid = middle(p, OVAL);
    return { p, W, H, o, a, d, chin, edge, eyes: [e0, e1], mid,
      nose: { u: (local(p[129]).u + local(p[358]).u) / 2, r: Math.max(dist(p[129], p[358]) / 2, W * 0.06), v: local(p[2]).v },
      mouth: { ...middle(p, LIPS), r: dist(p[61], p[291]) * 0.95 },
      box: [clamp(Math.floor(mid.x - reach), 0, w), clamp(Math.floor(mid.y - reach), 0, h), clamp(Math.ceil(mid.x + reach), 0, w), clamp(Math.ceil(mid.y + reach * 1.15), 0, h)] };
  }

  // ── 피부 ──────────────────────────────────────────────────
  // 가로세로 (2r+1) 칸 평균
  function boxBlur(src, w, h, r) {
    const mid = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let s = src[o] * (r + 1);
      for (let i = 1; i <= r; i++) s += src[o + Math.min(i, w - 1)];
      for (let x = 0; x < w; x++) {
        mid[o + x] = s / n;
        s += src[o + Math.min(x + r + 1, w - 1)] - src[o + Math.max(x - r, 0)];
      }
    }
    const sum = new Float64Array(w);
    for (let x = 0; x < w; x++) sum[x] = mid[x] * (r + 1);
    for (let i = 1; i <= r; i++) { const o = Math.min(i, h - 1) * w; for (let x = 0; x < w; x++) sum[x] += mid[o + x]; }
    for (let y = 0; y < h; y++) {
      const o = y * w, add = Math.min(y + r + 1, h - 1) * w, cut = Math.max(y - r, 0) * w;
      for (let x = 0; x < w; x++) { out[o + x] = sum[x] / n; sum[x] += mid[add + x] - mid[cut + x]; }
    }
    return out;
  }
  // 윤곽은 남기고 잔결만 고르는 필터(guided filter). 작게 줄여 계산하고 원본 크기로 늘려 씁니다.
  function smoothSkin(px, w, h, r) {
    const s = Math.max(1, Math.floor(r / 3)), sw = Math.ceil(w / s), sh = Math.ceil(h / s), sr = Math.max(1, Math.round(r / s));
    const out = new Uint8ClampedArray(w * h * 3), EPS = 420;
    for (let c = 0; c < 3; c++) {
      const I = new Float32Array(sw * sh), II = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        let sum = 0, n = 0;
        for (let j = y * s; j < Math.min(h, y * s + s); j++) for (let i = x * s; i < Math.min(w, x * s + s); i++) { sum += px[(j * w + i) * 4 + c]; n++; }
        const v = sum / n;
        I[y * sw + x] = v; II[y * sw + x] = v * v;
      }
      const m = boxBlur(I, sw, sh, sr), mm = boxBlur(II, sw, sh, sr);
      for (let i = 0; i < m.length; i++) { const v = Math.max(0, mm[i] - m[i] * m[i]), k = v / (v + EPS); mm[i] = k; m[i] *= 1 - k; }
      const A = boxBlur(mm, sw, sh, sr), B = boxBlur(m, sw, sh, sr);
      for (let y = 0; y < h; y++) {
        const fy = clamp((y + 0.5) / s - 0.5, 0, sh - 1), y0 = fy | 0, ty = fy - y0, r0 = y0 * sw, r1 = Math.min(y0 + 1, sh - 1) * sw;
        for (let x = 0; x < w; x++) {
          const fx = clamp((x + 0.5) / s - 0.5, 0, sw - 1), x0 = fx | 0, x1 = x0 + 1 < sw ? x0 + 1 : x0, tx = fx - x0;
          const k00 = (1 - tx) * (1 - ty), k10 = tx * (1 - ty), k01 = (1 - tx) * ty, k11 = tx * ty, i = y * w + x;
          out[i * 3 + c] = (A[r0 + x0] * k00 + A[r0 + x1] * k10 + A[r1 + x0] * k01 + A[r1 + x1] * k11) * px[i * 4 + c]
            + B[r0 + x0] * k00 + B[r0 + x1] * k10 + B[r1 + x0] * k01 + B[r1 + x1] * k11;
        }
      }
    }
    return out;
  }
  // 눈·눈썹·입술을 뺀 얼굴 모양. 폭이 160칸쯤 되게 작게 그려 가장자리를 흐립니다.
  function faceShape(f) {
    const k = 160 / f.W, [x0, y0, x1, y1] = f.box;
    const w = Math.max(2, Math.ceil((x1 - x0) * k)), h = Math.max(2, Math.ceil((y1 - y0) * k));
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
    const trace = ids => { g.beginPath(); for (const i of ids) g.lineTo((f.p[i].x - x0) * k, (f.p[i].y - y0) * k); g.closePath(); };
    g.lineJoin = 'round';
    g.fillStyle = '#fff'; trace(OVAL); g.fill();
    g.fillStyle = g.strokeStyle = '#000';
    for (const [ids, wide] of [[EYES[0], 9], [EYES[1], 9], [BROWS[0], 5], [BROWS[1], 5], [LIPS, 4]]) { trace(ids); g.fill(); g.lineWidth = wide; g.stroke(); }
    const d = g.getImageData(0, 0, w, h).data, m = new Float32Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4] / 255;
    return { k, w, h, m: boxBlur(boxBlur(m, w, h, 3), w, h, 3) };
  }

  function prepare(canvas, list) {
    const { width: w, height: h } = canvas, faces = list.map(f => measure(f, w, h));
    const x0 = Math.min(...faces.map(f => f.box[0])), y0 = Math.min(...faces.map(f => f.box[1]));
    const rw = Math.max(...faces.map(f => f.box[2])) - x0, rh = Math.max(...faces.map(f => f.box[3])) - y0;
    const copy = Object.assign(document.createElement('canvas'), { width: rw, height: rh }), g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, -x0, -y0);
    const px = g.getImageData(0, 0, rw, rh).data;
    const size = faces.map(f => f.W).sort((a, b) => a - b)[faces.length >> 1];
    const smooth = smoothSkin(px, rw, rh, Math.max(2, Math.round(size * 0.035)));
    const skin = new Uint8Array(rw * rh), tone = new Uint8Array(rw * rh);
    for (const f of faces) {
      // 볼과 이마 색을 이 사람의 피부색으로 보고, 비슷한 색만 다듬어 머리카락·안경·옷은 남깁니다.
      const seen = CHEEKS.map(i => { const at = (clamp(Math.round(f.p[i].y) - y0, 0, rh - 1) * rw + clamp(Math.round(f.p[i].x) - x0, 0, rw - 1)) * 3; return [smooth[at], smooth[at + 1], smooth[at + 2]]; });
      const mid = pick => seen.map(pick).sort((a, b) => a - b)[seen.length >> 1];
      const luma = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
      const L = mid(luma), CB = mid(c => c[2] - luma(c)), CR = mid(c => c[0] - luma(c));
      const shape = faceShape(f), [bx0, by0, bx1, by1] = f.box;
      for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
        const i = (y - y0) * rw + x - x0, c = i * 3, r = smooth[c], v = smooth[c + 1], b = smooth[c + 2], l = 0.299 * r + 0.587 * v + 0.114 * b;
        const off = Math.hypot((b - l - CB) * 0.9, (r - l - CR) * 1.1);
        if (off > 52 || l < L * 0.3) continue;
        const light = ease(0.3, 0.62, l / L);
        const mx = clamp((x - bx0) * shape.k, 0, shape.w - 1) | 0, my = clamp((y - by0) * shape.k, 0, shape.h - 1) | 0;
        const s = shape.m[my * shape.w + mx] * light * (1 - ease(26, 52, off)) * 255;
        if (s > skin[i]) skin[i] = s;
        const far = Math.hypot((x - f.mid.x) / (f.W * 1.1), (y - f.mid.y) / (f.H * 1.02));   // 목과 귀까지 자연스럽게 이어지게
        const t = (1 - ease(0.55, 1, far)) * light * (1 - ease(16, 40, off)) * 255;
        if (t > tone[i]) tone[i] = t;
      }
    }
    return { canvas, w, h, x0, y0, rw, rh, px, smooth, skin, tone: smoothMask(tone, rw, rh, Math.max(1, Math.round(size * 0.02))), faces, size };
  }
  function smoothMask(m, w, h, r) { return Uint8Array.from(boxBlur(m, w, h, r)); }

  // ── 모양 ──────────────────────────────────────────────────
  // 결과의 각 자리가 원본의 어디를 가져올지(이동량)를 성긴 격자에 모읍니다.
  function bend(r, look) {
    const G = clamp(Math.round(Math.min(...r.faces.map(f => f.W)) / 40), 2, 8);
    const gw = Math.ceil(r.rw / G) + 2, gh = Math.ceil(r.rh / G) + 2, dx = new Float32Array(gw * gh), dy = new Float32Array(gw * gh);
    const v = id => (look[id] || 0) / 100;
    const eye = v('eye') * 0.26, jaw = v('jaw') * 0.13, cheek = v('cheek') * 0.11, length = v('length') * 0.055, nose = v('nose') * 0.24, mouth = v('mouth') * 0.22;
    for (const f of r.faces) {
      const [bx0, by0, bx1, by1] = f.box, { o, a, d, chin } = f;
      for (let j = Math.max(0, Math.floor((by0 - r.y0) / G)); j < gh && j * G + r.y0 <= by1 + G; j++) for (let i = Math.max(0, Math.floor((bx0 - r.x0) / G)); i < gw && i * G + r.x0 <= bx1 + G; i++) {
        const x = i * G + r.x0, y = j * G + r.y0;
        const u = (x - o.x) * a.x + (y - o.y) * a.y, t = ((x - o.x) * d.x + (y - o.y) * d.y) / chin;   // t: 눈높이 0, 턱 끝 1
        const side = u < 0 ? -1 : 1, half = f.edge[u < 0 ? 0 : 1][clamp(Math.round(t * 64), 0, 64)], q = Math.abs(u) / half;   // q: 가운데 0, 윤곽 1
        let su = 0, sv = 0, sx = 0, sy = 0;
        const pull = q < 1 ? ease(0, 1, q) : 1 - ease(1, 1.9, q);
        if (jaw) su += side * jaw * half * pull * ease(0, 0.75, t) * (1 - ease(1.02, 1.5, t));
        if (cheek) su += side * cheek * half * pull * ease(-0.45, 0.3, t) * (1 - ease(0.4, 0.95, t));
        if (length) sv += length * f.H * ease(0.5, 1, t) * (1 - ease(1.05, 1.75, t)) * (1 - ease(0.45, 1, Math.abs(u) / f.W));
        if (nose) {
          const n = (u - f.nose.u) / f.nose.r, m = Math.abs(n), k = t * chin / f.nose.v;   // k: 코끝 아래 1
          su += Math.sign(n) * nose * f.nose.r * (m < 1 ? ease(0, 1, m) : 1 - ease(1, 2, m)) * ease(0.3, 0.85, k) * (1 - ease(1.02, 1.3, k));
        }
        for (const [c, s] of [[f.eyes[0], eye], [f.eyes[1], eye], [f.mouth, mouth]]) {
          if (!s) continue;
          const m = 1 - ((x - c.x) ** 2 + (y - c.y) ** 2) / (c.r * c.r);
          if (m > 0) { sx -= (x - c.x) * s * m * m; sy -= (y - c.y) * s * m * m; }
        }
        const rim = clamp(Math.min(x, y, r.w - x, r.h - y) / (f.W * 0.12), 0, 1);   // 사진 끝이 늘어나 보이지 않게
        dx[j * gw + i] += (su * a.x + sv * d.x + sx) * rim;
        dy[j * gw + i] += (su * a.y + sv * d.y + sy) * rim;
      }
    }
    return { G, gw, dx, dy };
  }

  function render(r, look, out = document.createElement('canvas')) {
    const { rw, rh, px, smooth, skin, tone } = r, n = rw * rh;
    if (out.width !== r.w || out.height !== r.h) { out.width = r.w; out.height = r.h; }
    const g = out.getContext('2d');
    g.drawImage(r.canvas, 0, 0);
    let from = px;
    const S = (look.skin || 0) / 100 * 0.8 / 255, T = (look.tone || 0) / 100 / 255;
    if (S || T) {
      from = new Uint8ClampedArray(px);
      for (let i = 0; i < n; i++) {
        const s = skin[i] * S, t = tone[i] * T;
        if (!s && !t) continue;
        const p = i * 4, q = i * 3;
        let R = px[p] + (smooth[q] - px[p]) * s, V = px[p + 1] + (smooth[q + 1] - px[p + 1]) * s, B = px[p + 2] + (smooth[q + 2] - px[p + 2]) * s;
        if (t) {                              // 어두운 곳과 흰 곳은 두고 가운데 밝기만 올립니다.
          const l = 0.299 * R + 0.587 * V + 0.114 * B, up = t * 0.5 / 255, dull = t * 0.14;
          R += R * (255 - R) * up + (l - R) * dull; V += V * (255 - V) * up + (l - V) * dull; B += B * (255 - B) * up + (l - B) * dull;
        }
        from[p] = R; from[p + 1] = V; from[p + 2] = B;
      }
    }
    let to = from;
    if (['eye', 'jaw', 'cheek', 'length', 'nose', 'mouth'].some(k => look[k])) {
      const { G, gw, dx, dy } = bend(r, look);
      to = new Uint8ClampedArray(from);
      for (let y = 0; y < rh; y++) {
        const j = (y / G | 0) * gw, ty = y / G % 1;
        for (let x = 0; x < rw; x++) {
          const i = x / G | 0, tx = x / G - i, k = j + i, a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty;
          const mx = dx[k] * a + dx[k + 1] * b + dx[k + gw] * c + dx[k + gw + 1] * d, my = dy[k] * a + dy[k + 1] * b + dy[k + gw] * c + dy[k + gw + 1] * d;
          if (mx < 0.02 && mx > -0.02 && my < 0.02 && my > -0.02) continue;
          const fx = clamp(x + mx, 0, rw - 1.001), fy = clamp(y + my, 0, rh - 1.001), ix = fx | 0, iy = fy | 0, ux = fx - ix, uy = fy - iy;
          const w0 = (1 - ux) * (1 - uy), w1 = ux * (1 - uy), w2 = (1 - ux) * uy, w3 = ux * uy, p = (iy * rw + ix) * 4, q = p + rw * 4, z = (y * rw + x) * 4;
          to[z] = from[p] * w0 + from[p + 4] * w1 + from[q] * w2 + from[q + 4] * w3;
          to[z + 1] = from[p + 1] * w0 + from[p + 5] * w1 + from[q + 1] * w2 + from[q + 5] * w3;
          to[z + 2] = from[p + 2] * w0 + from[p + 6] * w1 + from[q + 2] * w2 + from[q + 6] * w3;
        }
      }
    }
    if (to !== px) g.putImageData(new ImageData(to, rw, rh), r.x0, r.y0);
    return out;
  }

  return { load, find, prepare, render };
})();
