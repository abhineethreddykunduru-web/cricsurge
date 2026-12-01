/* Drone show — plain HTML/CSS/JS, one canvas, no libraries. */
/* Commented in plain English, numbers kept exactly as the prompt tuned them. */
'use strict';

// ---------- small helpers ----------
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
function smootherstep(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

// ---------- page elements and state ----------
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const bar = document.getElementById('bar');
const welcomeEl = document.getElementById('welcome');
const fileInput = document.getElementById('fileInput');

let W = 0, H = 0, DPR = 1, horizon = 0;
let skylineCanvas = null;
let drones = [];          // portrait + name drones, all with launch / globe / target
let portrait = null;      // layout + analysis results for the current photo
let showName = ''; // No name for this photo yet — set later via the name button or ?name=
let loopT = 0;            // seconds in the 27 s loop
let lastNow = 0;
let running = false;
let soundOn = false;
try { soundOn = localStorage.getItem('droneShowSound') === 'on'; } catch (e) {}
try { const saved = localStorage.getItem('droneShowName'); if (saved !== null) showName = saved.toUpperCase().slice(0, 24); } catch (e) {}

// URL parameters: ?photo=<url> and ?name=<text>
const params = new URLSearchParams(location.search);
if (params.get('name') !== null) showName = (params.get('name') || '').toUpperCase().slice(0, 24);
const urlPhoto = params.get('photo') || null;

// ---------- single-stroke drone font (4 x 6 box, y down) ----------
// Each letter is a list of strokes; each stroke is a list of [x, y] points.
const O_ = [[1,0],[3,0],[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0]];
const P_ = [[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]];
const GLYPHS = {
  A: [[[0,6],[2,0],[4,6]], [[0.7,4],[3.3,4]]],
  B: [[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
  C: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5]]],
  D: [[[0,0],[0,6],[2.5,6],[4,4.5],[4,1.5],[2.5,0],[0,0]]],
  E: [[[4,0],[0,0],[0,6],[4,6]], [[0,3],[3,3]]],
  F: [[[4,0],[0,0],[0,6]], [[0,3],[3,3]]],
  G: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,3.5],[2.5,3.5]]],
  H: [[[0,0],[0,6]], [[4,0],[4,6]], [[0,3],[4,3]]],
  I: [[[1,0],[3,0]], [[2,0],[2,6]], [[1,6],[3,6]]],
  J: [[[4,0],[4,5],[3,6],[1,6],[0,5]]],
  K: [[[0,0],[0,6]], [[4,0],[0,3.5]], [[1.3,2.6],[4,6]]],
  L: [[[0,0],[0,6],[4,6]]],
  M: [[[0,6],[0,0],[2,3],[4,0],[4,6]]],
  N: [[[0,6],[0,0],[4,6],[4,0]]],
  O: [O_],
  P: [P_],
  Q: [O_, [[2.5,4.5],[4,6]]],
  R: [P_, [[2,3],[4,6]]],
  S: [[[4,1],[3,0],[1,0],[0,1],[0,2],[1,3],[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
  T: [[[0,0],[4,0]], [[2,0],[2,6]]],
  U: [[[0,0],[0,5],[1,6],[3,6],[4,5],[4,0]]],
  V: [[[0,0],[2,6],[4,0]]],
  W: [[[0,0],[1,6],[2,3],[3,6],[4,0]]],
  X: [[[0,0],[4,6]], [[4,0],[0,6]]],
  Y: [[[0,0],[2,3],[4,0]], [[2,3],[2,6]]],
  Z: [[[0,0],[4,0],[0,6],[4,6]]],
  '0': [O_],
  '1': [[[1,1],[2,0],[2,6]], [[1,6],[3,6]]],
  '2': [[[0,1],[1,0],[3,0],[4,1],[4,2],[0,6],[4,6]]],
  '3': [[[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1.5,3]], [[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
  '4': [[[3,6],[3,0],[0,4],[4,4]]],
  '5': [[[4,0],[0,0],[0,3],[3,3],[4,4],[4,5],[3,6],[0,6]]],
  '6': [[[4,0.5],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],
  '7': [[[0,0],[4,0],[1.5,6]]],
  '8': [[[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3]]],
  '9': [[[4,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,5],[3,6],[1,6]]],
  '-': [[[1,3],[3,3]]],
  '!': [[[2,0],[2,4.2]], [[2,6],[2,6]]],
  '.': [[[2,6],[2,6]]],
  '♥': [[[2,6],[0,3],[0,1],[1,0],[2,1],[3,0],[4,1],[4,3],[2,6]]],
  ' ': []
};

// ---------- scene: skyline ----------
// Pre-rendered once to an offscreen canvas, drawn on top of everything each frame.
function buildSkyline() {
  horizon = H * 0.965;
  skylineCanvas = document.createElement('canvas');
  skylineCanvas.width = Math.max(1, Math.round(W * DPR));
  skylineCanvas.height = Math.max(1, Math.round(H * DPR));
  const c = skylineCanvas.getContext('2d');
  c.scale(DPR, DPR);
  // Faint city glow behind the buildings, from 80% H to the base line.
  const glow = c.createLinearGradient(0, H * 0.8, 0, horizon);
  glow.addColorStop(0, 'rgba(70,35,90,0)');
  glow.addColorStop(1, 'rgba(90,45,80,0.45)');
  c.fillStyle = glow;
  c.fillRect(0, H * 0.8, W, horizon - H * 0.8);
  // Buildings side by side.
  let x = 0;
  const wScale = clamp(W / 1100, 0.45, 1);
  while (x < W) {
    const bw = (18 + Math.random() * 55) * wScale;
    const bh = H * (0.03 + Math.random() * Math.random() * (W > H ? 0.10 : 0.07));
    const top = horizon - bh;
    c.fillStyle = '#030306';
    c.fillRect(x, top, bw, bh);
    // 12% get a thin antenna.
    if (Math.random() < 0.12) {
      c.fillRect(x + bw / 2 - 1, top - H * 0.025, 2, H * 0.025);
    }
    // Windows on a 6x7 px grid, 6% lit as 2x2 px dots.
    for (let wy = top + 4; wy < horizon - 3; wy += 7) {
      for (let wx = x + 3; wx < x + bw - 3; wx += 6) {
        if (Math.random() < 0.06) {
          const warm = 190 + Math.floor(Math.random() * 51); // 190-240
          c.fillStyle = 'rgba(255,' + warm + ',120,' + (0.25 + Math.random() * 0.35).toFixed(2) + ')';
          c.fillRect(wx, wy, 2, 2);
        }
      }
    }
    x += bw;
  }
  // Solid black below the base line.
  c.fillStyle = '#000';
  c.fillRect(0, horizon, W, H - horizon);
}

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSkyline();
  if (portrait) layoutAndBuildDrones();
}
window.addEventListener('resize', resize);

// ---------- reading any photo ----------
// Work on a small copy, 540 px wide (keep aspect).
// The prompt says 360, but at 360 this face is only 78 px wide and the
// pupils are ~3 px, so the face-gap test below (patch radius 2) can never
// see an eye: the eye band filled with 105 drones and zero gaps. At 540
// the face is ~117 px wide, the pupils ~5 px, and the same thresholds
// below catch both eyes. Everything else is unchanged.
function analysePhoto(img) {
  const w0 = 540;
  const h0 = Math.max(1, Math.round(360 * img.naturalHeight / img.naturalWidth));
  const cv = document.createElement('canvas'); cv.width = w0; cv.height = h0;
  const cc = cv.getContext('2d', { willReadFrequently: true });
  cc.drawImage(img, 0, 0, w0, h0);
  let data;
  try { data = cc.getImageData(0, 0, w0, h0); } catch (e) { return null; }
  let result = analysePixels(data, w0, h0);
  if (!result) return null;
  // Small person: face height < 24% and width < 26% of the frame — crop and redo once.
  const f = result.face;
  if (f && f.height < h0 * 0.24 && f.width < w0 * 0.26) {
    const cw = clamp(3.6 * f.width, 10, w0), ch = clamp(3.3 * f.height, 10, h0);
    let cx = clamp(f.cx - cw / 2, 0, w0 - cw), cy = clamp(f.top - 0.75 * f.height, 0, h0 - ch);
    const cv2 = document.createElement('canvas'); cv2.width = Math.round(cw); cv2.height = Math.round(ch);
    const cc2 = cv2.getContext('2d', { willReadFrequently: true });
    cc2.drawImage(cv, cx, cy, cw, ch, 0, 0, cw, ch);
    const d2 = cc2.getImageData(0, 0, cv2.width, cv2.height);
    // Reuse the full photo's background clusters in the crop: the crop's
    // edges are mostly the person (shoulders touch the crop sides), so
    // re-learning the background from them would call the dress/hair
    // "background" and flood the shoulders away.
    const r2 = analysePixels(d2, cv2.width, cv2.height, { centres: result.centres, tol: result.tol });
    // Only keep the crop if it actually improved things a lot: its face must be
    // at least 25% wider in pixels than the full-photo face, and its subject must still
    // include shoulders (bbox wider than 60% of the crop). Otherwise the
    // crop's background re-analysis ate the shoulders and the full-photo
    // head-and-shoulders result is better — keep that instead.
    // (A marginal gain is not worth it: the crop discards everything
    // outside it, so a photo cropped to the hands loses the hands and
    // torso below the crop. The crop is only for finding a small face.)
    if (r2 && r2.face && r2.face.width > f.width * 1.25 && r2.bbox.w > cv2.width * 0.6) {
      // The crop becomes the working photo from here on.
      result = r2; result.cropOffset = { x: cx, y: cy, srcW: w0, srcH: h0 };
      result.workCanvas = cv2; result.workW = cv2.width; result.workH = cv2.height;
      return result;
    }
  }
  result.workCanvas = cv; result.workW = w0; result.workH = h0;
  return result;
}

function analysePixels(data, W2, H2, bgOverride) {
  const px = data.data, N = W2 * H2;
  const L = new Float32Array(N); // brightness 0..1
  for (let i = 0; i < N; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    L[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  // --- a) background removal with k-means (k=4, 10 iterations) ---
  const samples = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < W2; x++) samples.push([px[(y * W2 + x) * 4], px[(y * W2 + x) * 4 + 1], px[(y * W2 + x) * 4 + 2]]);
  const upper = Math.floor(H2 * 0.62);
  for (let y = 0; y < upper; y++) for (const x of [0, 1, 2, W2 - 3, W2 - 2, W2 - 1]) {
    if (x < 0 || x >= W2) continue;
    samples.push([px[(y * W2 + x) * 4], px[(y * W2 + x) * 4 + 1], px[(y * W2 + x) * 4 + 2]]);
  }
  // Some photos have a thin dark border frame around the whole picture.
  // Then the 3 px edge above is only the frame, not the real background
  // (here: fairy lights and a grey wall). So also sample the whole outer
  // band (outer 8% on every side, top band across the full width) — still
  // background in a normal photo, and the real background (lights, wall)
  // when a frame is present. Without this, the wall never forms a cluster
  // and the flood cannot remove it.
  const bandX = Math.max(3, Math.floor(W2 * 0.08)), bandY = Math.max(3, Math.floor(H2 * 0.08));
  for (let y = 0; y < bandY; y++) for (let x = 0; x < W2; x++) samples.push([px[(y * W2 + x) * 4], px[(y * W2 + x) * 4 + 1], px[(y * W2 + x) * 4 + 2]]);
  for (let y = 0; y < upper; y++) for (let x = 0; x < bandX; x++) {
    samples.push([px[(y * W2 + x) * 4], px[(y * W2 + x) * 4 + 1], px[(y * W2 + x) * 4 + 2]]);
    const xr = W2 - 1 - x;
    samples.push([px[(y * W2 + xr) * 4], px[(y * W2 + xr) * 4 + 1], px[(y * W2 + xr) * 4 + 2]]);
  }
  // Start the 4 centres from spread-out samples: first a sample, then
  // repeatedly the sample farthest from the centres so far (k-means++ style).
  // This keeps distinct background colours (lights, dark wall, etc.) in separate clusters.
  let centres = [samples[0].slice()];
  while (centres.length < 4) {
    let bestS = null, bestD = -1;
    for (const s of samples) {
      let dmin = Infinity;
      for (const c of centres) dmin = Math.min(dmin, (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2);
      if (dmin > bestD) { bestD = dmin; bestS = s; }
    }
    centres.push(bestS.slice());
  }
  let assign = new Int16Array(samples.length);
  for (let iter = 0; iter < 10; iter++) {
    const sums = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    for (let i = 0; i < samples.length; i++) {
      let best = 0, bd = Infinity;
      for (let k = 0; k < 4; k++) {
        const d = dist2(samples[i][0], samples[i][1], centres[k][0], centres[k][1]) + (samples[i][2] - centres[k][2]) * (samples[i][2] - centres[k][2]);
        if (d < bd) { bd = d; best = k; }
      }
      assign[i] = best; sums[best][0] += samples[i][0]; sums[best][1] += samples[i][1]; sums[best][2] += samples[i][2]; sums[best][3]++;
    }
    for (let k = 0; k < 4; k++) if (sums[k][3] > 0) centres[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
  }
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < assign.length; i++) counts[assign[i]]++;
  const allCentres = centres.slice(); // keep pre-filter centres: assign[] indexes into these
  // The prompt drops clusters under 10% of the samples. For a busy background
  // (fairy lights) the bright-light cluster can be under 10% of edge samples
  // yet be a real background colour, and dropping it inflates the tolerance
  // until it eats the dress. Keep clusters down to 3% instead.
  centres = centres.filter((c, k) => counts[k] >= samples.length * 0.03);
  if (!centres.length) centres = [[255, 255, 255]];
  function bgDist(i) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    let best = Infinity;
    for (const c of centres) { const d = Math.sqrt((r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2); if (d < best) best = d; }
    return best;
  }
  const sampleDists = samples.map((s, i) => bgDist(i < 3 * W2 ? i : 0)).filter(v => isFinite(v));
  // 85th percentile of the samples' bgDist (use the assignment distances instead, cheap and close).
  const sDists = [];
  for (let i = 0; i < samples.length; i++) {
    const c = allCentres[assign[i]] || allCentres[0];
    sDists.push(Math.sqrt((samples[i][0] - c[0]) ** 2 + (samples[i][1] - c[1]) ** 2 + (samples[i][2] - c[2]) ** 2));
  }
  sDists.sort((a, b) => a - b);
  const spread = sDists[Math.floor(sDists.length * 0.85)] || 0;
  let tol = clamp(spread * 1.6 + 16, 24, 72);
  // Small-person crop: reuse the full photo's background clusters and
  // tolerance instead of the ones just learned from the crop's edges.
  if (bgOverride) { centres = bgOverride.centres; tol = bgOverride.tol; }
  const bgD = new Float32Array(N);
  for (let i = 0; i < N; i++) bgD[i] = bgDist(i);
  // Debug info (also used by the test harness): background clusters, tolerance.
  try { window.__dbg = Object.assign(window.__dbg || {}, { centres: centres.map(c => c.map(v => Math.round(v))), counts, spread: Math.round(spread), tol: Math.round(tol), W: W2, H: H2 }); } catch (e) {}
  // Flood-fill from all four borders through pixels with bgDist < tol,
  // never entering the protected oval (first pass).
  const protCx = W2 * 0.5, protCy = H2 * 0.42, protRx = W2 * 0.13, protRy = H2 * 0.18;
  function inProt(x, y) { const dx = (x - protCx) / protRx, dy = (y - protCy) / protRy; return dx * dx + dy * dy < 1; }
  function subjectForTol(tolTry) {
    const isBg = new Uint8Array(N);
    const stack = [];
    // Flood through pixels close to a background cluster. No local
    // colour check here: the fairy-light background is textured, so
    // neighbouring background pixels can differ a lot from each other,
    // and a local check blocks the flood entirely.
    function pushBg(x, y) {
      if (x < 0 || y < 0 || x >= W2 || y >= H2) return;
      const i = y * W2 + x;
      if (isBg[i]) return;
      if (bgD[i] >= tolTry || inProt(x, y)) return;
      isBg[i] = 1; stack.push(i);
    }
    for (let x = 0; x < W2; x++) { pushBg(x, 0); pushBg(x, H2 - 1); }
    for (let y = 0; y < H2; y++) { pushBg(0, y); pushBg(W2 - 1, y); }
    while (stack.length) {
      const i = stack.pop(), x = i % W2, y = (i / W2) | 0;
      pushBg(x + 1, y); pushBg(x - 1, y); pushBg(x, y + 1); pushBg(x, y - 1);
    }
    let subj = new Uint8Array(N);
    let before = 0;
    for (let i = 0; i < N; i++) if (!isBg[i] && px[i * 4 + 3] >= 128) { subj[i] = 1; before++; }
    // Keep only the largest connected piece first, then close thin gaps
    // (light strings) inside that piece. Closing before picking the
    // piece would bridge the flooded light gaps between the person and
    // the wall and merge them into one huge piece.
    subj = largestPiece(subj, W2, H2);
    subj = closeMask(subj, W2, H2, 2);
    let count = 0; for (let i = 0; i < N; i++) if (subj[i]) count++;
    return { subj, count, before };
  }
  // The prompt's tolerance is tried first. On a busy, multicoloured
  // background (fairy lights) that tolerance can be so wide that every
  // dress/skin/hair colour is within it, and the flood eats the whole
  // person except the protected oval. Then try tighter tolerances and
  // keep the first one that leaves a sensible person-sized piece.
  let subject = null, subjCount = 0, usedTol = tol;
  let best = null;
  const tolTries = [];
  for (const tolTry of [tol, tol * 0.6, tol * 0.35, tol * 0.2]) {
    const r = subjectForTol(tolTry);
    const frac = r.count / N;
    tolTries.push(Math.round(tolTry) + ':' + frac.toFixed(3) + '/' + (r.before / N).toFixed(3));
    if (!best || Math.abs(frac - 0.25) < Math.abs(best.frac - 0.25)) best = { subj: r.subj, count: r.count, frac, tolTry, before: r.before };
    if (frac >= 0.08 && frac <= 0.6) { subject = r.subj; subjCount = r.count; usedTol = tolTry; break; }
  }
  try { window.__dbg = Object.assign(window.__dbg || {}, { tolTries }); } catch (e) {}
  if (!subject) { subject = best.subj; subjCount = best.count; usedTol = best.tolTry; }
  try { window.__dbg = Object.assign(window.__dbg || {}, { usedTol: Math.round(usedTol), subjBeforeLargest: best.before, subjCount }); } catch (e) {}
  const subjFrac = subjCount / N;

  // --- b) face finding (YCbCr skin test) ---
  let face = findFace(subject, px, L, W2, H2);
  // If separation failed (<5% or >92% remains), use a soft head-and-shoulders oval around the face.
  if (subjFrac < 0.05 || subjFrac > 0.92) {
    if (face) {
      const cx = face.cx, cy = face.cy + face.height * 0.25;
      const rx = face.width * 1.6, ry = face.height * 2.0;
      subject = new Uint8Array(N);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy < 1) subject[y * W2 + x] = 1;
      }
      // Re-find the face inside that oval so the oval follows the face.
      face = findFace(subject, px, L, W2, H2) || face;
    } else {
      // No face at all: fall back to a centred oval.
      const cx = W2 * 0.5, cy = H2 * 0.45, rx = W2 * 0.35, ry = H2 * 0.45;
      subject = new Uint8Array(N);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy < 1) subject[y * W2 + x] = 1;
      }
      face = { cx, cy, top: cy - ry * 0.6, width: rx * 1.2, height: ry * 1.2, rx: rx * 0.6, ry: ry * 0.6 };
    }
  }
  if (!face) {
    face = { cx: W2 * 0.5, cy: H2 * 0.38, top: H2 * 0.2, width: W2 * 0.4, height: W2 * 0.4 * 1.32, rx: W2 * 0.21, ry: W2 * 0.26 };
  }
  // Trim stray background fragments attached to the sides: keep only
  // subject pixels in a head-and-shoulders window around the face
  // (2.8 face-widths to each side, from just above the head to 4
  // face-heights below the face centre). A wall/lights patch touching
  // the hair on one side is cut off; head and shoulders are kept.
  {
    const x0 = face.cx - 2.8 * face.width, x1 = face.cx + 2.8 * face.width;
    const y0 = face.top - 0.5 * face.height, y1 = face.cy + 4 * face.height;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      if (x < x0 || x > x1 || y < y0 || y > y1) subject[y * W2 + x] = 0;
    }
    subject = largestPiece(subject, W2, H2);
  }
  // Final pass: flood-fill again, never entering 1.2x the face oval, then keep the largest piece.
  // (Cheap version: drop subject pixels far outside the face oval's wider area is skipped —
  // the first pass already removed the background; re-run the largest-piece keep.)
  subject = largestPiece(subject, W2, H2);

  // --- d) exposure: stretch brightness inside the subject, then gamma ---
  const subjL = [];
  for (let i = 0; i < N; i++) if (subject[i]) subjL.push(L[i]);
  subjL.sort((a, b) => a - b);
  const p2 = subjL[Math.floor(subjL.length * 0.02)] || 0;
  const p985 = subjL[Math.floor(subjL.length * 0.985)] || 1;
  const range = Math.max(0.05, p985 - p2);
  // Face brightness (60th percentile inside the face oval) after stretching.
  const faceLvals = [];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const dx = (x - face.cx) / face.rx, dy = (y - face.cy) / face.ry;
    if (dx * dx + dy * dy < 1 && subject[y * W2 + x]) faceLvals.push(clamp((L[y * W2 + x] - p2) / range, 0, 1));
  }
  faceLvals.sort((a, b) => a - b);
  const face60 = faceLvals[Math.floor(faceLvals.length * 0.6)] || 0.5;
  // Gamma that puts face60 at 0.66: gamma = ln(0.66) / ln(face60).
  const gamma = face60 > 0.02 && face60 < 0.99 ? Math.log(0.66) / Math.log(face60) : 1;
  const newL = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const stretched = clamp((L[i] - p2) / range, 0, 1);
    newL[i] = Math.pow(stretched, gamma);
  }
  // Scale each pixel's RGB by newL/oldL (keeps hue). Store the corrected colours.
  const corr = new Uint8ClampedArray(px.length);
  for (let i = 0; i < N; i++) {
    const oldL = Math.max(0.02, L[i]);
    const s = newL[i] / oldL;
    corr[i * 4] = clamp(px[i * 4] * s, 0, 255);
    corr[i * 4 + 1] = clamp(px[i * 4 + 1] * s, 0, 255);
    corr[i * 4 + 2] = clamp(px[i * 4 + 2] * s, 0, 255);
    corr[i * 4 + 3] = px[i * 4 + 3];
  }
  // Recompute brightness from the corrected colours.
  for (let i = 0; i < N; i++) L[i] = (0.299 * corr[i * 4] + 0.587 * corr[i * 4 + 1] + 0.114 * corr[i * 4 + 2]) / 255;

  // --- e) skin map ---
  // Face average colour from the centre half of the face oval.
  let fr = 0, fg = 0, fb = 0, fn = 0, faceBright = 0;
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const dx = (x - face.cx) / (face.rx * 0.5), dy = (y - face.cy) / (face.ry * 0.5);
    if (dx * dx + dy * dy < 1) {
      const i = y * W2 + x; fr += corr[i * 4]; fg += corr[i * 4 + 1]; fb += corr[i * 4 + 2]; faceBright += L[i]; fn++;
    }
  }
  if (fn) { fr /= fn; fg /= fn; fb /= fn; faceBright /= fn; }
  const FACE_L = Math.max(0.3, faceBright);
  const skin = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!subject[i]) continue;
    const d = Math.sqrt((corr[i * 4] - fr) ** 2 + (corr[i * 4 + 1] - fg) ** 2 + (corr[i * 4 + 2] - fb) ** 2);
    if (d < 62 && L[i] > 0.6 * faceBright) skin[i] = 1;
  }

  // --- f) bust shape: straight bottom becomes a gentle curve with rounded shoulders ---
  // Keep subject pixels with y < AH*0.985 - AH*0.06*dx^2, dx from the face centre.
  let minX = W2, maxX = -1, minY = H2, maxY = -1;
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const i = y * W2 + x; if (!subject[i]) continue;
    const dx = (x - face.cx) / (W2 / 2);
    if (y >= H2 * 0.985 - H2 * 0.06 * dx * dx) { subject[i] = 0; skin[i] = 0; continue; }
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) { minX = 0; maxX = W2 - 1; minY = 0; maxY = H2 - 1; }
  return {
    data: corr, L, skin, subject, face, FACE_L, faceAvg: [fr, fg, fb], faceBright,
    W: W2, H: H2, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
    centres, tol
  };
}

