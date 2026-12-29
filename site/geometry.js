// Shapes, in inches. Origin is the bridge on the centre line: x right, y toward the headstock, z toward the player's audience.
const SCALE = 13.937;
const rimAt = y => 1.688 + .25 * Math.max(0, Math.min(1, (y + 6) / 12)); // sides grow from tail to heel
const fretY = n => SCALE * 2 ** (-n / 12);
const boardZ = y => .30 + (SCALE - y) * .069;      // top of the fingerboard
const halfNeck = y => .532 + (SCALE - y) * .0315;  // half its width
const TILT = Math.tan(.25);
const headZ = y => boardZ(SCALE) - .03 - (y - SCALE) * TILT;

// Smooth curve through points; a point with a third entry of 1 is a sharp corner.
function curve(pts, closed = true, n = 9) {
  const out = [], N = pts.length, at = i => closed ? pts[(i + N) % N] : pts[Math.max(0, Math.min(N - 1, i))];
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const p1 = at(i), p2 = at(i + 1), p0 = p1[2] ? p1 : at(i - 1), p3 = p2[2] ? p2 : at(i + 2);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const tan = (a, b, c, sharp) => { if (sharp) return null; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l * L, (c[1] - a[1]) / l * L]; };
    const chord = [p2[0] - p1[0], p2[1] - p1[1]];
    let m1 = tan(p0, p1, p2, p1[2]), m2 = tan(p1, p2, p3, p2[2]);
    if (!m1) m1 = m2 ? [1.5 * chord[0] - .5 * m2[0], 1.5 * chord[1] - .5 * m2[1]] : chord;
    if (!m2) m2 = p1[2] ? chord : [1.5 * chord[0] - .5 * m1[0], 1.5 * chord[1] - .5 * m1[1]];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, d = t3 - t2;
      out.push([a * p1[0] + b * m1[0] + c * p2[0] + d * m2[0], a * p1[1] + b * m1[1] + c * p2[1] + d * m2[1]]);
    }
  }
  if (!closed) out.push(at(N - 1).slice(0, 2));
  return out;
}
const FR = FL.map(([x, y]) => [-x, y]).reverse();
// Headstock details are in their own grid: u, v
const headPt = ([u, v, s]) => [(u - 563) / 126.7, SCALE + (975 - v) * .00765, s];
const ribbon = (pts, w) => { // a tapering leaf along a curve
  const c = curve(pts, false, 6), L = [], R = [];
  c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (c.length - 1), h = Array.isArray(w) ? w[0] + (w[1] - w[0]) * t : w; L.push([p[0] - (b[1] - a[1]) / l * h, p[1] + (b[0] - a[0]) / l * h]); R.push([p[0] + (b[1] - a[1]) / l * h, p[1] - (b[0] - a[0]) / l * h]); });
  return [...L, ...R.reverse()];
};

// Signed distance to a polygon: positive inside.
function sdf(poly, x, y) {
  let best = 1e9, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0], ay = poly[j][1], ex = poly[i][0] - ax, ey = poly[i][1] - ay, wx = x - ax, wy = y - ay;
    let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = wx - ex * t, dy = wy - ey * t, q = dx * dx + dy * dy;
    if (q < best) best = q;
    if ((ay > y) !== (poly[i][1] > y) && x < ex * (y - ay) / ey + ax) inside = !inside;
  }
  return (inside ? 1 : -1) * Math.sqrt(best);
}
function field(poly, step) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 -= step * 2; y0 -= step * 2;
  const W = Math.ceil((x1 - x0) / step) + 3, H = Math.ceil((y1 - y0) / step) + 3, d = new Float32Array(W * H);
  // Work in small tiles: only the outline segments that can be nearest to a tile are measured
  const N = poly.length, T = 8, seg = (n, x, y) => { const [ax, ay] = poly[n ? n - 1 : N - 1], ex = poly[n][0] - ax, ey = poly[n][1] - ay, wx = x - ax, wy = y - ay; let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = wx - ex * t, dy = wy - ey * t; return dx * dx + dy * dy; };
  const all = new Float64Array(N), reach = T * step * Math.SQRT2;
  for (let tj = 0; tj < H; tj += T) for (let ti = 0; ti < W; ti += T) {
    const cx = x0 + (ti + T / 2) * step, cy = y0 + (tj + T / 2) * step; let m = 1e9; for (let n = 0; n < N; n++) { all[n] = Math.sqrt(seg(n, cx, cy)); if (all[n] < m) m = all[n]; }
    const near = []; for (let n = 0; n < N; n++) if (all[n] <= m + reach) near.push(n);
    for (let j = tj; j < Math.min(H, tj + T); j++) for (let i = ti; i < Math.min(W, ti + T); i++) { let q = 1e9; const x = x0 + i * step, y = y0 + j * step; for (const n of near) { const v = seg(n, x, y); if (v < q) q = v; } d[j * W + i] = -Math.sqrt(q); }
  }
  for (let j = 0; j < H; j++) { // inside is an odd number of crossings to the right
    const y = y0 + j * step, xs = []; for (let n = 0; n < N; n++) { const [ax, ay] = poly[n ? n - 1 : N - 1], [bx, by] = poly[n]; if ((ay > y) !== (by > y)) xs.push((bx - ax) * (y - ay) / (by - ay) + ax); }
    for (let i = 0; i < W; i++) { const x = x0 + i * step; let odd = false; for (const c of xs) if (x < c) odd = !odd; if (odd) d[j * W + i] *= -1; }
  }
  return { x0, y0, step, W, H, d };
}
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Carved arch: a membrane pinned at the edge, so the rise follows any outline, scroll included.
function carve(f, lift = .54, roll = .13) {
  const { W, H, d, step } = f, u = new Float32Array(W * H), w = 1.965;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = d[j * W + i]; if (q > 0) u[j * W + i] = q; }
  // Next to the outline, aim the slope at the true edge instead of the nearest grid point
  const near = k => [k - 1, k + 1, k - W, k + W], rim = new Map();
  for (let k = W + 1; k < W * (H - 1) - 1; k++) if (d[k] > 0 && near(k).some(n => d[n] <= 0)) { let D = 0; const ins = []; for (const n of near(k)) { D += 1; if (d[n] > 0) ins.push(n); else D += Math.min(8, -d[n] / Math.max(d[k], 1e-3)); } rim.set(k, [D, ins]); }
  const edge = new Uint8Array(W * H); for (const k of rim.keys()) edge[k] = 1;
  for (let it = 0; it < 260; it++) for (let c = 0; c < 2; c++) for (let j = 1; j < H - 1; j++) for (let i = 1 + ((j + c) & 1), k; i < W - 1; i += 2) {
    k = j * W + i; if (d[k] <= 0) continue;
    if (edge[k]) { const [D, ins] = rim.get(k); let s = step * step; for (const n of ins) s += u[n]; u[k] += 1.5 * (s / D - u[k]); }
    else u[k] += w * ((u[k - 1] + u[k + 1] + u[k - W] + u[k + W] + step * step) / 4 - u[k]);
  }
  let m = 0; for (const v of u) if (v > m) m = v;
  f.h = u.map((v, k) => d[k] <= 0 ? 0 : lift * Math.pow(v / m, .85) + roll * smooth(.07, .5, d[k]));
  const h = f.h.slice(); // carry the slope just past the edge, so cut triangles meet it at zero
  for (let k = W + 1; k < W * (H - 1) - 1; k++) if (d[k] <= 0) { let s = 0, n = 0; for (const q of [...near(k), k - W - 1, k - W + 1, k + W - 1, k + W + 1]) if (d[q] > 0) { s += h[q] * d[k] / Math.max(d[q], step * .3); n++; } if (n) f.h[k] = Math.max(-.12, s / n); }
  return f;
}
const sample = (f, a, x, y) => {
  const u = (x - f.x0) / f.step, v = (y - f.y0) / f.step, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * f.W + i;
  return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + f.W] * (1 - s) + a[k + f.W + 1] * s) * t;
};

