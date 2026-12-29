// The two resonator mandolins: a spun cone under a pierced metal cover. Same axes as geometry.js: inches, bridge at the origin.
const turned = (cx, cy, r, n = 12, a = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a + i * 2 * Math.PI / n), cy + r * Math.sin(a + i * 2 * Math.PI / n)]);
// A flat round plate with crisp holes, and the thickness of the metal inside each hole
function pierced(R, holes, z, thick) {
  const rim = turned(0, 0, R, 120), V = p => p.map(([x, y]) => new THREE.Vector2(x, y)), all = [rim, ...holes].flat(), idx = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V(rim), holes.map(V))) { const [p, q, r] = [all[a], all[b], all[c]]; (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0 ? idx.push(a, b, c) : idx.push(a, c, b); }
  return [geo(all.flatMap(([x, y]) => [x, y, z]), all.flatMap(() => [0, 0, 1]), idx), join(holes.map(h => wall(h, () => z, () => z - thick)))];
}
// Rings turned from a profile of [radius, height], outside to inside
function lathe(profile, n = 120) {
  const pos = [], nor = [], idx = [];
  for (let i = 1; i < profile.length; i++) {
    const [r0, z0] = profile[i - 1], [r1, z1] = profile[i], l = Math.hypot(r0 - r1, z1 - z0), nr = (z1 - z0) / l, nz = (r0 - r1) / l, b = pos.length / 3;
    for (let k = 0; k <= n; k++) { const c = Math.cos(k * 2 * Math.PI / n), s = Math.sin(k * 2 * Math.PI / n); pos.push(r0 * c, r0 * s, z0, r1 * c, r1 * s, z1); nor.push(nr * c, nr * s, nz, nr * c, nr * s, nz); }
    for (let k = 0; k < n; k++) { const a = b + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  return geo(pos, nor, idx);
}
const turnBy = (list, t) => list.map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]);
const strapOver = (half, foot, low, high) => [[-half, low], [-half, low + .06], [-foot, low + .07], [-foot + .22, high - .05], [-foot + .4, high], [foot - .4, high], [foot - .22, high - .05], [foot, low + .07], [half, low + .06], [half, low], [foot - .07, low], [foot - .29, high - .1], [foot - .43, high - .07], [.43 - foot, high - .07], [.29 - foot, high - .1], [.07 - foot, low]];
const METAL = ['cover', 'flange', 'handrest', 'tailpiece', 'tailedge', 'tailstrap', 'rib'];