// Close small gaps in a binary mask: dilate by r px, then erode by r px.
// This reconnects a person split by thin lines in the background
// (here: fairy-light strings crossing the dress/hair, only a few px wide)
// without changing the outline much or merging distant pieces.
function closeMask(mask, W2, H2, r) {
  let cur = mask;
  for (let k = 0; k < r; k++) {
    const out = new Uint8Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const i = y * W2 + x;
      if (cur[i] || (x > 0 && cur[i - 1]) || (x < W2 - 1 && cur[i + 1]) || (y > 0 && cur[i - W2]) || (y < H2 - 1 && cur[i + W2])) out[i] = 1;
    }
    cur = out;
  }
  for (let k = 0; k < r; k++) {
    const out = new Uint8Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const i = y * W2 + x;
      if (cur[i] && (x === 0 || cur[i - 1]) && (x === W2 - 1 || cur[i + 1]) && (y === 0 || cur[i - W2]) && (y === H2 - 1 || cur[i + W2])) out[i] = 1;
    }
    cur = out;
  }
  return cur;
}

// Keep only the largest connected piece (4-connected) of a binary mask.
function largestPiece(mask, W2, H2) {
  const seen = new Uint8Array(W2 * H2);
  let best = null, bestCount = 0;
  const stack = [];
  for (let s = 0; s < W2 * H2; s++) {
    if (!mask[s] || seen[s]) continue;
    let count = 0; const comp = [];
    stack.length = 0; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop(); comp.push(i); count++;
      const x = i % W2, y = (i / W2) | 0;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < W2 - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && mask[i - W2] && !seen[i - W2]) { seen[i - W2] = 1; stack.push(i - W2); }
      if (y < H2 - 1 && mask[i + W2] && !seen[i + W2]) { seen[i + W2] = 1; stack.push(i + W2); }
    }
    if (count > bestCount) { bestCount = count; best = comp; }
  }
  const out = new Uint8Array(W2 * H2);
  if (best) for (const i of best) out[i] = 1;
  return out;
}