// Triangulate the part of a grid where dom > 0. z(x, y, k) gives height at grid node k.
function sheet(f, dom, z, up) {
  const { W, H, step, x0, y0 } = f, pos = [], nor = [], edge = [], idx = [], seen = new Map(), Z = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) Z[j * W + i] = z(x0 + i * step, y0 + j * step, j * W + i);
  const g = k => [(Z[k + 1] - Z[k - 1]) / (2 * step), (Z[k + W] - Z[k - W]) / (2 * step)];
  const add = (a, b) => {
    const key = a < b ? a * 1e6 + b : b * 1e6 + a; let v = seen.get(key); if (v !== undefined) return v;
    const t = a === b ? 0 : dom[a] / (dom[a] - dom[b]), ga = g(a), gb = g(b), mix = (p, q) => p + (q - p) * t;
    const X = q => x0 + (q % W) * step, Y = q => y0 + Math.floor(q / W) * step;
    let nx = -mix(ga[0], gb[0]), ny = -mix(ga[1], gb[1]), l = Math.hypot(nx, ny, 1); if (!up) l = -l;
    v = pos.length / 3; pos.push(mix(X(a), X(b)), mix(Y(a), Y(b)), mix(Z[a], Z[b])); nor.push(nx / l, ny / l, 1 / l); edge.push(mix(f.d[a], f.d[b]));
    seen.set(key, v); return v;
  };
  for (let j = 1; j < H - 2; j++) for (let i = 1; i < W - 2; i++) {
    const k = j * W + i, c = [k, k + 1, k + W + 1, k + W], poly = [];
    for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; if (dom[a] > 0) poly.push(add(a, a)); if (dom[a] > 0 !== dom[b] > 0) poly.push(add(a, b)); }
    for (let e = 1; e < poly.length - 1; e++) up ? idx.push(poly[0], poly[e], poly[e + 1]) : idx.push(poly[0], poly[e + 1], poly[e]);
  }
  return geo(pos, nor, idx, edge);
}
function geo(pos, nor, idx, edge) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge || new Float32Array(pos.length / 3).fill(9), 1));
  if (idx) g.setIndex(idx);
  return g;
}
// Side wall of an outline between two height functions, with creases kept at corners.
function wall(poly, top, bot) {
  let area = 0; const N = poly.length, pos = [], nor = [], idx = [];
  for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1, dir = i => { const a = poly[(i + N) % N], b = poly[(i + 1 + N) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [s * (b[1] - a[1]) / l, -s * (b[0] - a[0]) / l]; };
  for (let i = 0; i < N; i++) {
    const n = dir(i), b = pos.length / 3;
    for (const [q, m] of [[i, dir(i - 1)], [(i + 1) % N, dir(i + 1)]]) {
      let v = n; if (n[0] * m[0] + n[1] * m[1] > .75) { v = [n[0] + m[0], n[1] + m[1]]; const l = Math.hypot(...v); v = [v[0] / l, v[1] / l]; }
      const [x, y] = poly[q]; pos.push(x, y, top(x, y), x, y, bot(x, y)); nor.push(v[0], v[1], 0, v[0], v[1], 0);
    }
    s > 0 ? idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) : idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  return geo(pos, nor, idx);
}
// Solid plate: caps plus wall.
function plate(poly, top, bot) {
  const pts = poly.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(pts)) { pts.reverse(); poly = poly.slice().reverse(); }
  const tri = THREE.ShapeUtils.triangulateShape(pts, []), w = wall(poly, top, bot), pos = [...w.attributes.position.array], nor = [...w.attributes.normal.array], idx = [...w.index.array];
  for (const [z, s] of [[top, 1], [bot, -1]]) {
    const b = pos.length / 3; for (const [x, y] of poly) { const e = .01, gx = (z(x + e, y) - z(x - e, y)) / (2 * e), gy = (z(x, y + e) - z(x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1); pos.push(x, y, z(x, y)); nor.push(-s * gx / l, -s * gy / l, s / l); }
    for (const t of tri) s > 0 ? idx.push(b + t[0], b + t[1], b + t[2]) : idx.push(b + t[0], b + t[2], b + t[1]);
  }
  return geo(pos, nor, idx);
}
const withEdge = (g, m) => { if (m) g.applyMatrix4(m); g.setAttribute('edge', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(9), 1)); return g; };
const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));
const rod = (r, h, x, y, z, rx, ry, rz, n = 24, r2 = r) => withEdge(new THREE.CylinderGeometry(r, r2, h, n), M(x, y, z, rx, ry, rz));
const ball = (x, y, z, s) => withEdge(new THREE.SphereGeometry(1, 28, 18), M(x, y, z, 0, 0, 0, s));

// Neck: a D section that deepens into the heel
function neckLoft({ y0, y1, S: nut, bz, hn, under, pinch, depth }) {
  const pos = [], nor = [], idx = [], R = 40, S = 24;
  const sec = (y, a) => { const w = hn(Math.min(y, nut)) - .02 - pinch(y) * Math.sin(a); return [-w * Math.cos(a), y, bz(y) - under - depth(y) * Math.pow(Math.sin(a), .85)]; };
  for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) {
    const y = y0 + (y1 - y0) * j / R, a = Math.PI * i / S, p = sec(y, a), A = new THREE.Vector3(...sec(y, Math.min(Math.PI, a + .02))).sub(new THREE.Vector3(...sec(y, Math.max(0, a - .02)))), B = new THREE.Vector3(...sec(y + .02, a)).sub(new THREE.Vector3(...sec(y - .02, a)));
    const n = B.cross(A).normalize(); if (n.x * p[0] + n.z * (p[2] - bz(y) + under) < 0) n.negate();
    pos.push(...p); nor.push(n.x, n.y, n.z);
    if (i < S && j < R) { const b = j * (S + 1) + i; idx.push(b, b + S + 1, b + 1, b + 1, b + S + 1, b + S + 2); }
  }
  return geo(pos, nor, idx);
}
// A plate drawn in x,z then stood up across the strings
const stand = (poly, y, w) => withEdge(plate(poly, () => w / 2, () => -w / 2), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));
function join(list) { // several small pieces drawn as one
  const pos = [], nor = [], idx = []; for (const g of list) { const b = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + b); }
  return geo(pos, nor, idx);
}