// National Style 1: a pear-shaped body of plated metal
function buildNA() {
  const K = kit({ S: 15, nut: .625, slope: .0278, low: .46, rise: .022 }), { put, bz, hn, hz, S } = K, RIM = 2.625;
  const BODY = curve(mirrored([[0, 7.62], [.95, 7.58], [1.9, 7.27], [2.76, 6.55], [3.4, 5.48], [3.98, 4.18], [4.72, 2.92], [5.7, 1.5], [6.2, .3], [6.375, -.95], [6.12, -2.35], [5.35, -3.65], [4.08, -4.72], [2.45, -5.36], [1.2, -5.56], [0, -5.6]]), true, 7), f = field(BODY, .055);
  put('top', sheet(f, f.d, () => 0, true)); put('back', sheet(f, f.d, () => -RIM, false)); put('sides', wall(BODY, () => 0, () => -RIM));
  // Fine engraved lines just inside the edge, front and back
  const inset = a => BODY.map((p, i) => { const q = BODY[(i + BODY.length - 1) % BODY.length], r = BODY[(i + 1) % BODY.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]), nx = (r[1] - q[1]) / l * a, ny = -(r[0] - q[0]) / l * a; return [[p[0] + nx, p[1] + ny], [p[0] - nx, p[1] - ny]].sort((u, v) => sdf(BODY, ...v) - sdf(BODY, ...u))[0]; });
  const line = (a, z, up) => { const A = inset(a), B = inset(a + .028), n = A.length; put('rope', geo([...A, ...B].flatMap(([x, y]) => [x, y, z]), [...A, ...B].flatMap(() => [0, 0, up ? 1 : -1]), A.flatMap((_, i) => [i, (i + 1) % n, n + i, (i + 1) % n, n + (i + 1) % n, n + i]))); }; for (const a of [.22, .32]) { line(a, .008, true); line(a, -RIM - .008, false); }
  // Cover: nine diamonds of small holes, with a round opening for the bridge
  const holes = [turned(0, 0, .8, 48)], T = Math.PI / 180;
  for (let g = 0; g < 9; g++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) holes.push(turned(...turnBy([[(i - j) * .16, 4.62 - (i + j) * .13]], g * 40 * T)[0], .062, 10));
  const Z = .2, [plateTop, rims] = pierced(4.82, holes, Z, .05); put('cover', plateTop); put('holeedge', rims); put('flange', lathe([[5.02, 0], [5.02, .1], [4.96, .17], [4.88, .2], [4.82, Z]]));
  put('well', geo([...turned(0, 0, 4.8, 60).flatMap(p => [...p, .02]), 0, 0, .02], Array(61).fill([0, 0, 1]).flat(), Array.from({ length: 60 }, (_, i) => [60, i, (i + 1) % 60]).flat()));
  put('biscuit', rod(.62, .14, 0, 0, .12, Math.PI / 2, 0, 0, 40));
  for (const a of [60, 140, 220, 300]) { const [x, y] = turnBy([[0, 2.7]], a * T)[0]; put('rib', withEdge(new THREE.SphereGeometry(1, 24, 12), M(x, y, Z - .01, 0, 0, a * T, [.075, 1.62, .06]))); }
  for (let i = 0; i < 9; i++) { const [x, y] = turnBy([[0, 4.9]], (i * 40 + 20) * T)[0]; put('bushing', rod(.075, .05, x, y, .21, Math.PI / 2, 0, 0)); }
  put('bridge', stand([[-.72, .15], [.72, .15], [.72, .9], [.6, 1], [-.6, 1], [-.72, .9]], 0, .14)); put('handrest', stand(strapOver(1.5, 1.36, Z, 1.24), 0, .94));

  K.neck(7.5, y => .7 + .12 * (S - y) / 7.5 + 1.35 * Math.pow(1 - smooth(7.5, 9, y), 1.7) + .1 * smooth(14.1, 15.1, y)); K.riser(5.08, 7.75);
  K.board([[-hn(S), S], [-hn(5.08), 5.08], [hn(5.08), 5.08], [hn(S), S]]); K.frets(18); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.48, .48]], [15, [0]], [17, [-.52, .52]]], .09); K.nut();
  // Headstock. The maker's shield is left off.
  K.head(curve(mirrored([[0, S + 6.78], [.32, S + 6.73], [.56, S + 6.56, 1], [.86, S + 6.42], [1.04, S + 6.16], [1.17, S + 5.82, 1], [1.13, S + 4], [1.13, S + 1.72], [1.04, S + 1.25], [.8, S + .72], [.66, S + .3], [.63, S, 1]]), true, 6), .58); K.tuners(.72, .72, S + 1.75, S + 5.45, .58);
  const posts = K.posts([-1, 1].flatMap(s => [4.98, 4.08, 3.18, 2.28].map(u => [s * .7, u, s * 1.62, .22])), .58, [.25, .23, .12]);
  const tail = curve(mirrored([[0, -3.08], [.86, -3.08], [.98, -3.16], [.98, -3.38, 1], [.72, -3.52], [.5, -3.86], [.43, -4.4], [.52, -4.9], [.7, -5.3], [.78, -5.62, 1]]), true, 6), tf = field(tail, .04), tz = (x, y) => .2 + .52 * smooth(-5.5, -3.7, y) - .1 * (x / .8) ** 2;
  put('tailpiece', sheet(tf, tf.d, tz, true)); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .09)); put('tailstrap', plate([[-.76, -5.66], [.76, -5.66], [.76, -5.56], [-.76, -5.56]], () => .1, () => -1.1)); put('endpin', rod(.16, .3, 0, -5.78, -.7, 0, 0, 0, 24, .12));
  const cx = [-.72, -.24, .24, .72]; for (const x of cx) put('spot', rod(.11, .02, x, -3.27, tz(x, -3.27) + .004, Math.PI / 2, 0, 0, 20));
  const strings = K.strings({ posts, n: [.32, .09], b: [.42, .12], t: [.48, .08], bridge: 1.03, tail: x => [x, -3.22, tz(x, -3.22) + .03] });
  for (const p of K.parts) if (METAL.includes(p.name) || ['top', 'back', 'sides'].includes(p.name)) p.metal = 1; for (const p of K.parts) if (/^head/.test(p.name)) p.dark = .35;
  return K.done({ strings, frets: 18, bridgeZ: 1.03, half: [.44, .34], mid: -7.9, low: -6.5, high: 21.9, rise: .2, wide: 14.5, metal: true,
    dims: [['face', [-6.75, 0, .4], [-6.75, S, .4], [-1.4, 0, 0], 'Scale 15 in'], ['face', [-6.375, -.95, 0], [6.375, -.95, 0], [0, -6.4, 0], 'Body 12¾ in'], ['side', [0, -5.6, 0], [0, -5.6, -RIM], [0, -1.7, 0], '2⅝ in']] });
}