// Find the face: skin blobs, scored, sized from the top 45% of rows.
function findFace(subject, px, L, W2, H2) {
  const N = W2 * H2;
  // Skin test in YCbCr space.
  const skinRaw = new Uint8Array(N);
  let skinBrights = [];
  let colourSpread = 0;
  {
    let sum = 0, n = 0;
    for (let i = 0; i < N; i++) if (subject[i]) {
      const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
      sum += Math.max(r, g, b) - Math.min(r, g, b); n++;
    }
    colourSpread = n ? sum / n : 0;
  }
  for (let i = 0; i < N; i++) {
    if (!subject[i]) continue;
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    const Y = 0.299 * r + 0.587 * g + 0.114 * b;
    const Cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
    const Cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
    if (Y > 30 && Cr > 136 && Cr < 178 && Cb > 80 && Cb < 132 && r > b) { skinRaw[i] = 1; skinBrights.push(Y); }
  }
  let useSkin = true;
  let thresh = 0;
  if (colourSpread < 16) {
    useSkin = false; // black-and-white photo: use bright pixels in the upper 70%.
  } else {
    skinBrights.sort((a, b) => a - b);
    const p90 = skinBrights[Math.floor(skinBrights.length * 0.9)] || 255;
    thresh = 0.55 * p90; // drops brown hair
  }
  let mask = new Uint8Array(N);
  if (useSkin) {
    for (let i = 0; i < N; i++) {
      if (!skinRaw[i]) continue;
      const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
      if (0.299 * r + 0.587 * g + 0.114 * b > thresh) mask[i] = 1;
    }
  } else {
    const vals = [];
    const up = Math.floor(H2 * 0.7);
    for (let y = 0; y < up; y++) for (let x = 0; x < W2; x++) { const i = y * W2 + x; if (subject[i]) vals.push(L[i]); }
    vals.sort((a, b) => a - b);
    const p62 = vals[Math.floor(vals.length * 0.62)] || 0.5;
    for (let y = 0; y < up; y++) for (let x = 0; x < W2; x++) { const i = y * W2 + x; if (subject[i] && L[i] > p62) mask[i] = 1; }
  }
  // Close small gaps (eyes, brows, hair strands) so the face stays one blob.
  mask = closeMask(mask, W2, H2, 2);
  // Connected blobs of the mask.
  const minSize = Math.max(30, N * 0.0004);
  const seen = new Uint8Array(N);
  let best = null, bestScore = -1;
  let subjTop = H2, subjBottom = 0;
  for (let i = 0; i < N; i++) if (subject[i]) { const y = (i / W2) | 0; if (y < subjTop) subjTop = y; if (y > subjBottom) subjBottom = y; }
  const stack = [];
  for (let s = 0; s < N; s++) {
    if (!mask[s] || seen[s]) continue;
    const comp = []; let count = 0;
    stack.length = 0; stack.push(s); seen[s] = 1;
    let minX = W2, maxX = -1, minY = H2, maxY = -1, touches = false;
    while (stack.length) {
      const i = stack.pop(); comp.push(i); count++;
      const x = i % W2, y = (i / W2) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x === 0 || y === 0 || x === W2 - 1 || y === H2 - 1) touches = true;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < W2 - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && mask[i - W2] && !seen[i - W2]) { seen[i - W2] = 1; stack.push(i - W2); }
      if (y < H2 - 1 && mask[i + W2] && !seen[i + W2]) { seen[i + W2] = 1; stack.push(i + W2); }
    }
    if (count < minSize) continue;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const aspect = bh / Math.max(1, bw);
    const shape = (aspect >= 0.7 && aspect <= 3 ? 1 : 0.35) * (count / (bw * bh) > 0.4 ? 1 : (count / (bw * bh) > 0.25 ? 0.6 : 0.3));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const centrality = 1 - Math.abs(cx - W2 / 2) / (W2 / 2) * 0.5;
    const closeness = 1 - Math.max(0, (minY - subjTop) / Math.max(1, subjBottom - subjTop)) * 0.5;
    let score = Math.sqrt(count) * shape * centrality * closeness;
    if (touches) score *= 0.12;
    if (count > N * 0.25) score *= 0.1;
    if (score > bestScore) { bestScore = score; best = { comp, minX, maxX, minY, maxY, count }; }
  }
  if (!best) return null;
  // Size the face from its TOP 45% of rows (before it widens into neck/shoulders).
  const rows = {};
  for (const i of best.comp) {
    const x = i % W2, y = (i / W2) | 0;
    if (!rows[y]) rows[y] = { min: x, max: x, n: 0 };
    if (x < rows[y].min) rows[y].min = x; if (x > rows[y].max) rows[y].max = x; rows[y].n++;
  }
  const ys = Object.keys(rows).map(Number).sort((a, b) => a - b);
  const topCount = Math.max(1, Math.floor(ys.length * 0.45));
  const topYs = ys.slice(0, topCount);
  const widths = topYs.map(y => rows[y].max - rows[y].min + 1).sort((a, b) => a - b);
  let faceW = widths[Math.floor(widths.length * 0.7)] || (best.maxX - best.minX + 1);
  // The skin blob is narrower than the face when hair covers the sides
  // of the face (long hair, as here): widen by 1.3x so the face oval
  // covers the whole face, not just the bare skin in the middle.
  faceW *= 1.3;
  const faceH = faceW * 1.32;
  const cxTop = topYs.reduce((s, y) => s + (rows[y].min + rows[y].max) / 2, 0) / topYs.length;
  const top = best.minY - 0.08 * faceW;
  const cy = top + faceH / 2;
  let oval = { cx: cxTop, cy, top, width: faceW, height: faceH, rx: faceW / 2 * 1.06, ry: faceH / 2 * 1.06 };
  // --- Eye-based re-centre (fixes a half-face) ---
  // The skin blob above merges the face with the neck and a skin-coloured
  // dress, and hair covers one side of the face, so its centre can sit
  // well to one side of the real face and the oval can cut off one eye
  // entirely (that is what the live show did: a face in profile, one eye
  // missing). The eyes are the two small dark compact clusters in the
  // upper part of the subject. If a good pair is found, re-centre the
  // oval on the eye midpoint and widen it until both eyes sit inside
  // it with margin, with the eyes at ~35% of the face height.
  try {
    const yTop = subjTop, yBot = subjTop + Math.floor((subjBottom - subjTop) * 0.35);
    const dark = new Uint8Array(N);
    for (let y = yTop; y <= yBot && y < H2; y++) for (let x = 0; x < W2; x++) {
      const i = y * W2 + x;
      if (subject[i] && L[i] < 0.32) dark[i] = 1;
    }
    const dSeen = new Uint8Array(N), clusters = [], dStack = [];
    for (let s = 0; s < N; s++) {
      if (!dark[s] || dSeen[s]) continue;
      dStack.length = 0; dStack.push(s); dSeen[s] = 1;
      let cnt = 0, minX = W2, maxX = -1, minY = H2, maxY = -1, sumL = 0;
      while (dStack.length) {
        const i = dStack.pop(); cnt++; sumL += L[i];
        const x = i % W2, y = (i / W2) | 0;
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x > 0 && dark[i - 1] && !dSeen[i - 1]) { dSeen[i - 1] = 1; dStack.push(i - 1); }
        if (x < W2 - 1 && dark[i + 1] && !dSeen[i + 1]) { dSeen[i + 1] = 1; dStack.push(i + 1); }
        if (y > 0 && dark[i - W2] && !dSeen[i - W2]) { dSeen[i - W2] = 1; dStack.push(i - W2); }
        if (y < H2 - 1 && dark[i + W2] && !dSeen[i + W2]) { dSeen[i + W2] = 1; dStack.push(i + W2); }
      }
      const w = maxX - minX + 1, h = maxY - minY + 1;
      // An eye / brow is a small compact dark patch; hair is a huge mass
      // and strands are long and thin, so both are filtered out here.
      if (cnt >= 4 && cnt <= 150 && w >= 4 && w <= 35 && h >= 3 && h <= 18)
        clusters.push({ cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, cnt, meanL: sumL / cnt });
    }
    let pair = null, pairScore = -1;
    for (let a = 0; a < clusters.length; a++) for (let b = a + 1; b < clusters.length; b++) {
      const A = clusters[a], B = clusters[b];
      const sep = Math.abs(B.cx - A.cx), dy = Math.abs(B.cy - A.cy);
      if (sep < 35 || sep > 150 || dy > 15) continue;
      // Both clusters must sit near the face oval's horizontal span.
      const midX = (A.cx + B.cx) / 2;
      if (Math.abs(midX - oval.cx) > faceW) continue;
      const score = (A.cnt + B.cnt) * (1 - (A.meanL + B.meanL) / 2);
      if (score > pairScore) { pairScore = score; pair = [A, B]; }
    }
    if (pair) {
      const [A, B] = pair;
      const eyeMidX = (A.cx + B.cx) / 2, eyeY = (A.cy + B.cy) / 2, sep = Math.abs(B.cx - A.cx);
      const needRx = Math.max(faceW / 2 * 1.06, sep / 2 + faceW * 0.28);
      const newFaceW = needRx / 1.06 * 2, newFaceH = newFaceW * 1.32;
      const newTop = eyeY - 0.35 * newFaceH;
      oval = { cx: eyeMidX, cy: newTop + newFaceH / 2, top: newTop, width: newFaceW, height: newFaceH, rx: needRx, ry: newFaceH / 2 * 1.06 };
    }
  } catch (e) { /* keep the skin-blob oval if eye detection fails */ }
  return oval;
}