// The F-5 and A-5 share everything except the body outline and the headstock
const buildF5 = () => buildLoar({ body: BODY, head: HEAD, sink: 0, mid: -6.8, low: -6.5, high: 21.2 });
const buildA5 = () => buildLoar({ body: A5_BODY, head: A5_HEAD, sink: -.44, plain: true, join: 5.99, mid: -6.7, low: -6.9, high: 20.3 });
function buildLoar(o) {
  const parts = [], put = (name, g, bind = 0) => parts.push({ name, g, bind });
  const f = carve(field(o.body, .045)), dom = f.d.slice();
  for (let k = 0; k < dom.length; k++) { const x = f.x0 + (k % f.W) * f.step, y = f.y0 + Math.floor(k / f.W) * f.step; if (y > -3.2 && y < 3 && Math.abs(x) > 1.6) dom[k] = Math.min(dom[k], -sdf(x < 0 ? FL : FR, x, y)); }
  const top = (x, y) => sample(f, f.h, x, y);
  if (o.join) { const cap = f.d.slice(); for (let k = 0; k < dom.length; k++) { const y = f.y0 + Math.floor(k / f.W) * f.step; dom[k] = Math.min(dom[k], o.join - y); cap[k] = Math.min(cap[k], y - o.join); } put('cap', sheet(f, cap, (x, y, k) => f.h[k], true)); }
  put('top', sheet(f, dom, (x, y, k) => f.h[k], true), .1);
  put('back', sheet(f, f.d, (x, y, k) => -rimAt(y) - f.h[k] * .95, false), .1);
  put('sides', wall(o.body, () => 0, (x, y) => -rimAt(y)));

  const heel = o.join ? 6.45 : 5.9; // where the neck block meets the body
  put('neck', neckLoft({ y0: heel, y1: 14.15, S: SCALE, bz: boardZ, hn: halfNeck, under: .2, pinch: y => (o.join ? .2 : .28) * (1 - smooth(heel, heel + 1.5, y)),
    depth: y => .65 + .11 * (13.15 - y) / 3.85 + (o.join ? 1.8 : 1.68) * Math.pow(1 - smooth(heel, heel + 2.1, y), 1.6) + .12 * smooth(13.2, 14.2, y) }));
  const strip = (y0, y1, pad) => [[-halfNeck(y0) + pad, y0], [halfNeck(y0) - pad, y0], [halfNeck(y1) - pad, y1], [-halfNeck(y1) + pad, y1]];
  put('riser', plate(strip(4.6, o.join ? 7 : 6.6, .06), (x, y) => boardZ(y) - .2, () => 0));

  // Fingerboard with its stepped, rounded extension
  const hw = halfNeck, board = [[-hw(SCALE), SCALE], [-hw(4.4), 4.42], [-hw(4.4) + .12, 4.36], [-.42, 4.32], [-.3, 4.12], [-.14, 4.05], [-.03, 3.9]];
  board.push([-.03, 2.88]); for (let a = 180; a <= 360; a += 15) { const r = (hw(2.9) + .03) / 2; board.push([-.03 + r + r * Math.cos(a * Math.PI / 180), 2.88 + r * Math.sin(a * Math.PI / 180)]); }
  board.push([hw(SCALE), SCALE]);
  put('fingerboard', plate(board, (x, y) => boardZ(y), (x, y) => boardZ(y) - .2));
  for (let n = 1; n <= 29; n++) { const y = fretY(n), l = y > 4.4 ? -hw(y) + .03 : y > 4.1 ? -.28 : y < 2.8 ? .08 : 0, r = y < 2.8 ? hw(y) - .1 : hw(y) - .03; put('fret', plate([[l, y - .017], [r, y - .017], [r, y + .017], [l, y + .017]], () => boardZ(y) + .04, () => boardZ(y) - .02)); }
  for (const [n, xs] of [[5, [0]], [7, [0]], [10, [0]], [12, [-.42, .42]], [15, [0]]]) for (const x of xs) { const y = (fretY(n) + fretY(n - 1)) / 2; put('dot', rod(.09, .012, x, y, boardZ(y) + .004, Math.PI / 2 + .069, 0, 0)); }
  put('nut', plate([[-.532, SCALE - .01], [.532, SCALE - .01], [.532, SCALE + .17], [-.532, SCALE + .17]], () => boardZ(SCALE) + .06, () => boardZ(SCALE) - .2));

  // Headstock
  const hf = field(o.head, .03), ht = (x, y) => headZ(y), hb = (x, y) => headZ(y) - .56;
  put('headstock', sheet(hf, hf.d, ht, true), .075);
  put('headback', sheet(hf, hf.d, hb, false));
  put('headside', wall(o.head, ht, hb));
  const inlay = p => put('inlay', plate(p.map(headPt), (x, y) => headZ(y) + .012, (x, y) => headZ(y) - .01));
  if (!o.plain) {
  // The flowerpot: foot, knob, vase, bowl, then the scrolling stem, leaves and flower
  inlay([[545,550],[571,549],[570,558],[583,569],[587,578],[530,578],[534,569],[546,560]]); inlay(curve([[558,523],[570,535],[558,547],[546,535]]));
  inlay([[538,474],[577,472],[571,500],[566,522],[546,522],[542,500]]); inlay(curve([[523,452],[533,446],[552,452],[575,440],[592,447],[591,459],[580,468],[553,471],[533,467]]));
  inlay(ribbon([[486,399],[505,402],[520,415],[532,432],[545,444]], [1, 8])); inlay(ribbon([[548,440],[538,415],[540,385],[556,367],[573,376],[578,396],[567,413],[553,408],[553,396]], [7, 4]));
  inlay(ribbon([[553,368],[569,350],[561,335],[545,338],[541,347]], [6, 3])); inlay(ribbon([[562,340],[568,330],[570,318]], [5, 1])); inlay(ribbon([[536,398],[532,384],[527,370]], [5, 1])); inlay(ribbon([[560,442],[572,428],[588,422]], [6, 1]));
  inlay([[566,370],[574,361],[578,342],[585,356],[598,356],[590,369],[591,388],[580,380],[570,381]]);
  } else put('inlay', join(A5_FLEUR.map(p => plate(p, (x, y) => headZ(y) + .012, (x, y) => headZ(y) - .01))));
  const lid = [...curve([[520,900,1],[520,700],[532,676],[545,650],[563,641],[581,650],[594,676],[606,700],[606,900,1]], false)].map(headPt).map(([x, y]) => o.plain ? [x, y > SCALE + .6 ? y + .3 : y] : [x, y]);
  put('lid', plate(lid, (x, y) => headZ(y) + .045, (x, y) => headZ(y)));
  for (const q of [[563,657],[564,898]]) { let [x, y] = headPt(q); if (o.plain) y += .3; put('bushing', rod(.075, .03, x, y, headZ(y) + .055, Math.PI / 2 - .25, 0, 0)); }
  const posts = [];
  (o.plain ? [-1, 1].flatMap(s => [[.553, 5.12, 1.35], [.62, 4.2, 1.44], [.70, 3.23, 1.48], [.785, 2.35, 1.55]].map(([x, y, b]) => [s * x, SCALE + y, s * b])) : [[487,357],[484,482],[480,603],[479,727],[628,352],[636,480],[637,600],[641,723]].map((q, i) => [...headPt(q).slice(0, 2), (i < 4 ? -1 : 1) * [1.67, 1.4, 1.3, 1.4, 1.67, 1.42, 1.32, 1.42][i]])).forEach(([x, y, bx]) => {
    const z = headZ(y);
    posts.push([x, y, z + .2]);
    put('bushing', rod(.13, .05, x, y, z + .02, Math.PI / 2 - .25, 0, 0)); put('post', rod(.075, .34, x, y, z + .17, Math.PI / 2 - .25, 0, 0));
    const zz = z - .34; put('shaft', rod(.045, Math.abs(bx - x) + .1, (x + bx) / 2, y, zz, 0, 0, Math.PI / 2, 14));
    put('knob', ball(bx, y, zz, [.25, .2, .12]));
  });
  if (o.plain) for (const s of [-1, 1]) { const e = y => s * (.87 - (y - SCALE) * .07), y0 = SCALE + 2, y1 = SCALE + 5.45; put('tunerplate', plate([[e(y0) - .16, y0], [e(y0) + .16, y0], [e(y1) + .16, y1], [e(y1) - .16, y1]], (x, y) => headZ(y) - .54, (x, y) => headZ(y) - .62)); }
  else for (const s of [-1, 1]) { const x = s < 0 ? -.64 : .57, y0 = headPt([0, 735])[1], y1 = headPt([0, 345])[1]; put('tunerplate', plate([[x - .17, y0 - .12], [x + .17, y0 - .12], [x + .17, y1 + .12], [x - .17, y1 + .12]], (x, y) => headZ(y) - .54, (x, y) => headZ(y) - .62)); }

  // Bridge: a base fitted to the arch, two thumbwheels, and a saddle. Drawn in x,z then stood up.
  const base = []; for (let x = -2.25; x <= 2.251; x += .25) base.push([x, top(x, 0) - .01]);
  for (let x = 2.25; x >= -2.251; x -= .25) base.push([x, Math.max(top(x, 0) + .1, .92 - .42 * smooth(.7, 2.2, Math.abs(x)))]);
  put('bridge', stand(base, 0, .32));
  put('saddle', stand([[-1.45, 1.03], [1.45, 1.03], [1.4, 1.18], [.95, 1.31], [-.95, 1.31], [-1.4, 1.18]], 0, .2));
  for (const x of [-1.2, 1.2]) put('wheel', rod(.28, .07, x, 0, .97, Math.PI / 2, 0, 0));

  // Tailpiece cover and end pin
  const D = o.sink, tz = (x, y) => Math.max(0, top(x, Math.max(y, -5.9 + D))) + .2 - .15 * smooth(-5.4 + D, -6.2 + D, y) + .1 * smooth(-4.2 + D, -5 + D, y) * smooth(-6.3 + D, -5.2 + D, y), tail = [[-.83, -6.26, 1], [.83, -6.26, 1], [.83, -4.55, 1], [.93, -4.42], [.9, -4.27], [.75, -4.23], [.6, -4.32], [.42, -4.22], [.25, -4.04], [0, -3.95], [-.25, -4.04], [-.42, -4.22], [-.6, -4.32], [-.75, -4.23], [-.9, -4.27], [-.93, -4.42], [-.83, -4.55, 1]].map(([x, y, s]) => [x, y + D, s]);
  const tf = field(curve(tail), .05); put('tailpiece', sheet(tf, tf.d, tz, true), .08); put('tailedge', wall(curve(tail), tz, (x, y) => tz(x, y) - .1));
  put('tailstrap', plate([[-.83, -6.26 + D], [.83, -6.26 + D], [.83, -6.12 + D], [-.83, -6.12 + D]], () => .1, () => -.95));
  put('endpin', rod(.17, .36, 0, -6.4 + D, -.85, 0, 0, 0, 24, .13));

  // Strings: paths from tailpiece to bridge to nut to post, bass on the left
  const order = [3, 2, 1, 0, 4, 5, 6, 7], strings = [];
  [3, 3, 2, 2, 1, 1, 0, 0].forEach((_, i) => {
    const c = i >> 1, o = (i & 1) - .5, xn = (c - 1.5) * .27 + o * .085, xb = (c - 1.5) * .465 + o * .135, xt = (c - 1.5) * .4 + o * .12;
    strings.push({ course: c, x: [xt, xb, xn], pts: [[xt, -4.1 + D, tz(xt, -4.3 + D) - .02], [xb, 0, 1.33], [xn, SCALE, boardZ(SCALE) + .075], [posts[order[i]][0] + (i < 4 ? .07 : -.07), posts[order[i]][1], posts[order[i]][2]]], r: [.02, .016, .012, .009][c] });
  });
  return { parts, strings, S: SCALE, frets: 29, bridgeZ: 1.33, nutZ: boardZ(SCALE) + .075, half: [.40, .37], mid: o.mid, low: o.low, high: o.high,
    dims: [['face', [-5.1, 0, .5], [-5.1, SCALE, .5], [-1.4, 0, 0], 'Scale 13¹⁵⁄₁₆ in'], ['face', [-4.83, -1, 0], [5.05, -1, 0], [0, -6.5 + D, 0], o.plain ? 'Body 10 in' : 'Body 9⅞ in'], ['side', [0, -6.2 + D, 0], [0, -6.2 + D, -rimAt(-6)], [0, o.plain ? -1.5 : -2.2, 0], '1¹¹⁄₁₆ in']] };
}