// Dobro Model 210: a wooden body with a moon-and-star cover
function buildDO() {
  const K = kit({ S: 13.5, nut: .594, slope: .0257, low: .46, rise: .024 }), { put, bz, hn, hz, S } = K, RIM = 2.3125, P = (u, v, s) => [(u - 507) / 39.1, (525 - v) / 39.1, s];
  const BODY = curve(mirrored([[0, 7.55], [1.2, 7.55], [1.9, 7.5], [2.52, 7.3], [2.9, 6.85], [3.04, 6.2], [3.07, 5.62], [3.25, 5.04], [3.78, 4.42], [4.45, 3.6], [5.07, 2.3], [5.41, 1.05], [5.5, -.1], [5.34, -1.4], [4.8, -2.6], [3.88, -3.78], [2.63, -4.72], [1.35, -5.17], [0, -5.3]]), true, 7), f = field(BODY, .045);
  const F = curve([[427,250],[415,266],[410,288,1],[420,297],[421,312],[414,331,1],[427,322],[435,304],[429,291,1],[425,278],[430,262]].map(p => P(...p)), true, 5), dots = [turned(...P(440, 258).slice(0, 2), .17, 24), turned(...P(404, 324).slice(0, 2), .17, 24)], cuts = [F, ...dots], dom = cut(f, (x, y) => y > 4.7 && y < 7.3 && Math.abs(x) > 1.4 && Math.abs(x) < 3 ? -Math.max(...cuts.map(h => sdf(h, -Math.abs(x), y))) : 9);
  put('top', sheet(f, dom, () => 0, true), .1); put('back', sheet(f, f.d, () => -RIM, false), .1); put('sides', wall(BODY, () => 0, () => -RIM)); put('holeedge', join(cuts.flatMap(h => [h, h.map(([x, y]) => [-x, y])]).map(h => wall(h, () => 0, () => -.14))));
  // Cover: twelve crescents with a star inside each
  const arc = (c, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.sin(a), c + r * Math.cos(a)]; }), T = Math.PI / 180, holes = [], horn = Math.asin(.453 / .515);
  const moon = [...arc(3.3, .46, -100 * T, 100 * T, 22), ...arc(3.3 - .325, .515, horn, -horn, 14).slice(1, -1)], star = Array.from({ length: 10 }, (_, i) => { const r = i & 1 ? .115 : .285; return [r * Math.sin(i * Math.PI / 5), 2.6 + r * Math.cos(i * Math.PI / 5)]; });
  for (let i = 0; i < 12; i++) holes.push(turnBy(moon, (15 + i * 30) * T), turnBy(star, (15 + i * 30) * T));
  const Z = .34, [plateTop, rims] = pierced(4.18, holes, Z, .05); put('cover', plateTop); put('holeedge', rims); put('flange', lathe([[4.875, 0], [4.875, .06], [4.42, .06], [4.36, .1], [4.24, .32], [4.18, Z]]));
  put('well', geo([...turned(0, 0, 4.3, 60).flatMap(p => [...p, .02]), 0, 0, .02], Array(61).fill([0, 0, 1]).flat(), Array.from({ length: 60 }, (_, i) => [60, i, (i + 1) % 60]).flat()));
  for (let i = 0; i < 12; i++) { const [x, y] = turnBy([[0, 4.63]], (15 + i * 30) * T)[0]; put('bushing', rod(.09, .05, x, y, .08, Math.PI / 2, 0, 0)); }
  put('bridge', stand([[-.8, Z], [.8, Z], [.8, .9], [.66, 1], [-.66, 1], [-.8, .9]], 0, .12)); put('handrest', stand(strapOver(1.82, 1.42, Z, 1.24), 0, .52)); for (const x of [-1.63, 1.63]) put('bushing', rod(.1, .05, x, 0, Z + .08, Math.PI / 2, 0, 0));

  K.neck(7.45, y => .66 + .12 * (S - y) / 6 + 1.2 * Math.pow(1 - smooth(7.45, 8.9, y), 1.7) + .1 * smooth(12.7, 13.6, y)); K.riser(4.29, 7.6);
  const board = [[-hn(S), S], [-hn(4.29), 4.29], [hn(4.29), 4.29], [hn(S), S]], bf = field(board, .03); put('fingerboard', sheet(bf, bf.d, (x, y) => bz(y), true), .045); put('riser', wall(board, (x, y) => bz(y), (x, y) => bz(y) - .16));
  K.frets(19, (i, y) => [-hn(y) + .05, hn(y) - .05]); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.47, .47]], [15, [0]], [17, [-.5, .5]]], .085); K.nut();
  // Headstock. The maker's banner is left off.
  K.head(curve(mirrored([[0, S + 6.02], [.66, S + 6.0], [1.02, S + 5.9], [1.18, S + 5.6], [1.17, S + 4.7], [1.08, S + 3.3], [.95, S + 2.03], [.77, S + 1.02], [.64, S + .5], [.6, S, 1]]), true, 6), .55); K.tuners(.5, .72, S + 2, S + 5.5, .55);
  const posts = K.posts([-1, 1].flatMap(s => [[.72, 5.06, 1.65], [.65, 4.19, 1.58], [.58, 3.32, 1.5], [.51, 2.44, 1.43]].map(([x, u, b]) => [s * x, u, s * b, .05])), .55, [.26, .24, .12]);
  const tail = curve(mirrored([[0, -2.2], [.95, -2.2], [1.12, -2.3], [1.16, -2.55], [1.08, -2.95], [.88, -3.5], [.7, -3.95], [.63, -4.5], [.62, -5.34, 1]]), true, 6), tf = field(tail, .04), tz = (x, y) => .17 + .5 * smooth(-5.2, -3.3, y);
  put('tailpiece', sheet(tf, tf.d, tz, true)); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .07)); put('tailstrap', plate([[-.62, -5.4], [.62, -5.4], [.62, -5.3], [-.62, -5.3]], () => .1, () => -1)); put('endpin', rod(.16, .3, 0, -5.52, -.75, 0, 0, 0, 24, .12));
  for (const x of [-.72, -.24, .24, .72]) put('spot', rod(.1, .02, x, -2.5, tz(x, -2.5) + .004, Math.PI / 2, 0, 0, 20));
  const strings = K.strings({ posts, n: [.3, .09], b: [.42, .12], t: [.48, .08], bridge: 1.03, tail: x => [x, -2.45, tz(x, -2.45) + .03] });
  for (const p of K.parts) { if (METAL.includes(p.name)) p.metal = 1; if (['back', 'sides', 'neck'].includes(p.name) || /^head/.test(p.name)) p.dark = 1; }
  return K.done({ strings, frets: 19, bridgeZ: 1.03, half: [.44, .34], mid: -7, low: -5.6, high: 19.7, rise: -1, wide: 13, metal: true,
    dims: [['face', [-5.75, 0, .4], [-5.75, S, .4], [-1.4, 0, 0], 'Scale 13½ in'], ['face', [-5.5, -.1, 0], [5.5, -.1, 0], [0, -6.6, 0], 'Body 11 in'], ['side', [0, -5.3, 0], [0, -5.3, -RIM], [0, -1.7, 0], '2⁵⁄₁₆ in']] });
}