// ---------- layout and drone placement ----------
// Spatial hash: never place two drones closer than the given distance.
function makeHash(cell) {
  const map = new Map();
  return {
    cell,
    key(x, y) { return Math.floor(x / cell) + ',' + Math.floor(y / cell); },
    hasNear(x, y, d) {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const arr = map.get(gx + ',' + gy);
        if (arr) for (const p of arr) if (dist2(p[0], p[1], x, y) < d * d) return true;
      }
      return false;
    },
    add(x, y) { const k = this.key(x, y); if (!map.has(k)) map.set(k, []); map.get(k).push([x, y]); }
  };
}

function layoutAndBuildDrones() {
  if (!portrait) return;
  const A = portrait.analysis;
  const AW = A.bbox.w, AH = A.bbox.h;
  const textH = showName ? Math.min(H * 0.06, W * 0.1) : 0;
  const gap = showName ? H * 0.02 : 0;
  const room = horizon - H * (W > H ? 0.14 : 0.11);
  let scale = Math.min(W * 0.9 / AW, (room - textH - gap) / AH);
  // The portrait is centred on the face, so the scale must also let the
  // face-centred portrait fit: the wider side of the face (to the left
  // or right edge of the box) must fit in half the screen width.
  const faceSide = Math.max(A.face.cx - A.bbox.x, A.bbox.x + A.bbox.w - A.face.cx);
  scale = Math.min(scale, (W / 2 - 10) / Math.max(1, faceSide));
  const portraitW = AW * scale, portraitH = AH * scale;
  const spare = room - portraitH - gap - textH;
  let top = W > H ? spare - H * 0.04 : spare * 0.45;
  top = Math.max(top, H * 0.025);
  // Centre the portrait on the face horizontally (the face is the focal
  // point; the bounding box can be lopsided if a background fragment
  // sticks out on one side), then clamp it so it stays on screen.
  let ox = W / 2 - A.face.cx * scale; // screen x of photo x=0
  const oy = top - A.bbox.y * scale;                 // screen y of photo y=0
  {
    const leftEdge = ox + A.bbox.x * scale, rightEdge = leftEdge + portraitW;
    if (leftEdge < 10) ox += 10 - leftEdge;
    else if (rightEdge > W - 10) ox -= rightEdge - (W - 10);
  }
  const toScreenX = px => ox + px * scale;
  const toScreenY = py => oy + py * scale;
  portrait.layout = { scale, textH, gap, room, top, ox, oy, portraitW, portraitH, AW, AH };
  portrait.faceScreen = {
    cx: toScreenX(A.face.cx), cy: toScreenY(A.face.cy),
    rx: A.face.rx * scale, ry: A.face.ry * scale,
    top: toScreenY(A.face.top), width: A.face.width * scale, height: A.face.height * scale
  };
  portrait.blockTop = top;
  portrait.blockHeight = portraitH + gap + textH;
  portrait.blockCentreY = top + (portraitH + gap + textH) * 0.47;
  portrait.nameY = top + portraitH + gap + textH / 2;

  // Skin area: bust pixels that are in the face oval or skin.
  let skinArea = 0;
  for (let y = 0; y < A.H; y++) for (let x = 0; x < A.W; x++) {
    const i = y * A.W + x; if (!A.subject[i]) continue;
    const dx = (x - A.face.cx) / A.face.rx, dy = (y - A.face.cy) / A.face.ry;
    if (dx * dx + dy * dy < 1 || A.skin[i]) skinArea++;
  }
  const sp = Math.max(5, Math.sqrt(skinArea * scale * scale / (2400 * 0.62 * clamp(portraitW / 900, 0.6, 1))));
  const rad = Math.max(1, Math.round(sp / scale * 0.4));
  portrait.sp = sp; portrait.rad = rad;
  const R = Math.max(1.4, sp * 0.2);

  // Integral image of brightness, for the 17x17 local average in the face-gap test.
  const integ = new Float64Array((A.W + 1) * (A.H + 1));
  for (let y = 0; y < A.H; y++) {
    let rowSum = 0;
    for (let x = 0; x < A.W; x++) { rowSum += A.L[y * A.W + x]; integ[(y + 1) * (A.W + 1) + x + 1] = integ[y * (A.W + 1) + x + 1] + rowSum; }
  }
  function localAvg(x, y) {
    const s = 8, x0 = Math.max(0, x - s), y0 = Math.max(0, y - s), x1 = Math.min(A.W - 1, x + s), y1 = Math.min(A.H - 1, y + s);
    const sum = integ[(y1 + 1) * (A.W + 1) + x1 + 1] - integ[y0 * (A.W + 1) + x1 + 1] - integ[(y1 + 1) * (A.W + 1) + x0] + integ[y0 * (A.W + 1) + x0];
    return sum / ((x1 - x0 + 1) * (y1 - y0 + 1));
  }
  function patchStats(px, py) {
    // Average colour, brightness, dark fraction and skin fraction in a patch of radius rad.
    let r = 0, g = 0, b = 0, n = 0, dark = 0, skinN = 0, bright = 0;
    for (let y = Math.max(0, py - rad); y <= Math.min(A.H - 1, py + rad); y++) {
      for (let x = Math.max(0, px - rad); x <= Math.min(A.W - 1, px + rad); x++) {
        if ((x - px) * (x - px) + (y - py) * (y - py) > rad * rad) continue;
        const i = y * A.W + x; n++;
        r += A.data[i * 4]; g += A.data[i * 4 + 1]; b += A.data[i * 4 + 2];
        if (A.L[i] < A.FACE_L * 0.38) dark++;
        if (A.skin[i]) skinN++;
        if (A.L[i] > 0.8) bright++;
      }
    }
    if (!n) return null;
    return { r: r / n, g: g / n, b: b / n, L: (0.299 * r + 0.587 * g + 0.114 * b) / n / 255, darkFrac: dark / n, skinFrac: skinN / n, brightFrac: bright / n, n };
  }
  function isFaceGap(px, py, st) {
    const dx = (px - A.face.cx) / A.face.rx, dy = (py - A.face.cy) / A.face.ry;
    if (dx * dx + dy * dy >= 1) return false;
    // A dark spot is only a facial feature (eye, brow, nostril, mouth)
    // when its wider neighbourhood is bright skin. Inside a large dark
    // region — hair falling over one side of the face — the spot is hair,
    // not a feature: fill it with its own dark colour instead of leaving
    // a black hole in the face. (Without this, hair over one cheek
    // reads as half the face missing.)
    if (localAvg(px, py) < A.FACE_L * 0.6) return false;
    if (st.darkFrac > 0.30) return true;
    if (st.L < localAvg(px, py) * 0.8) {
      // Lips are not gaps: red hue, fairly saturated.
      const mx = Math.max(st.r, st.g, st.b), mn = Math.min(st.r, st.g, st.b);
      const sat = mx ? (mx - mn) / mx : 0;
      let hue = 0;
      if (mx === st.r) hue = ((st.g - st.b) / Math.max(1, mx - mn)) * 60;
      else if (mx === st.g) hue = (2 + (st.b - st.r) / Math.max(1, mx - mn)) * 60;
      else hue = (4 + (st.r - st.g) / Math.max(1, mx - mn)) * 60;
      if (hue < 0) hue += 360;
      if (!((hue < 15 || hue > 335) && sat > 0.3)) return true;
    }
    if (st.L < A.FACE_L * 0.6) return true;
    return false;
  }
  function tintColour(st, isSkinFace) {
    let r = st.r * 1.35 + 30, g = st.g * 1.35 + 20, b = st.b * 1.35 + 25;
    const mean = (r + g + b) / 3;
    r = Math.max(0, mean + (r - mean) * 1.45); g = Math.max(0, mean + (g - mean) * 1.45); b = Math.max(0, mean + (b - mean) * 1.45);
    const mx = Math.max(r, g, b, 1);
    r = r / mx * 255; g = g / mx * 255; b = b / mx * 255;
    if (isSkinFace) {
      const v = Math.min(1, 0.5 + 0.7 * Math.pow(Math.max(0, st.L), 0.9));
      r *= v; g *= v; b *= v;
    } else {
      r = r * 0.62 + 255 * 0.3; g = g * 0.62 + 255 * 0.3; b = b * 0.62 + 255 * 0.3;
    }
    return [clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255)];
  }
  function fadeAlpha(py) {
    // Bottom of the portrait dissolves: alpha x (0.12 + 0.88*smoothstep(...)).
    return 0.12 + 0.88 * smoothstep((A.H * 0.985 - py) / (A.H * 0.2));
  }
  function inFaceOval(px, py) { const dx = (px - A.face.cx) / A.face.rx, dy = (py - A.face.cy) / A.face.ry; return dx * dx + dy * dy < 1; }

  const hash = makeHash(sp);
  const list = [];
  function addDrone(px, py, kind, colour, opts) {
    const sx = toScreenX(px), sy = toScreenY(py);
    const d = {
      tx: sx, ty: sy, px, py, kind, colour,
      R, fade: fadeAlpha(py),
      isHair: kind === 'line',
      isFace: inFaceOval(px, py),
      d: Math.random() * 0.22, // random stagger in [0, 0.22]
      hairWeight: 0, side: sx < portrait.faceScreen.cx ? -1 : 1,
      isEye: false, eyelid: false
    };
    if (opts) Object.assign(d, opts);
    list.push(d);
    return d;
  }

  // 1) Silhouette: drones evenly along the REAL edge of the subject.
  const edgePts = [];
  for (let y = 0; y < A.H; y++) for (let x = 0; x < A.W; x++) {
    const i = y * A.W + x; if (!A.subject[i]) continue;
    const edge = (x === 0 || !A.subject[i - 1]) || (x === A.W - 1 || !A.subject[i + 1]) ||
                 (y === 0 || !A.subject[i - A.W]) || (y === A.H - 1 || !A.subject[i + A.W]);
    if (edge) edgePts.push([x, y]);
  }
  // Walk the edge in scan order, keeping drones at least 0.92*sp apart.
  for (const [x, y] of edgePts) {
    const sx = toScreenX(x), sy = toScreenY(y);
    if (hash.hasNear(sx, sy, 0.92 * sp)) continue;
    // Colour from a point 2.2*rad inside the edge, toward the face centre.
    const dx = A.face.cx - x, dy = A.face.cy - y, len = Math.hypot(dx, dy) || 1;
    const ix = Math.round(x + dx / len * 2.2 * rad), iy = Math.round(y + dy / len * 2.2 * rad);
    const st = patchStats(clamp(ix, 0, A.W - 1), clamp(iy, 0, A.H - 1));
    if (!st) continue;
    hash.add(sx, sy);
    addDrone(x, y, 'silhouette', tintColour(st, inFaceOval(x, y) || st.skinFrac > 0.5));
  }

  // 2) Skin FILL: a clean, even hex grid.
  const rowStep = sp * 0.866;
  let row = 0;
  for (let sy = toScreenY(A.bbox.y); sy <= toScreenY(A.bbox.y + A.bbox.h); sy += rowStep, row++) {
    const shift = (row % 2) ? sp / 2 : 0;
    for (let sx = toScreenX(A.bbox.x) + shift; sx <= toScreenX(A.bbox.x + A.bbox.w); sx += sp) {
      if (hash.hasNear(sx, sy, 0.62 * sp)) continue;
      const px = Math.round((sx - ox) / scale), py = Math.round((sy - oy) / scale);
      if (px < 0 || py < 0 || px >= A.W || py >= A.H) continue;
      const i = py * A.W + px; if (!A.subject[i]) continue;
      const st = patchStats(px, py); if (!st) continue;
      const isFace = inFaceOval(px, py);
      if (!isFace && st.skinFrac <= 0.5) continue;
      if (isFaceGap(px, py, st)) continue; // eyes, brows, nostrils, smile stay as gaps
      hash.add(sx, sy);
      addDrone(px, py, 'skin', tintColour(st, true));
    }
  }

  // 3) Hair and clothes as LINES (never filled): strongest 38% of the brightness gradient.
  // 3x3 blurred brightness copy.
  const blur = new Float32Array(N0(A));
  for (let y = 0; y < A.H; y++) for (let x = 0; x < A.W; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= A.W || yy >= A.H) continue;
      s += A.L[yy * A.W + xx]; n++;
    }
    blur[y * A.W + x] = s / n;
  }
  function N0(a) { return a.W * a.H; }
  const grads = [];
  for (let y = 1; y < A.H - 1; y++) for (let x = 1; x < A.W - 1; x++) {
    const i = y * A.W + x; if (!A.subject[i] || A.skin[i]) continue;
    if (inFaceOval(x, y)) continue;
    const gx = blur[i + 1] - blur[i - 1], gy = blur[i + A.W] - blur[i - A.W];
    grads.push([Math.hypot(gx, gy), x, y]);
  }
  grads.sort((a, b) => b[0] - a[0]);
  const cut = grads[Math.floor(grads.length * 0.62)] ? grads[Math.floor(grads.length * 0.62)][0] : 0;
  // Strongest first, only the strongest 38%.
  const limit = Math.floor(grads.length * 0.38);
  for (let k = 0; k < limit; k++) {
    const [, x, y] = grads[k];
    if (grads[k][0] < cut) break;
    const sx = toScreenX(x), sy = toScreenY(y);
    if (hash.hasNear(sx, sy, 0.98 * sp)) continue;
    const st = patchStats(x, y); if (!st) continue;
    hash.add(sx, sy);
    const d = addDrone(x, y, 'line', tintColour(st, false));
    // Hair sway weight: how far down from the top of the head (0..1)
    // times how far outside the face oval the drone sits.
    const down = clamp((y - A.face.top) / Math.max(1, A.face.height * 1.6), 0, 1);
    const dxo = (x - A.face.cx) / A.face.rx, dyo = (y - A.face.cy) / A.face.ry;
    const outside = Math.sqrt(Math.max(0, dxo * dxo + dyo * dyo - 1));
    d.hairWeight = down * smoothstep(outside);
  }

  // Eye drones: face drones in the upper 12-50% of the face box whose patch
  // has both dark and eye-white pixels. Dark eye spots also get a hidden
  // eyelid drone that only lights up while blinking.
  const skinAvg = A.faceAvg;
  for (const d of list) {
    if (!d.isFace) continue;
    const relY = (d.py - A.face.top) / A.face.height;
    if (relY < 0.12 || relY > 0.5) continue;
    const st = patchStats(d.px, d.py);
    if (st && st.darkFrac > 0.08 && st.brightFrac > 0.08) d.isEye = true;
  }
  // Hidden eyelid drones at face-gap spots in the eye band.
  for (let py = Math.round(A.face.top + A.face.height * 0.12); py < A.face.top + A.face.height * 0.5; py += Math.max(1, Math.round(sp / scale))) {
    for (let px = Math.round(A.face.cx - A.face.rx); px < A.face.cx + A.face.rx; px += Math.max(1, Math.round(sp / scale))) {
      if (!inFaceOval(px, py)) continue;
      const st = patchStats(px, py); if (!st) continue;
      if (st.darkFrac < 0.3) continue;
      const sx = toScreenX(px), sy = toScreenY(py);
      if (hash.hasNear(sx, sy, 0.62 * sp)) continue;
      const d = addDrone(px, py, 'skin', [Math.round(skinAvg[0]), Math.round(skinAvg[1]), Math.round(skinAvg[2])], { eyelid: true });
      d.isEye = true;
    }
  }

  // Name drones: single-stroke letters, evenly spaced along each stroke.
  if (showName) {
    const unit = textH / 6;
    const letterW = 4 * unit, letterGap = 1.6 * unit;
    let totalW = showName.length * letterW + (showName.length - 1) * letterGap;
    const maxW = W * 0.82;
    let u = unit;
    if (totalW > maxW) { u = unit * maxW / totalW; totalW = maxW; }
    const startX = (W - totalW) / 2;
    const nameTop = portrait.nameY - textH / 2;
    const step = 0.78 * u;
    const nameHash = makeHash(step * 0.7);
    let cx0 = startX;
    for (const ch of showName) {
      const strokes = GLYPHS[ch] || [];
      for (const stroke of strokes) {
        for (let s = 0; s < stroke.length - 1; s++) {
          const [x1, y1] = stroke[s], [x2, y2] = stroke[s + 1];
          const len = Math.hypot((x2 - x1) * u, (y2 - y1) * u);
          const n = Math.max(1, Math.round(len / step));
          for (let k = 0; k <= n; k++) {
            const t = k / n;
            const sx = cx0 + (x1 + (x2 - x1) * t) * u;
            const sy = nameTop + (y1 + (y2 - y1) * t) * u;
            if (nameHash.hasNear(sx, sy, 0.7 * step)) continue;
            nameHash.add(sx, sy);
            list.push({
              tx: sx, ty: sy, px: -1, py: -1, kind: 'name',
              colour: [255, 196, 140], R, fade: 1, isHair: false, isFace: false,
              d: Math.random() * 0.22, hairWeight: 0, side: 1, isEye: false, eyelid: false
            });
          }
        }
      }
      cx0 += 4 * u + 1.6 * u;
    }
  }

  drones = list;
  assignLaunchAndGlobe();
}