// Parts of the A-4: a teardrop with an oval soundhole and a one-piece bridge
function buildA4() {
  const S = 13.875, RIM = 1.75, parts = [], put = (name, g, bind = 0) => parts.push({ name, g, bind });
  const bz = y => .32 + (S - y) * .05, hn = y => .5625 + (S - y) * .0284, fy = n => S * 2 ** (-n / 12), hz = y => bz(S) - .03 - (y - S) * TILT;
  const f = carve(field(A4_BODY, .045)), top = (x, y) => sample(f, f.h, x, y), JOIN = 7.0, HOLE = [0, 3.2];
  const oval = (x, y, a, b) => { const u = x - HOLE[0], v = y - HOLE[1], q = Math.hypot(u / a, v / b), l = Math.hypot(u / a / a, v / b / b) || 1e-6; return q * (1 - q) / l; }; // about the distance inside an ellipse
  const dom = f.d.slice(), cap = f.d.slice();
  for (let k = 0; k < dom.length; k++) { const x = f.x0 + (k % f.W) * f.step, y = f.y0 + Math.floor(k / f.W) * f.step; dom[k] = Math.min(dom[k], -oval(x, y, 1.3, .84), JOIN - y); cap[k] = Math.min(cap[k], y - JOIN); }
  put('top', sheet(f, dom, (x, y, k) => f.h[k], true), .1); put('cap', sheet(f, cap, (x, y, k) => f.h[k], true));
  put('back', sheet(f, f.d, (x, y, k) => -RIM - f.h[k] * .95, false), .1); put('sides', wall(A4_BODY, () => 0, () => -RIM));
  // Rosette: a wide pale ring between two rope lines
  const box = field([[-2, 1.6], [2, 1.6], [2, 4.8], [-2, 4.8]], .03), band = (a, b, c, d) => { const m = box.d.map((_, k) => { const x = box.x0 + (k % box.W) * box.step, y = box.y0 + Math.floor(k / box.W) * box.step; return Math.min(oval(x, y, a, b), -oval(x, y, c, d)); }); return sheet(box, m, (x, y) => top(x, y) + .012, true); };
  put('rosette', band(1.76, 1.31, 1.62, 1.17));
  const rope = []; for (const [a, b, n] of [[1.84, 1.39, 76], [1.54, 1.09, 62]]) { let arc = 0, last = 0; const L = []; for (let i = 0; i <= 720; i++) { const t = i * Math.PI / 360; if (i) arc += Math.hypot(a * (Math.cos(t) - Math.cos(last)), b * (Math.sin(t) - Math.sin(last))); L.push(arc); last = t; }
    for (let q = 0, i = 0; q < n; q++) { while (L[i] < arc * q / n) i++; const t = i * Math.PI / 360, x = HOLE[0] + a * Math.cos(t), y = HOLE[1] + b * Math.sin(t), g = Math.atan2(b * Math.cos(t), -a * Math.sin(t)), c = Math.cos(g), s = Math.sin(g), l = arc / n * .3, w = .028; rope.push(plate([[-l - .015, -w], [l - .015, -w], [l + .015, w], [-l + .015, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), (x, y) => top(x, y) + .014, (x, y) => top(x, y))); } }
  put('rope', join(rope));

  put('neck', neckLoft({ y0: 7.85, y1: 14.1, S, bz, hn, under: .16, pinch: y => .2 * (1 - smooth(7.9, 9, y)), depth: y => .68 + .1 * (S - y) / 6 + 1.12 * Math.pow(1 - smooth(7.9, 9.3, y), 1.6) + .1 * smooth(13.2, 14.1, y) }));
  put('riser', plate([[-hn(4.4) + .06, 4.4], [hn(4.4) - .06, 4.4], [hn(8.1) - .06, 8.1], [-hn(8.1) + .06, 8.1]], (x, y) => bz(y) - .16, () => 0));
  // Fingerboard, reaching over the soundhole on the treble side
  const at = (u, v) => [(u - 513) / 52.2, (461 - v) / 52.2], step = curve([[...at(468, 244), 1], at(476, 249), at(487, 250), at(497, 254), at(506, 264), at(515, 266), at(523, 268), at(528, 275), at(531, 285), at(536, 292), at(543, 294.5), at(550, 291), [...at(555, 283), 1]], false, 5);
  const board = [[-hn(S), S], ...step, [hn(S), S]]; put('fingerboard', plate(board, (x, y) => bz(y), (x, y) => bz(y) - .16));
  const frets = []; for (let n = 1; n <= 24; n++) { const y = fy(n), l = n < 21 ? -hn(y) + .03 : n === 21 ? -.33 : n === 22 ? .2 : n === 23 ? .3 : .35, e = n < 22 ? hn(y) - .03 : [.79, .77, .73][n - 22]; frets.push(plate([[l, y - .017], [e, y - .017], [e, y + .017], [l, y + .017]], () => bz(y) + .04, () => bz(y) - .02)); }
  put('fret', join(frets));
  for (const [n, xs] of [[5, [0]], [7, [0]], [10, [0]], [12, [-.47, .47]], [15, [0]]]) for (const x of xs) { const y = (fy(n) + fy(n - 1)) / 2; put('dot', rod(.11, .012, x, y, bz(y) + .004, Math.PI / 2 + .05, 0, 0)); }
  put('nut', plate([[-.5625, S - .01], [.5625, S - .01], [.5625, S + .17], [-.5625, S + .17]], () => bz(S) + .06, () => bz(S) - .2));

  // Paddle headstock with its pearl
  const hf = field(A4_HEAD, .03), hb = (x, y) => hz(y) - .55; put('headstock', sheet(hf, hf.d, (x, y) => hz(y), true)); put('headback', sheet(hf, hf.d, hb, false)); put('headside', wall(A4_HEAD, (x, y) => hz(y), hb));
  put('inlay', join(A4_PEARL.map(p => plate(p, (x, y) => hz(y) + .012, (x, y) => hz(y) - .01))));
  const posts = [];
  for (const s of [-1, 1]) [[.957, 4.65, 1.74], [.90, 3.76, 1.68], [.84, 2.87, 1.61], [.78, 1.99, 1.54]].forEach(([px, up, kx]) => {
    const x = s * px, y = S + up, z = hz(y), ky = y - .5, kz = hz(ky) - .36, bx = s * kx; posts.push([x, y, z + .2]);
    put('bushing', rod(.14, .05, x, y, z + .02, Math.PI / 2 - .25, 0, 0)); put('post', rod(.075, .34, x, y, z + .17, Math.PI / 2 - .25, 0, 0));
    put('shaft', rod(.045, Math.abs(bx - x) + .1, (x + bx) / 2, ky, kz, 0, 0, Math.PI / 2, 14)); put('knob', ball(bx, ky, kz, [.25, .27, .11]));
  });
  for (const s of [-1, 1]) { const e = y => s * (.63 + (y - S) * .0665), y0 = S + 1.1, y1 = S + 5; put('tunerplate', plate([[e(y0) - .17, y0], [e(y0) + .17, y0], [e(y1) + .17, y1], [e(y1) - .17, y1]], (x, y) => hz(y) - .53, (x, y) => hz(y) - .61)); }

  // One-piece ebony bridge on two feet
  const BR = 1.2, base = []; for (let x = -1.95; x <= 1.951; x += .15) base.push([x, top(x, 0) + (Math.abs(x) < 1.0 ? .16 * smooth(1.0, .75, Math.abs(x)) : -.01)]);
  for (let x = 1.95; x >= -1.951; x -= .15) base.push([x, Math.max(top(x, 0) + .13, BR - .03 - .42 * smooth(.95, 1.35, Math.abs(x)))]);
  put('bridge', stand(base, 0, .26));

  const tz = (x, y) => Math.max(0, top(x, Math.max(y, -5.1))) + .2 - .15 * smooth(-4.6, -5.35, y) + .1 * smooth(-3.5, -4.2, y) * smooth(-5.4, -4.4, y);
  const right = [[.16, -3.09], [.31, -3.26], [.50, -3.34], [.67, -3.33], [.86, -3.38], [.93, -3.52], [.84, -3.72, 1], [.82, -5.42, 1]], tail = curve([[0, -3.0], ...right, ...right.slice().reverse().map(([x, y, s]) => [-x, y, s])], true, 6);
  const tf = field(tail, .05); put('tailpiece', sheet(tf, tf.d, tz, true), .08); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .1));
  put('tailstrap', plate([[-.82, -5.42], [.82, -5.42], [.82, -5.3], [-.82, -5.3]], () => .1, () => -.95)); put('endpin', rod(.17, .36, 0, -5.55, -.85, 0, 0, 0, 24, .13));

  const order = [3, 2, 1, 0, 4, 5, 6, 7], strings = [];
  for (let i = 0; i < 8; i++) { const c = i >> 1, o = (i & 1) - .5, xn = (c - 1.5) * .285 + o * .09, xb = (c - 1.5) * .465 + o * .135, xt = (c - 1.5) * .37 + o * .11, p = posts[order[i]];
    strings.push({ course: c, x: [xt, xb, xn], pts: [[xt, -3.2, tz(xt, -3.45) - .02], [xb, 0, BR], [xn, S, bz(S) + .075], [p[0] + (i < 4 ? .07 : -.07), p[1], p[2]]], r: [.02, .016, .012, .009][c] }); }
  return { parts, strings, S, frets: 24, bridgeZ: BR, nutZ: bz(S) + .075, half: [.42, .35], mid: -7.2, low: -5.7, high: 20.1,
    dims: [['face', [-5.1, 0, .5], [-5.1, S, .5], [-1.4, 0, 0], 'Scale 13⅞ in'], ['face', [-5.02, -.2, 0], [5.02, -.2, 0], [0, -6.6, 0], 'Body 10 in'], ['side', [0, -5.3, 0], [0, -5.3, -RIM], [0, -1.7, 0], '1¾ in']] };
}