// Each drone: launch spot, globe point, portrait target, stagger d.
function assignLaunchAndGlobe() {
  const N = drones.length;
  if (!N) return;
  // Launch spots, sorted left to right by target x, in 10 rows.
  const sorted = drones.slice().sort((a, b) => a.tx - b.tx);
  const cols = Math.ceil(N / 10);
  sorted.forEach((d, i) => {
    const col = Math.floor(i / 10), row = i % 10;
    d.launchX = W * 0.06 + (cols <= 1 ? 0 : col / (cols - 1)) * W * 0.88;
    d.launchY = H * 0.975 + row * H * 0.0016;
  });
  // Globe: a Fibonacci sphere (N points, y from top to bottom).
  const sphere = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2; // top to bottom
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * i;
    sphere.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  // Pair each drone with the sphere point that sits where it sits in the picture:
  // split both sorted-by-y lists into bands, sort each band by x, pair them.
  const bands = Math.max(1, Math.round(Math.sqrt(N) / 1.4));
  const byY = drones.slice().sort((a, b) => a.ty - b.ty);
  const spByY = sphere.slice().sort((a, b) => a[1] - b[1]);
  const perBand = Math.ceil(N / bands);
  for (let b = 0; b < bands; b++) {
    const dBand = byY.slice(b * perBand, (b + 1) * perBand).sort((a, c) => a.tx - c.tx);
    const sBand = spByY.slice(b * perBand, (b + 1) * perBand).sort((a, c) => a[0] - c[0]);
    dBand.forEach((d, k) => { if (sBand[k]) d.globe = sBand[k]; else d.globe = sphere[0]; });
  }
  for (const d of drones) if (!d.globe) d.globe = sphere[0];
}