// Parts of the Harmony H35: thin pressed arches, a bolted neck, a pickup and a big raised guard
function buildH35() {
  const S = 14, RIM = 1.75, parts = [], put = (name, g, bind = 0) => parts.push({ name, g, bind });
  const bz = y => .42 + (S - y) * .045, hn = y => .625 + (S - y) * .0175, fy = n => S * 2 ** (-n / 12), hz = y => bz(S) - .03 - (y - S) * TILT, P = (u, v, s) => [(u - 667) / 109, (1262 - v) / 109, s];
  const f = carve(field(H35_BODY, .045), .40, .09), top = (x, y) => sample(f, f.h, x, y), dom = f.d.slice();
  const drop = [[386,1197],[403,1204],[407,1218],[398,1235],[382,1245],[367,1246],[366,1237],[371,1225],[370,1208]], drip = [[256,1244],[259,1254],[251,1269],[245,1286],[230,1294],[216,1283],[214,1269],[222,1254],[239,1246]];
  const holes = [H35_F, curve(drop.map(p => P(...p)), true, 4), curve(drip.map(p => P(...p)), true, 4)];
  for (let k = 0; k < dom.length; k++) { const x = f.x0 + (k % f.W) * f.step, y = f.y0 + Math.floor(k / f.W) * f.step; if (y > -2.2 && y < 2.3 && Math.abs(x) > 2.2 && Math.abs(x) < 4.4) for (const h of holes) dom[k] = Math.min(dom[k], -sdf(h, -Math.abs(x), y)); }
  put('top', sheet(f, dom, (x, y, k) => f.h[k], true), .1); put('back', sheet(f, f.d, (x, y, k) => -RIM - f.h[k] * .95, false), .1); put('sides', wall(H35_BODY, () => 0, () => -RIM));
  for (const [x, y] of [[.17, 6.42], [-.44, 6.42], [-.15, 5.8]]) { const z = -RIM - top(x, y) * .95; put('bushing', rod(.17, .05, x, y, z - .02, Math.PI / 2, 0, 0)); put('post', rod(.1, .05, x, y, z - .045, Math.PI / 2, 0, 0)); }

  put('neck', neckLoft({ y0: 6.2, y1: 14.15, S, bz, hn, under: .16, pinch: () => 0, depth: y => .62 + .16 * (1 - smooth(6.8, 9.5, y)) + .1 * smooth(13.2, 14.1, y) }));
  put('riser', plate([[-hn(4.9) + .06, 4.9], [hn(4.9) - .06, 4.9], [hn(7.05) - .06, 7.05], [-hn(7.05) + .06, 7.05]], (x, y) => bz(y) - .16, () => 0));
  const board = [[-hn(S), S], ...curve([[-.785, 4.84, 1], [-.67, 4.82], [-.49, 4.8], [-.30, 4.75], [-.115, 4.66], [.07, 4.53], [.21, 4.35], [.36, 4.23], [.6, 4.12], [.8, 4.08, 1]], false, 5), [hn(S), S]], bf = field(board, .03);
  put('fingerboard', sheet(bf, bf.d, (x, y) => bz(y), true), .04); put('riser', wall(board, (x, y) => bz(y), (x, y) => bz(y) - .16));
  const frets = []; for (let n = 1; n <= 20; n++) { const y = fy(n), l = n < 19 ? -hn(y) + .05 : n === 19 ? -.04 : .3, e = hn(y) - .05; frets.push(plate([[l, y - .017], [e, y - .017], [e, y + .017], [l, y + .017]], () => bz(y) + .04, () => bz(y) - .02)); } put('fret', join(frets));
  // Pearl blocks that shrink up the neck
  put('inlay', join([[3, .42], [5, .37], [7, .29], [10, .23], [12, .15], [15, .095]].map(([n, h]) => { const y = (fy(n) + fy(n - 1)) / 2, w = hn(y) - .16; return plate([[-w, y - h / 2], [w, y - h / 2], [w, y + h / 2], [-w, y + h / 2]], (x, y) => bz(y) + .008, (x, y) => bz(y) - .01); })));
  put('nut', plate([[-.625, S - .01], [.625, S - .01], [.625, S + .17], [-.625, S + .17]], () => bz(S) + .06, () => bz(S) - .2));

  // Headstock, a small echo of the body
  const hf = field(H35_HEAD, .03), hb = (x, y) => hz(y) - .55; put('headstock', sheet(hf, hf.d, (x, y) => hz(y), true), .07); put('headback', sheet(hf, hf.d, hb, false)); put('headside', wall(H35_HEAD, (x, y) => hz(y), hb));
  const posts = [], up = v => S + (1250 - v) / 178 * .969;
  for (const s of [-1, 1]) [463, 621, 778, 934].forEach((v, i) => {
    const x = s < 0 ? -.91 + i * .025 : .855, y = up(v), z = hz(y), ky = up([549, 699, 854, 1008][i]), kz = hz(ky) - .34, bx = s * 1.74; posts.push([x, y, z + .2]);
    put('bushing', rod(.18, .05, x, y, z + .02, Math.PI / 2 - .25, 0, 0)); put('post', rod(.11, .34, x, y, z + .17, Math.PI / 2 - .25, 0, 0));
    put('shaft', rod(.045, Math.abs(bx - x) + .1, (x + bx) / 2, ky, kz, 0, 0, Math.PI / 2, 14)); put('knob', ball(bx, ky, kz, [.25, .33, .11]));
    put('tunerplate', plate([[x + s * .05 - .28, ky - .2], [x + s * .05 + .28, ky - .2], [x + s * .05 + .28, y + .2], [x + s * .05 - .28, y + .2]], (x, y) => hz(y) - .53, (x, y) => hz(y) - .68));
  });

  // Pickup: black surround, chrome cover, two gold foil windows and a lens at each end
  const box = (x0, y0, x1, y1, r) => { const p = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180], [x1 - r, y0 + r, 270]]) for (let t = 0; t <= 90; t += 15) p.push([cx + r * Math.cos((a + t) * Math.PI / 180), cy + r * Math.sin((a + t) * Math.PI / 180)]); return p; };
  put('pickup', plate(box(-1.97, 1.77, 1.84, 3.44, .1), () => .74, () => .2)); put('cover', plate(box(-1.61, 2.12, 1.42, 3.16, .2), () => .83, () => .7));
  const win = p => put('foil', plate(p.map(([u, v]) => P(500 + u * .62, 800 + v * .62)), () => .838, () => .8));
  win(curve([[55,212,1],[255,212,1],[240,250],[234,300],[222,330],[190,348,1],[50,348,1],[70,315],[76,280],[70,245]], true, 4)); win(curve([[300,215,1],[446,218,1],[430,250],[427,282],[432,320],[441,352,1],[236,352,1],[252,320],[262,280],[268,240],[280,222]], true, 4));
  win(curve([[8,226,1],[30,240],[41,280],[30,318],[8,332,1]], true, 5)); win(curve([[487,235,1],[466,250],[456,282],[466,320],[487,340,1]], true, 5));
  for (const [u, v] of [[835,911],[835,977],[833,1045],[475,907],[474,973],[472,1040]]) { const [x, y] = P(u, v); put('bushing', rod(.1, .03, x, y, .75, Math.PI / 2, 0, 0)); }

  const gf = field(H35_GUARD, .045); put('pickguard', sheet(gf, gf.d, () => .70, true), .045); put('guardside', wall(H35_GUARD, () => .70, () => .62)); put('guardback', sheet(gf, gf.d, () => .62, false));
  for (const [u, v] of [[799,753],[1055,1130]]) { const [x, y] = P(u, v); put('bushing', rod(.1, .03, x, y, .71, Math.PI / 2, 0, 0)); }
  // Guard bracket: a metal strip under the guard, bent down over the edge and screwed to the side
  const eb = [4.49, 1.63], bd = [.89, .456], bt = [-.456, .89], bp = (a, b) => [eb[0] + bd[0] * a + bt[0] * b, eb[1] + bd[1] * a + bt[1] * b], strip = (a0, a1) => [bp(a0, -.17), bp(a1, -.17), bp(a1, .17), bp(a0, .17)];
  put('strap', plate(strip(-1.3, .07), () => .625, () => .565)); put('strap', plate(strip(.01, .07), () => .625, () => -.95)); put('bushing', withEdge(new THREE.CylinderGeometry(.085, .085, .05, 20), new THREE.Matrix4().makeRotationZ(Math.atan2(bd[1], bd[0]) - Math.PI / 2).setPosition(...bp(.085, 0), -.7)));
  for (const [u, v] of [[1020,1577],[889,1732]]) { const [x, y] = P(u, v), z = top(x, y); put('dial', rod(.27, .34, x, y, z + .2, Math.PI / 2, 0, 0, 12, .39)); put('dialcap', rod(.22, .03, x, y, z + .38, Math.PI / 2, 0, 0)); }

  // Adjustable rosewood bridge
  const BR = 1.17, base = []; for (let x = -2.1; x <= 2.101; x += .15) base.push([x, top(x, 0) - .01]); for (let x = 2.1; x >= -2.101; x -= .15) base.push([x, Math.max(top(x, 0) + .12, .78 - .22 * smooth(1.3, 1.6, Math.abs(x)))]);
  put('bridge', stand(base, 0, .36)); put('saddle', stand([[-1.55, .88], [1.55, .88], [1.5, 1.02], [1.0, BR - .02], [-1.0, BR - .02], [-1.5, 1.02]], 0, .2));
  for (const x of [-1.05, 1.05]) put('wheel', rod(.3, .06, x, 0, .83, Math.PI / 2, 0, 0));

  // Cloud tailpiece
  const tz = (x, y) => Math.max(0, top(x, Math.max(y, -5.85))) + .22 - .14 * smooth(-5.7, -6.2, y), rt = [[.23,-5.11],[.33,-5.18],[.37,-5.33,1],[.55,-5.30],[.78,-5.35],[.88,-5.47],[.87,-5.61,1],[1.0,-5.70],[1.07,-5.85],[1.0,-5.99],[.9,-6.07,1],[.94,-6.24,1]];
  const tail = curve([[0, -5.1], ...rt, ...rt.slice().reverse().map(([x, y, s]) => [-x, y, s])], true, 6), tf = field(tail, .05); put('tailpiece', sheet(tf, tf.d, tz, true), .06); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .1));
  put('tailstrap', plate([[-.6, -6.26], [.6, -6.26], [.6, -6.1], [-.6, -6.1]], () => .1, () => -1)); put('endpin', rod(.17, .36, 0, -6.4, -.85, 0, 0, 0, 24, .13));

  const order = [3, 2, 1, 0, 4, 5, 6, 7], strings = [];
  for (let i = 0; i < 8; i++) { const c = i >> 1, o = (i & 1) - .5, xn = (c - 1.5) * .31 + o * .09, xb = (c - 1.5) * .455 + o * .13, xt = (c - 1.5) * .42 + o * .16, p = posts[order[i]];
    strings.push({ course: c, x: [xt, xb, xn], pts: [[xt, -5.3, tz(xt, -5.5) - .02], [xb, 0, BR], [xn, S, bz(S) + .075], [p[0] + (i < 4 ? .1 : -.1), p[1], p[2]]], r: [.02, .016, .012, .009][c] }); }
  return { parts, strings, S, frets: 20, bridgeZ: BR, nutZ: bz(S) + .075, half: [.44, .33], mid: -7.1, low: -6.5, high: 20.7,
    dims: [['face', [-5.2, 0, .5], [-5.2, S, .5], [-1.4, 0, 0], 'Scale 14 in'], ['face', [-5.15, -1, 0], [5.15, -1, 0], [0, -6.5, 0], 'Body 10¼ in'], ['side', [0, -6.1, 0], [0, -6.1, -RIM], [0, -1.9, 0], '1¾ in']] };
}