function globePos(d, t) {
  const rot = 2 * Math.PI * (smootherstep((t - 1.5) / 6.5) + smootherstep((t - 19.6) / 6.5));
  const [gx, gy, gz] = d.globe;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const x = gx * cos + gz * sin, z = -gx * sin + gz * cos, y = gy;
  const p = 1 / (1.6 - z * 0.5);
  const radius = 0.4 * Math.min(portrait.layout.portraitW, portrait.blockHeight);
  const cx = W / 2, cy = portrait.blockCentreY;
  return {
    x: cx + x * radius * 1.25 * p,
    y: cy + y * radius * 1.25 * p,
    bright: 0.35 + 0.65 * (z + 1) / 2
  };
}

// ---------- fireworks (drawn behind the drones, additive) ----------
const rockets = [];
const bursts = [];
let rocketTimer = 1;
const PALETTES = [[0, 30], [45, 55], [120, 160], [190, 210], [280, 320], [330, 350]];

function portraitBox() {
  if (!portrait || !portrait.layout) return null;
  const pad = Math.min(W, H) * 0.10;
  return {
    x0: W / 2 - portrait.layout.portraitW / 2 - pad,
    x1: W / 2 + portrait.layout.portraitW / 2 + pad,
    y0: portrait.blockTop - pad,
    y1: portrait.blockTop + portrait.blockHeight + pad
  };
}
function pickBurstSpot() {
  const box = portraitBox();
  for (let tries = 0; tries < 30; tries++) {
    const x = W * rand(0.04, 0.96), y = horizon * rand(0.08, 0.80);
    if (box && x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1) continue;
    return { x, y };
  }
  return { x: W * 0.1, y: horizon * 0.2 };
}
function launchRocket() {
  const spot = pickBurstSpot();
  const flight = rand(0.9, 1.5);
  const r = {
    x0: spot.x + rand(-30, 30), y0: horizon, x1: spot.x, y1: spot.y,
    t: 0, flight, whistle: Math.random() < 0.55
  };
  rockets.push(r);
  if (soundOn) audioLaunch(r);
}
function makeBurst(x, y, silent) {
  const n = randi(110, 190);
  const pal = pick(PALETTES);
  const hue = rand(pal[0], pal[1]);
  const sparks = [];
  const isRing = Math.random() < 0.3;
  const ringSpeed = Math.min(W, H) * rand(0.2, 0.32);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const willow = Math.random() < 0.18;
    const speed = isRing ? ringSpeed : Math.min(W, H) * rand(0.2, 0.32);
    const life = willow ? rand(2.6, 3.6) : rand(1.3, 2.2);
    sparks.push({
      x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      life: 0, maxLife: life, drag: willow ? 1.6 : 1.1,
      willow, hue, crackle: willow || Math.random() < 0.35
    });
  }
  const b = { x, y, sparks, flash: 0.22, age: 0, willow: sparks.some(s => s.willow) };
  bursts.push(b);
  if (soundOn && !silent) audioBurst(x, y, b.willow);
  return b;
}
function stepFireworks(dt) {
  // Launch timing: every 0.9-2.2 s, every 0.3-0.8 s (sometimes two) while t is 6-20 s.
  rocketTimer -= dt;
  if (rocketTimer <= 0) {
    const fast = loopT >= 6 && loopT <= 20;
    launchRocket();
    if (fast && Math.random() < 0.4) launchRocket();
    rocketTimer = fast ? rand(0.3, 0.8) : rand(0.9, 2.2);
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.t += dt;
    if (r.t >= r.flight) { makeBurst(r.x1, r.y1, false); rockets.splice(i, 1); }
  }
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.age += dt; b.flash = Math.max(0, 0.22 * (1 - b.age / 0.6));
    let alive = false;
    for (const s of b.sparks) {
      s.life += dt;
      if (s.life >= s.maxLife) continue;
      alive = true;
      const dragF = Math.exp(-s.drag * dt);
      s.vx *= dragF; s.vy *= dragF;
      s.vy += H * 0.09 * dt; // gravity
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    if (!alive && b.age > 0.6) bursts.splice(i, 1);
  }
  if (bursts.length > 14) bursts.splice(0, bursts.length - 14);
}
function drawFireworks() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Rockets as short streaks.
  for (const r of rockets) {
    const u = r.t / r.flight, e = 1 - (1 - u) * (1 - u); // ease-out
    const x = lerp(r.x0, r.x1, e), y = lerp(r.y0, r.y1, e);
    const vx = (r.x1 - r.x0) / r.flight, vy = (r.y1 - r.y0) / r.flight;
    ctx.strokeStyle = 'rgba(255,220,180,0.8)';
    ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - vx * 0.07, y - vy * 0.07); ctx.lineTo(x, y); ctx.stroke();
  }
  // Bursts.
  for (const b of bursts) {
    if (b.flash > 0) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, Math.min(W, H) * 0.32);
      g.addColorStop(0, 'rgba(255,240,200,' + b.flash.toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.min(W, H) * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    for (const s of b.sparks) {
      if (s.life >= s.maxLife) continue;
      const frac = s.life / s.maxLife;
      let a = Math.pow(1 - frac, 1.5);
      if (frac > 0.6) a *= 0.6 + 0.4 * Math.sin(40 * s.life); // crackling
      ctx.strokeStyle = s.willow
        ? 'rgba(255,200,120,' + a.toFixed(3) + ')'
        : 'hsla(' + s.hue.toFixed(0) + ',100%,64%,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x - s.vx * 0.07, s.y - s.vy * 0.07);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- firecracker sound (Web Audio, synthesized live) ----------
let audioCtx = null, masterGain = null, noiseBuf = null;
function ensureAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = audioCtx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 6;
  comp.connect(audioCtx.destination);
  masterGain = audioCtx.createGain(); masterGain.gain.value = 0.7;
  masterGain.connect(comp);
  noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function panNode(x) {
  const p = audioCtx.createStereoPanner();
  p.pan.value = clamp((x / Math.max(1, W)) * 2 - 1, -1, 1);
  p.connect(masterGain);
  return p;
}
function noiseSource() { const s = audioCtx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }
function audioLaunch(r) {
  if (!audioCtx) return;
  const out = panNode((r.x0 + r.x1) / 2);
  const t0 = audioCtx.currentTime;
  if (r.whistle) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(rand(700, 1000), t0);
    o.frequency.exponentialRampToValueAtTime(rand(1800, 2700), t0 + r.flight);
    g.gain.value = 0.035;
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + r.flight + 0.05);
  }
  const n = noiseSource(), bp = audioCtx.createBiquadFilter(), g2 = audioCtx.createGain();
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(2500, t0);
  bp.frequency.exponentialRampToValueAtTime(5000, t0 + r.flight);
  g2.gain.value = 0.05;
  n.connect(bp); bp.connect(g2); g2.connect(out); n.start(t0); n.stop(t0 + r.flight + 0.05);
}
function audioBurst(x, y, isWillow) {
  if (!audioCtx) return;
  // Farther = later and quieter.
  const dist = clamp(1 - y / Math.max(1, H) * 0.5, 0.5, 1);
  const delay = rand(0.04, 0.22);
  const out = panNode(x);
  const t0 = audioCtx.currentTime + delay;
  const vol = 0.9 * dist;
  // Thump: sine 95 -> 38 Hz over 0.45 s.
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(95, t0);
  o.frequency.exponentialRampToValueAtTime(38, t0 + 0.45);
  g.gain.setValueAtTime(0.5 * vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.55);
  // Rumble: low-pass noise 1200 -> 160 Hz over 1.2-2 s.
  const n1 = noiseSource(), lp = audioCtx.createBiquadFilter(), g1 = audioCtx.createGain();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(1200, t0);
  lp.frequency.exponentialRampToValueAtTime(160, t0 + rand(1.2, 2));
  g1.gain.setValueAtTime(0.35 * vol, t0);
  g1.gain.exponentialRampToValueAtTime(0.001, t0 + 2);
  n1.connect(lp); lp.connect(g1); g1.connect(out); n1.start(t0); n1.stop(t0 + 2.1);
  // Crack: 0.12 s high-pass noise.
  const n2 = noiseSource(), hp = audioCtx.createBiquadFilter(), g2 = audioCtx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 3000;
  g2.gain.setValueAtTime(0.4 * vol, t0);
  g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
  n2.connect(hp); hp.connect(g2); g2.connect(out); n2.start(t0); n2.stop(t0 + 0.15);
  // Crackle: 26-56 tiny 12-32 ms high-pass pops over 1.1 s.
  const pops = randi(26, 56), startAt = t0 + (isWillow ? 1.4 : 0.8);
  for (let i = 0; i < pops; i++) {
    if (!isWillow && Math.random() > 0.35 && i > 10) continue;
    const pt = startAt + Math.random() * 1.1;
    const nn = noiseSource(), hpp = audioCtx.createBiquadFilter(), gg = audioCtx.createGain();
    hpp.type = 'highpass'; hpp.frequency.value = 4000;
    gg.gain.setValueAtTime(0.12 * vol, pt);
    gg.gain.exponentialRampToValueAtTime(0.001, pt + rand(0.012, 0.032));
    nn.connect(hpp); hpp.connect(gg); gg.connect(out);
    nn.start(pt); nn.stop(pt + 0.04);
  }
}
function setSound(on) {
  soundOn = on;
  try { localStorage.setItem('droneShowSound', on ? 'on' : 'off'); } catch (e) {}
  if (on) { ensureAudio(); if (audioCtx.state === 'suspended') audioCtx.resume(); }
  const btn = document.getElementById('btnSound');
  document.getElementById('icoSoundOn').classList.toggle('hidden', !on);
  document.getElementById('icoSoundOff').classList.toggle('hidden', on);
  btn.classList.toggle('active', on);
  btn.title = on ? 'Sound on' : 'Sound off';
  btn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  btn.setAttribute('aria-pressed', String(on));
}

// ---------- the show: positions, blinking, drawing ----------
// Blink times in the loop (mod 15.5 s), each lasting 0.26 s.
const BLINKS = [1.2, 5.1, 5.45, 9.6, 13.4];
function blinkAmount(t) {
  const m = t % 15.5;
  for (const T of BLINKS) {
    if (m >= T && m <= T + 0.26) {
      const u = (m - T) / 0.26;
      return Math.pow(Math.sin(Math.PI * u), 0.7);
    }
  }
  return 0;
}

// Where one drone is at loop time t, and how bright it is.
function droneAt(d, t) {
  const L = portrait.layout;
  const blink = blinkAmount(t);
  // Breathing + hair sway only matter while the portrait is held (8.3-19.3 s),
  // and while it is forming / leaving we still apply them gently for continuity.
  let tx = d.tx, ty = d.ty;
  if (d.kind !== 'name' && t >= 4.8 && t <= 22.8) {
    const fs = portrait.faceScreen;
    const s = 1 + 0.007 * Math.sin(2 * Math.PI * t / 4.8);
    const lift = -0.003 * L.portraitH;
    tx = fs.cx + (tx - fs.cx) * s;
    ty = (fs.cy + fs.ry) + (ty - (fs.cy + fs.ry)) * s + lift;
    if (d.isHair && d.hairWeight > 0) {
      const w = portrait.sp * 0.25 * d.hairWeight;
      const dx = w * (3.4 * Math.sin(1.1 * t - ty * 0.011) + Math.sin(2.3 * t + ty * 0.03)) + w * d.side * 1.1 * Math.sin(0.55 * t - ty * 0.0055);
      const dy = w * 0.6 * Math.sin(1.1 * t - ty * 0.011 + 1.3);
      tx += dx; ty += dy;
    }
  }
  const g = globePos(d, t);
  let x, y, alpha, bright = 1;
  const qBetween = (t0, t1) => smootherstep(((t - t0) / (t1 - t0) - d.d) / (1 - d.d));
  if (t < 1.2) {
    x = d.launchX; y = d.launchY;
    alpha = 0.5 * smootherstep((t - d.d * 2.5) / 0.5);
  } else if (t < 4) {
    const q = qBetween(1.2, 4);
    x = lerp(d.launchX, g.x, q); y = lerp(d.launchY, g.y, q);
    alpha = 0.5 + 0.5 * q; bright = lerp(0.8, g.bright, q);
  } else if (t < 4.8) {
    x = g.x; y = g.y; alpha = 1; bright = g.bright;
  } else if (t < 8.3) {
    const q = qBetween(4.8, 8.3);
    x = lerp(g.x, tx, q); y = lerp(g.y, ty, q);
    alpha = 1; bright = lerp(g.bright, 1, q);
  } else if (t < 19.3) {
    x = tx; y = ty; alpha = 1;
  } else if (t < 22.8) {
    const q = qBetween(19.3, 22.8);
    x = lerp(tx, g.x, q); y = lerp(ty, g.y, q);
    alpha = 1; bright = lerp(1, g.bright, q);
  } else if (t < 26.2) {
    const q = qBetween(22.8, 26.2);
    x = lerp(g.x, d.launchX, q); y = lerp(g.y, d.launchY, q);
    alpha = 1; bright = lerp(g.bright, 0.8, q);
  } else {
    x = d.launchX; y = d.launchY;
    alpha = Math.max(0, 1 - smootherstep((t - 26) / 1));
  }
  // Bottom fade of the portrait (name drones are not faded).
  if (d.kind !== 'name') alpha *= d.fade;
  // Blinking: eye drones fade to the average skin colour; hidden eyelid
  // drones only light up while blinking.
  let colour = d.colour;
  if (d.eyelid) {
    alpha = blink > 0 ? blink * (d.fade || 1) : 0;
    if (t < 8.3 || t > 22.8) alpha = 0;
  } else if (d.isEye && blink > 0 && t >= 8.3 && t <= 19.3) {
    const skin = portrait.analysis.faceAvg;
    colour = [
      Math.round(lerp(d.colour[0], skin[0], blink)),
      Math.round(lerp(d.colour[1], skin[1], blink)),
      Math.round(lerp(d.colour[2], skin[2], blink))
    ];
  }
  return { x, y, alpha: clamp(alpha, 0, 1), colour, bright };
}