// Parts of the Mandocaster: a flat slab with rounded edges, a flat headstock and four single strings
function buildMC() {
  const S = 13.75, DEEP = 1.625, R = .32, parts = [], put = (name, g, bind = 0) => parts.push({ name, g, bind });
  const bz = y => .44 + y * .003, hn = y => .594 + (S - y) * .023, fy = n => S * 2 ** (-n / 12), HZ = bz(S) - .26, P = (u, v, s) => [(u - 700) / 122, (1028 - v) / 122, s], Q = (u, v) => [(u - 537) / 232, S + (1416 - v) / 232];
  const f = field(MC_BODY, .045), round = d => { const t = 1 - Math.max(0, Math.min(1, d / R)); return R * (1 - Math.sqrt(1 - t * t * .985)); };
  f.h = f.d.map(round); put('top', sheet(f, f.d, (x, y, k) => -f.h[k], true)); put('back', sheet(f, f.d, (x, y, k) => -DEEP + f.h[k], false));
  const lip = round(0); put('sides', wall(MC_BODY, () => -lip, () => -DEEP + lip));

  // One-piece maple neck with the frets set straight into it
  put('neck', neckLoft({ y0: 3.6, y1: 14.0, S, bz, hn, under: .16, pinch: () => 0, depth: y => .60 + .12 * (1 - smooth(5.5, 8, y)) }));
  const board = curve([[-hn(S), S, 1], [-hn(3.6), 3.6, 1], [-hn(3.45) + .02, 3.42], [-.62, 3.25], [-.3, 3.18], [0, 3.17], [.3, 3.18], [.62, 3.25], [hn(3.45) - .02, 3.42], [hn(3.6), 3.6, 1], [hn(S), S, 1]], true, 5);
  put('board', plate(board, (x, y) => bz(y), (x, y) => bz(y) - .2)); put('riser', plate(board.map(([x, y]) => [x * .99, Math.min(y, 5.4)]).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]), () => .3, () => 0));
  const frets = []; for (let n = 1; n <= 24; n++) { const y = fy(n), e = hn(y) - .01; frets.push(plate([[-e, y - .02], [e, y - .02], [e, y + .02], [-e, y + .02]], () => bz(y) + .04, () => bz(y) - .02)); } put('fret', join(frets));
  for (const [n, xs] of [[3, [0]], [5, [0]], [7, [0]], [10, [0]], [12, [-.36, .36]], [15, [0]], [17, [0]], [19, [0]], [22, [0]], [24, [-.24, .24]]]) for (const x of xs) { const y = (fy(n) + fy(n - 1)) / 2; put('spot', rod(.075, .012, x, y, bz(y) + .004, Math.PI / 2, 0, 0)); }
  put('nut', plate([[-.594, S - .01], [.594, S - .01], [.594, S + .15], [-.594, S + .15]], () => bz(S) + .06, () => bz(S) - .2));

  // Headstock: flat, a step below the fingerboard, with all four tuners on one side
  const drop = (x, y) => HZ + .24 * (1 - smooth(S + .15, S + .75, y)), hb = (x, y) => HZ - .52, hf = field(MC_HEAD, .03);
  put('peghead', sheet(hf, hf.d, drop, true)); put('headback', sheet(hf, hf.d, hb, false)); put('pegside', wall(MC_HEAD, drop, hb));
  const posts = [], dir = [.97, -.24];
  [[408,1065,218,921],[471,857,287,716],[534,647,352,514],[600,442,412,318]].forEach(([u, v, a, b]) => {
    const [x, y] = Q(u, v), [bx, by] = Q(a, b), kz = HZ - .66; posts.push([x, y, HZ + .24]);
    put('bushing', rod(.2, .05, x, y, HZ + .02, Math.PI / 2, 0, 0)); put('post', rod(.12, .42, x, y, HZ + .21, Math.PI / 2, 0, 0));
    put('shaft', rod(.05, 1.0, bx + dir[0] * .5, by + dir[1] * .5, kz, 0, 0, Math.atan2(-dir[0], dir[1]), 14)); put('knob', ball(bx, by, kz, [.29, .29, .12]));
  });
  const strip = []; for (const [u, v] of [[372,1185],[636,322]]) strip.push(Q(u, v)); { const [[x0, y0], [x1, y1]] = strip, l = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / l * .24, ny = -(x1 - x0) / l * .24; put('tunerplate', plate([[x0 - nx, y0 - ny], [x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny]], () => HZ - .51, () => HZ - .82)); }
  { const [x, y] = Q(597, 923); put('shaft', plate([[x - .22, y - .11], [x + .22, y - .11], [x + .22, y + .11], [x - .22, y + .11]], () => HZ + .15, () => HZ)); }

  // Aluminum guard, slanted pickup, chrome bridge cover, knobs and jack
  put('guard', plate(MC_GUARD, () => .07, () => -.01));
  const [ax, ay] = P(593, 810), [ex, ey] = P(800, 842), tilt = Math.atan2(ey - ay, ex - ax), pill = r => { const p = []; for (const [cx, cy, a] of [[ex, ey, tilt - Math.PI / 2], [ax, ay, tilt + Math.PI / 2]]) for (let i = 0; i <= 14; i++) p.push([cx + r * Math.cos(a + i * Math.PI / 14), cy + r * Math.sin(a + i * Math.PI / 14)]); return p; };
  put('pickup', plate(pill(.375), () => .33, () => .06));
  const cap = curve([[-1.17, .37, 1], [-1.17, -1.02], [-1.1, -1.18], [-.93, -1.25], [.93, -1.25], [1.1, -1.18], [1.17, -1.02], [1.17, .37, 1]], true, 5), cf = field(cap, .04), crown = (x, y) => .98 - .3 * (1 - smooth(-.02, .3, sdf(cap, x, Math.min(y, .02))));
  put('cover', sheet(cf, cf.d, crown, true)); put('coverside', wall(cap, crown, () => .06));
  for (const [u, v] of [[541,799],[853,851],[506,506],[1052,636],[1225,1153],[546,1028],[858,1028],[804,1623]]) { const [x, y] = P(u, v); put('bushing', rod(.095, .04, x, y, .08, Math.PI / 2, 0, 0)); }
  for (const [u, v] of [[1186,1274],[1043,1464]]) { const [x, y] = P(u, v); put('dial', rod(.36, .36, x, y, .25, Math.PI / 2, 0, 0, 40)); put('dome', ball(x, y, .43, [.35, .35, .13])); }
  { const [x, y] = P(874, 1605); put('bushing', rod(.26, .1, x, y, .12, Math.PI / 2, 0, 0, 6)); put('spot', rod(.13, .02, x, y, .175, Math.PI / 2, 0, 0)); }

  put('neckplate', plate([[-.78, 3.4], [.78, 3.4], [.78, 5.2], [-.78, 5.2]], () => -DEEP, () => -DEEP - .06));
  for (const x of [-.55, .55]) for (const y of [3.65, 4.95]) put('bushing', rod(.13, .05, x, y, -DEEP - .08, Math.PI / 2, 0, 0));
  put('endpin', rod(.12, .34, 0, -6.06, -DEEP / 2, 0, 0, 0, 20, .22)); put('endpin', rod(.22, .34, -2.92, 7.33, -DEEP / 2, 0, 0, 0, 20, .12));

  const strings = []; for (let c = 0; c < 4; c++) { const xn = (c - 1.5) * .3, xb = (c - 1.5) * .515, p = posts[c]; strings.push({ course: c, x: [xb, xb, xn], pts: [[xb, -.6, .5], [xb, 0, .66], [xn, S, bz(S) + .075], [p[0] + .1, p[1], p[2]]], r: [.02, .016, .012, .009][c] }); }
  return { parts, strings, S, frets: 24, bridgeZ: .66, nutZ: bz(S) + .075, half: [.40, .36], mid: -6.8, low: -6.4, high: 19.6, single: true,
    dims: [['face', [-5.15, 0, .3], [-5.15, S, .3], [-1.4, 0, 0], 'Scale 13¾ in'], ['face', [-5.05, -1.6, 0], [5.19, -1.6, 0], [0, -5.7, 0], 'Body 10¼ in'], ['side', [0, -5.92, 0], [0, -5.92, -DEEP], [0, -1.9, 0], '1⅝ in']] };
}

// Rough outlines for the instruments still to be drawn. Right half of the body, from neck to tail; mirrored.
const half = p => curve([...p.map(q => [...q]), ...p.slice(0, -1).reverse().filter(q => q[0] > 0).map(([x, y, s]) => [-x, y, s])]);
const mandolin = [6, 13.9, .6];