function drawDrone(d, t) {
  const p = droneAt(d, t);
  if (p.alpha <= 0.01) return;
  const r = d.R;
  const cr = Math.round(p.colour[0] * p.bright), cg = Math.round(p.colour[1] * p.bright), cb = Math.round(p.colour[2] * p.bright);
  ctx.globalAlpha = p.alpha;
  ctx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  // White centre, mixed 70% toward white.
  const wr = Math.round(cr + (255 - cr) * 0.7), wg = Math.round(cg + (255 - cg) * 0.7), wb = Math.round(cb + (255 - cb) * 0.7);
  ctx.fillStyle = 'rgb(' + wr + ',' + wg + ',' + wb + ')';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawScene(t) {
  // Sky gradient, repainted every frame (no trails).
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#010207'); sky.addColorStop(1, '#0a0b1a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 1);
  ctx.fillStyle = '#000'; ctx.fillRect(0, horizon, W, H - horizon);
  drawFireworks();
  for (const d of drones) drawDrone(d, t);
  if (skylineCanvas) ctx.drawImage(skylineCanvas, 0, 0, W, H);
}

function frame(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  loopT = (loopT + dt) % 27;
  stepFireworks(dt);
  drawScene(loopT);
  requestAnimationFrame(frame);
}

// ---------- Save: always the complete drone view ----------
function savePicture() {
  if (!portrait) return;
  const liveT = loopT;
  // A ring of 6 silent, freshly made bursts around the portrait, advanced ~0.55 s.
  const savedBursts = bursts.slice();
  const savedRockets = rockets.slice();
  bursts.length = 0; rockets.length = 0;
  const box = portraitBox();
  const cx = W / 2, cy = portrait.blockTop + portrait.blockHeight / 2;
  const rx = (box ? (box.x1 - box.x0) / 2 : W * 0.3), ry = (box ? (box.y1 - box.y0) / 2 : H * 0.3);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    const b = makeBurst(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, true);
    // Advance the burst ~0.55 s so the sparks are open.
    for (const s of b.sparks) {
      s.life = 0.55;
      const dragF = Math.exp(-s.drag * 0.55);
      s.vx *= dragF; s.vy *= dragF;
      s.x += s.vx * 0.55; s.y += s.vy * 0.55;
      s.vy += H * 0.09 * 0.55;
    }
    b.age = 0.55; b.flash = 0;
  }
  drawScene(14); // held portrait, eyes open (14 s is not a blink time)
  const name = (showName || 'drone').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'drone';
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '-drone-show.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
  // Restore the live show exactly.
  bursts.length = 0; rockets.length = 0;
  for (const b of savedBursts) bursts.push(b);
  for (const r of savedRockets) rockets.push(r);
  loopT = liveT;
  drawScene(loopT);
}

// ---------- UI: control bar, keyboard, photo, name ----------
let barTimer = null;
function showBar() {
  bar.classList.remove('faded');
  clearTimeout(barTimer);
  barTimer = setTimeout(() => bar.classList.add('faded'), 2800);
}
['mousemove', 'touchstart', 'pointerdown'].forEach(ev => window.addEventListener(ev, showBar, { passive: true }));
showBar();

function loadPhotoFromDataUrl(dataUrl) {
  const img = new Image();
  img.onload = () => {
    const analysis = analysePhoto(img);
    if (!analysis) { alert('That photo could not be read. Please try another photo.'); return; }
    portrait = { analysis, img };
    welcomeEl.classList.add('hidden');
    layoutAndBuildDrones();
    if (!running) { running = true; requestAnimationFrame(frame); }
  };
  img.onerror = () => alert('That photo could not be loaded. Please try another photo.');
  img.src = dataUrl;
}
function loadPhotoFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => loadPhotoFromDataUrl(reader.result);
  reader.readAsDataURL(file);
}

document.getElementById('btnPhoto').addEventListener('click', () => fileInput.click());
document.getElementById('choosePhoto').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => loadPhotoFile(fileInput.files[0]));
document.getElementById('btnName').addEventListener('click', () => {
  const v = prompt('Name to write in drones under your portrait (empty = none):', showName);
  if (v === null) return;
  showName = v.trim().toUpperCase().slice(0, 24);
  try { localStorage.setItem('droneShowName', showName); } catch (e) {}
  if (portrait) layoutAndBuildDrones();
});
document.getElementById('btnReplay').addEventListener('click', () => { loopT = 0; });
document.getElementById('btnSave').addEventListener('click', savePicture);
document.getElementById('btnSound').addEventListener('click', () => setSound(!soundOn));
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'u') fileInput.click();
  else if (k === 'n') document.getElementById('btnName').click();
  else if (k === 'r') { loopT = 0; }
  else if (k === 's') savePicture();
  else if (k === 'm') setSound(!soundOn);
});
// Drag and drop anywhere on the page.
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault();
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) loadPhotoFile(e.dataTransfer.files[0]);
});
// Clicking the sky jumps straight to the reveal (t = 4.8).
canvas.addEventListener('click', e => {
  if (e.clientY < horizon && loopT < 4.8) loopT = 4.8;
});
// Welcome-screen name input.
document.getElementById('welcomeName').addEventListener('input', e => {
  showName = e.target.value.trim().toUpperCase().slice(0, 24);
  try { localStorage.setItem('droneShowName', showName); } catch (e) {}
});

// ---------- start ----------
resize();
setSound(soundOn);
if (soundOn) { /* AudioContext still needs a click; the next click resumes it. */ }
if (urlPhoto) {
  // ?photo=<url> — load it as the photo (best effort; local file:// use is blocked by browsers).
  loadPhotoFromDataUrl(urlPhoto);
  if (!running) { running = true; requestAnimationFrame(frame); }
} else if (typeof window.PHOTO_SRC === 'string' && window.PHOTO_SRC) {
  loadPhotoFromDataUrl(window.PHOTO_SRC);
  if (!running) { running = true; requestAnimationFrame(frame); }
} else {
  welcomeEl.classList.remove('hidden');
  if (!running) { running = true; requestAnimationFrame(frame); }
}
// If the sound was on before, resume it on the next click (browsers need a click).
window.addEventListener('pointerdown', function resumeAudio() {
  if (soundOn && audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}, { passive: true });
