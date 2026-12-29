// The Army-Navy, two-point, mandocello, octave and bowlback. Same axes as geometry.js: inches, bridge at the origin.
function kit({ S, nut, slope, low, rise, tilt = TILT, under = .16 }) {
  const parts = [], put = (name, g, bind = 0) => parts.push({ name, g, bind });
  const bz = y => low + (S - y) * rise, hn = y => nut + (S - y) * slope, fy = n => S * 2 ** (-n / 12), hz = y => bz(S) - .03 - (y - S) * tilt, lean = Math.PI / 2 - Math.atan(tilt);
  const K = { parts, put, S, bz, hn, fy, hz };
  K.neck = (y0, depth) => put('neck', neckLoft({ y0, y1: S + .22, S, bz, hn, under, pinch: y => .1 * (1 - smooth(y0, y0 + 1.4, y)), depth }));
  K.board = poly => put('fingerboard', plate(poly, (x, y) => bz(y), (x, y) => bz(y) - under));
  K.riser = (y0, y1) => put('riser', plate([[-hn(y0) + .06, y0], [hn(y0) - .06, y0], [hn(y1) - .06, y1], [-hn(y1) + .06, y1]], (x, y) => bz(y) - under, () => 0));
  K.frets = (n, span) => { const L = []; for (let i = 1; i <= n; i++) { const y = fy(i), [l, r] = span?.(i, y) || [-hn(y) + .03, hn(y) - .03]; L.push(plate([[l, y - .017], [r, y - .017], [r, y + .017], [l, y + .017]], () => bz(y) + .04, () => bz(y) - .02)); } put('fret', join(L)); };
  K.dots = (list, r = .1) => { for (const [n, xs] of list) for (const x of xs) { const y = (fy(n) + fy(n - 1)) / 2; put('dot', rod(r, .012, x, y, bz(y) + .004, Math.PI / 2 + Math.atan(rise), 0, 0)); } };
  K.nut = () => put('nut', plate([[-nut, S - .01], [nut, S - .01], [nut, S + .17], [-nut, S + .17]], () => bz(S) + .06, () => bz(S) - .2));
  K.head = (poly, thick, slots = [], bind = 0) => {
    const f = field(poly, .03), dom = f.d.slice(), hb = (x, y) => hz(y) - thick;
    for (const s of slots) for (let k = 0; k < dom.length; k++) dom[k] = Math.min(dom[k], -sdf(s, f.x0 + (k % f.W) * f.step, f.y0 + Math.floor(k / f.W) * f.step));
    put('headstock', sheet(f, dom, (x, y) => hz(y), true), bind); put('headback', sheet(f, dom, hb, false)); for (const p of [poly, ...slots]) put('headside', wall(p, (x, y) => hz(y), hb));
  };
  // Posts from the top of each side down: [x, height above the nut, knob x, how far the knob sits below its post]
  K.posts = (list, thick, size) => list.map(([x, up, bx, drop = .5]) => {
    const y = S + up, z = hz(y), ky = y - drop, kz = hz(ky) - thick * .62;
    put('bushing', rod(.13, .05, x, y, z + .02, lean, 0, 0)); put('post', rod(.075, .34, x, y, z + .17, lean, 0, 0));
    put('shaft', rod(.045, Math.abs(bx - x) + .1, (x + bx) / 2, ky, kz, 0, 0, Math.PI / 2, 14)); put('knob', ball(bx, ky, kz, size)); return [x + (x < 0 ? .07 : -.07), y, z + .2];
  });
  K.tuners = (e0, e1, y0, y1, thick) => { for (const s of [-1, 1]) { const e = y => s * (e0 + (e1 - e0) * (y - y0) / (y1 - y0)); put('tunerplate', plate([[e(y0) - .16, y0], [e(y0) + .16, y0], [e(y1) + .16, y1], [e(y1) - .16, y1]], (x, y) => hz(y) - thick + .02, (x, y) => hz(y) - thick - .06)); } };
  // Eight strings: spread of courses and pairs at the nut, bridge and tail
  K.strings = ({ posts, n: [cn, pn], b: [cb, pb], t: [ct, pt], tail, bridge, r = [.02, .016, .012, .009] }) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
    const c = i >> 1, o = (i & 1) - .5, at = (a, b) => (c - 1.5) * a + o * b, xt = at(ct, pt), xb = at(cb, pb), xn = at(cn, pn);
    return { course: c, x: [xt, xb, xn], pts: [tail(xt, i), [xb, 0, bridge], [xn, S, bz(S) + .075], posts[[3, 2, 1, 0, 4, 5, 6, 7][i]]], r: r[c] };
  });
  K.done = o => ({ parts, S, nutZ: bz(S) + .075, ...o });
  return K;
}
const inOval = (cx, cy) => (x, y, a, b) => { const u = x - cx, v = y - cy, q = Math.hypot(u / a, v / b), l = Math.hypot(u / a / a, v / b / b) || 1e-6; return q * (1 - q) / l; };
// A pale ring lying on the top, between two ovals
const ringOn = (oval, box, z, a, b, c, d) => sheet(box, box.d.map((_, k) => { const x = box.x0 + (k % box.W) * box.step, y = box.y0 + Math.floor(k / box.W) * box.step; return Math.min(oval(x, y, a, b), -oval(x, y, c, d)); }), z, true);
const boxAt = (cx, cy, a, b, step = .035) => field([[cx - a, cy - b], [cx + a, cy - b], [cx + a, cy + b], [cx - a, cy + b]], step);
const cut = (f, fn) => { const d = f.d.slice(); for (let k = 0; k < d.length; k++) if (d[k] > 0) d[k] = Math.min(d[k], fn(f.x0 + (k % f.W) * f.step, f.y0 + Math.floor(k / f.W) * f.step)); return d; };
const slab = (parts, name, poly, z, thick, side, back, bind = 0) => { const f = field(poly, .05); parts.push({ name, g: sheet(f, f.d, z, true), bind }, { name: side, g: wall(poly, z, (x, y) => z(x, y) - thick), bind: 0 }, { name: back, g: sheet(f, f.d, (x, y) => z(x, y) - thick, false), bind: 0 }); };
const mirrored = list => [...list.map(([x, y, s]) => [x, y, s]), ...list.slice().reverse().filter(p => p[0] > .01).map(([x, y, s]) => [-x, y, s])];
const bridgeOn = (top, half, foot, H, slim, thick) => { const p = []; for (let x = -half; x <= half + .001; x += .15) p.push([x, top(x) + (Math.abs(x) < foot ? .14 * smooth(foot, foot - .25, Math.abs(x)) : -.01)]); for (let x = half; x >= -half - .001; x -= .15) p.push([x, Math.max(top(x) + .12, H - .03 - (H - slim) * smooth(foot - .05, foot + .4, Math.abs(x)))]); return stand(p, 0, thick); };

// Gibson Style DY "Army-Navy Special": flat top, flat back, no trim at all
function buildDY() {
  const K = kit({ S: 14, nut: .5625, slope: .0245, low: .30, rise: .022 }), { put, bz, hn, S } = K, RIM = 1.75, oval = inOval(0, 3.1), f = field(DY_BODY, .06);
  put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.33, 1.33)), () => 0, true)); put('back', sheet(f, f.d, () => -RIM, false)); put('sides', wall(DY_BODY, () => 0, () => -RIM));
  put('holeedge', wall(Array.from({ length: 64 }, (_, i) => [1.33 * Math.cos(i * Math.PI / 32), 3.1 + 1.33 * Math.sin(i * Math.PI / 32)]), () => 0, () => -.12));
  K.neck(6.95, y => .66 + .1 * (S - y) / 7 + 1.18 * Math.pow(1 - smooth(6.95, 8.5, y), 1.7) + .1 * smooth(13.2, 14.1, y)); K.riser(4.72, 7.2);
  K.board([[-hn(S), S], [-hn(4.72), 4.72], [hn(4.72), 4.72], [hn(S), S]]); K.frets(18); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.46, .46]], [15, [0]]]); K.nut();
  K.head(DY_HEAD, .55); K.tuners(.72, .92, S + 1.1, S + 4.9, .55);
  const posts = K.posts([-1, 1].flatMap(s => [[.91, 4.48, 1.63], [.86, 3.63, 1.58], [.80, 2.79, 1.53], [.735, 1.88, 1.47]].map(([x, u, b]) => [s * x, u, s * b])), .55, [.25, .23, .11]);
  put('bridge', bridgeOn(() => 0, 1.98, .85, .68, .24, .26));
  const tz = (x, y) => .2 - .12 * smooth(-4.4, -4.85, y) + .06 * smooth(-3.4, -4, y), tail = curve(mirrored([[0, -3.42], [.2, -3.48], [.34, -3.62], [.5, -3.6], [.66, -3.7], [.72, -3.88, 1], [.92, -3.94], [1.07, -4.12], [1.0, -4.32, 1], [1.07, -4.5], [.98, -4.68], [.87, -4.72, 1], [.87, -4.9, 1]]), true, 6), tf = field(tail, .05);
  put('tailpiece', sheet(tf, tf.d, tz, true)); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .08)); put('tailstrap', plate([[-.8, -4.9], [.8, -4.9], [.8, -4.78], [-.8, -4.78]], () => .1, () => -.9));
  const strings = K.strings({ posts, n: [.285, .09], b: [.44, .13], t: [.36, .11], bridge: .68, tail: x => [x, -3.8, .24] });
  return K.done({ strings, frets: 18, bridgeZ: .68, half: [.42, .32], mid: -7.4, low: -4.9, high: 19.7, rise: -1,
    dims: [['face', [-4.95, 0, .3], [-4.95, S, .3], [-1.3, 0, 0], 'Scale 14 in'], ['face', [-4.85, .2, 0], [4.85, .2, 0], [0, -6.6, 0], 'Body 9¾ in'], ['side', [0, -4.8, 0], [0, -4.8, -RIM], [0, -1.6, 0], '1¾ in']] });
}

// Lyon & Healy Style A: two points, a carved violin scroll and a shaped guard
function buildLH() {
  const K = kit({ S: 13.75, nut: .594, slope: .026, low: .32, rise: .052 }), { put, bz, hn, hz, S } = K, RIM = 1.875, oval = inOval(.09, 4.02), f = carve(field(LH_BODY, .05), .48, .11), top = (x, y) => sample(f, f.h, x, y);
  put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.36, .885)), (x, y, k) => f.h[k], true), .12); put('back', sheet(f, f.d, (x, y, k) => -RIM - f.h[k] * .95, false), .1); put('sides', wall(LH_BODY, () => 0, () => -RIM));
  const box = boxAt(.09, 4.02, 1.9, 1.5), lift = (x, y) => top(x, y) + .012; put('rosette', ringOn(oval, box, lift, 1.66, 1.24, 1.59, 1.17)); put('rosette', ringOn(oval, box, lift, 1.5, 1.04, 1.44, .98));
  K.neck(8.2, y => .66 + .1 * (S - y) / 6 + 1.35 * Math.pow(1 - smooth(8.2, 9.8, y), 1.6) + .1 * smooth(13, 13.9, y)); K.riser(4.8, 8.4);
  const step = curve([[-hn(4.75), 4.75, 1], [-.52, 4.72], [-.32, 4.55], [-.18, 4.3], [-.02, 4.13], [.14, 4.0], [.22, 3.8], [.27, 3.42], [.42, 3.28], [.62, 3.3], [hn(3.45), 3.5, 1]], false, 5);
  K.board([[-hn(S), S], ...step, [hn(S), S]]); K.frets(24, n => n < 19 ? null : [[-.42, -.14, .1, .2, .27, .34][n - 19], hn(3.8) - .06]); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.5, .5]], [15, [0]]]); K.nut();
  slab(K.parts, 'pickguard', LH_GUARD, (x, y) => bz(Math.max(0, y)) - .1, .09, 'guardside', 'guardback'); put('bushing', rod(.13, .05, 2.43, 5.61, bz(5.61) - .08, Math.PI / 2, 0, 0)); put('post', rod(.07, .6, 2.43, 5.61, .42, Math.PI / 2, 0, 0));
  // Headstock: an ebony plate, with the violin scroll rolled forward above it
  K.head(LH_HEAD, .72);
  const posts = K.posts([-1, 1].flatMap(s => [[.37, 4.18, 1.21, .1], [.42, 3.30, 1.26, .1], [.475, 2.45, 1.32, .12], [.54, 1.56, 1.36, .12]].map(([x, u, b, d]) => [s * x, u, s * b, d])), .72, [.24, .24, .13]);
  const cy = S + 5.2, cz = hz(cy) - .42; put('volute', rod(.80, 1.04, 0, cy, cz, 0, 0, Math.PI / 2, 48)); put('volutein', rod(.52, 1.6, 0, cy + .02, cz + .04, 0, 0, Math.PI / 2, 40)); put('volute', rod(.29, 2.2, 0, cy + .02, cz + .06, 0, 0, Math.PI / 2, 32)); put('crest', ball(0, cy + .1, cz, [.2, 1.08, .98]));
  for (const x of [-.5, .5]) put('bushing', rod(.07, .03, x * .85, S + (x < 0 ? 4.62 : 4.62), hz(S + 4.62) + .01, Math.PI / 2 - .25, 0, 0));
  put('bridge', bridgeOn(x => top(x, 0), 2.02, .95, 1.2, .74, .24));
  const tz = (x, y) => Math.max(0, top(x, Math.max(y, -4.5))) + .2 - .14 * smooth(-4.1, -4.9, y) + .08 * smooth(-2.8, -3.6, y), tf = field(LH_TAIL, .04); put('tailpiece', sheet(tf, tf.d, tz, true), .07); put('tailedge', wall(LH_TAIL, tz, (x, y) => tz(x, y) - .1)); put('tailstrap', plate([[-.6, -4.98], [.6, -4.98], [.6, -4.86], [-.6, -4.86]], () => .1, () => -.95)); put('endpin', rod(.15, .3, 0, -5.05, -.95, 0, 0, 0, 24, .12));
  const strings = K.strings({ posts, n: [.3, .09], b: [.47, .13], t: [.36, .12], bridge: 1.2, tail: x => [x, -2.8, tz(x, -3) - .02] });
  return K.done({ strings, frets: 24, bridgeZ: 1.2, half: [.44, .34], mid: -7.2, low: -5.1, high: 20.1, rise: -1,
    dims: [['face', [-5.1, 0, .4], [-5.1, S, .4], [-1.3, 0, 0], 'Scale 13¾ in'], ['face', [-5, .4, 0], [5, .4, 0], [0, -6.8, 0], 'Body 10 in'], ['side', [0, -4.9, 0], [0, -4.9, -RIM], [0, -1.6, 0], '1⅞ in']] });
}

// Gibson K-4 mandocello: the scroll body scaled up
function buildK4() {
  const K = kit({ S: 24.75, nut: .8125, slope: .0157, low: .46, rise: .036, under: .2 }), { put, bz, hn, hz, S } = K, RIM = 3.25, oval = inOval(-.05, 5.55), f = carve(field(K4_BODY, .055), .72, .14), top = (x, y) => sample(f, f.h, x, y);
  put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.83, 1.26)), (x, y, k) => f.h[k], true), .12); put('back', sheet(f, f.d, (x, y, k) => -RIM - f.h[k] * .95, false), .12); put('sides', wall(K4_BODY, () => 0, () => -RIM));
  const box = boxAt(-.05, 5.55, 2.6, 2.1, .04), lift = (x, y) => top(x, y) + .014; put('rosette', ringOn(oval, box, lift, 1.9, 1.33, 1.83, 1.26)); put('rosette', ringOn(oval, box, lift, 2.26, 1.69, 2.08, 1.51));
  const rope = []; for (const [a, b, n] of [[2.35, 1.78, 92], [2.0, 1.43, 76]]) for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n, g = Math.atan2(b * Math.cos(t), -a * Math.sin(t)), c = Math.cos(g), s = Math.sin(g), x = -.05 + a * Math.cos(t), y = 5.55 + b * Math.sin(t); rope.push(plate([[-.06, -.03], [.03, -.03], [.06, .03], [-.03, .03]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), (x, y) => top(x, y) + .016, (x, y) => top(x, y))); } put('rope', join(rope));
  K.neck(11.6, y => .82 + .14 * (S - y) / 13 + 2.4 * Math.pow(1 - smooth(11.6, 14, y), 1.6) + .12 * smooth(23.8, 24.9, y)); K.riser(7.2, 11.8);
  const step = curve([[-hn(7.07), 7.07, 1], [-.2, 7.07], [.08, 6.95], [.22, 6.6], [.27, 6.1], [.36, 5.84], [.62, 5.76], [.9, 5.88], [hn(6.3), 6.2, 1]], false, 6);
  K.board([[-hn(S), S], ...step, [hn(S), S]]); K.frets(24, n => n < 22 ? null : [[.22, .25, .29][n - 22], hn(6.4) - .06]); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.5, .5]], [15, [0]]], .1); K.nut();
  const gz = (x, y) => bz(Math.max(0, y)) - .1; slab(K.parts, 'pickguard', K4_GUARD, gz, .09, 'guardside', 'guardback'); put('clamp', plate([[3.95, 2.6], [6.75, 3.75], [6.7, 3.88], [3.9, 2.73]], () => .95, () => .89)); put('clamp', plate([[6.6, 3.55], [7.05, 3.75], [6.9, 4.15], [6.45, 3.95]], () => .97, () => -.12));
  K.head(K4_HEAD, .6, [], .06);
  const map = p => { const x = 688 + (p[0] - 558) * 1.08, y = 425 + (p[1] - 318) * 1.1; return [(x - (671 + (1165 - y) * .014)) / 160, S + (1165 - y) / 160, p[2]]; }, down = p => [p[0], p[1] + 178], on = (x, y) => hz(y) + .012, at = (x, y) => hz(y) - .01, L = [];
  const vase = [[538,474],[577,472],[571,500],[566,522],[546,522],[542,500]], bowl = curve([[523,452],[533,446],[552,452],[575,440],[592,447],[591,459],[580,468],[553,471],[533,467]]), knob = curve([[558,523],[570,535],[558,547],[546,535]]), foot = [[545,550],[571,549],[570,558],[583,569],[587,578],[530,578],[534,569],[546,560]];
  for (const p of [vase, bowl, knob, foot]) L.push(p, p.map(down));
  for (const [p, w] of [[[[486,399],[505,402],[520,415],[532,432],[545,444]],[1,8]],[[[548,440],[538,415],[540,385],[556,367],[573,376],[578,396],[567,413],[553,408],[553,396]],[7,4]],[[[553,368],[569,350],[561,335],[545,338],[541,347]],[6,3]],[[[562,340],[568,330],[570,318]],[5,1]],[[[560,442],[572,428],[588,422]],[6,1]],[[[558,770],[558,800]],[7,1]]]) L.push(ribbon(p, w));
  put('inlay', join(L.map(p => plate(p.map(map), on, at))));
  const posts = K.posts([[-1.0, 4.87, -1.95], [-.90, 3.97, -1.62], [-.90, 3.07, -1.5], [-.88, 2.08, -1.5], [.84, 4.86, 2.15], [.86, 3.97, 1.92], [.83, 3.03, 1.75], [.82, 2.05, 1.72]].map(p => [...p, .75]), .6, [.3, .25, .13]);
  K.tuners(.88, .88, S + 1, S + 5, .6);
  put('bridge', bridgeOn(x => top(x, 0), 2.62, 1.2, 1.5, 1.02, .3));
  const tz = (x, y) => Math.max(0, top(x, Math.max(y, -6.3))) + .22 - .15 * smooth(-5.8, -6.6, y) + .1 * smooth(-4.6, -5.4, y), tail = curve(mirrored([[0, -4.42], [.16, -4.5], [.32, -4.68], [.5, -4.8], [.62, -4.74], [.78, -4.76], [.86, -4.9], [.8, -5.05, 1], [.8, -6.7, 1]]), true, 6).map(([x, y]) => [x - .02, y]), tf = field(tail, .05);
  put('tailpiece', sheet(tf, tf.d, tz, true), .07); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .1)); put('tailstrap', plate([[-.8, -6.72], [.76, -6.72], [.76, -6.58], [-.8, -6.58]], () => .1, () => -1.3)); put('endpin', rod(.18, .4, 0, -6.85, -1.7, 0, 0, 0, 24, .14));
  const strings = K.strings({ posts, n: [.42, .11], b: [.6, .16], t: [.36, .12], bridge: 1.5, tail: x => [x, -4.75, tz(x, -4.9) - .02], r: [.034, .025, .017, .012] });
  return K.done({ strings, frets: 24, bridgeZ: 1.5, half: [.62, .4], mid: -12.6, low: -6.9, high: 31.7, rise: 6, wide: 17, key: 1 / 3,
    dims: [['face', [-6.8, 0, .4], [-6.8, S, .4], [-1.6, 0, 0], 'Scale 24¾ in'], ['face', [-6.72, .6, 0], [6.95, .6, 0], [0, -9, 0], 'Body about 14 in'], ['side', [0, -6.7, 0], [0, -6.7, -RIM], [0, -2, 0], '3¼ in']] });
}

// Howe-Orme octave: a small guitar body, with the top and back pressed into a long ridge down the middle
function buildHO() {
  const K = kit({ S: 17, nut: .65, slope: .0336, low: .46, rise: .009 }), { put, bz, hn, hz, S } = K, oval = inOval(0, 4.69);
  const BODY = curve(mirrored([[0, 9.5], [1.5, 9.47], [2.45, 9.26], [3.24, 8.77], [3.68, 8.2], [3.85, 7.55], [3.78, 6.85], [3.5, 6.05], [3.12, 5.25], [2.92, 4.62], [3.06, 3.95], [3.56, 3.15], [4.1, 2.3], [4.56, 1.38], [4.83, .4], [4.89, -.45], [4.75, -1.4], [4.25, -2.3], [3.35, -3.03], [2.2, -3.46], [1.1, -3.62], [0, -3.65]]), true, 6);
  const ridge = x => .3 * (Math.abs(x) < 3 ? Math.cos(x * Math.PI / 6) ** 2 : 0), rim = (x, y) => -2.75 + .3 * smooth(-3.6, 9.5, y) - ridge(x), f = field(BODY, .06);
  put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.52, 1.05)), x => ridge(x), true), .14); put('back', sheet(f, f.d, rim, false), .1); put('sides', wall(BODY, x => ridge(x), rim));
  put('holeedge', wall(Array.from({ length: 72 }, (_, i) => [1.52 * Math.cos(i * Math.PI / 36), 4.69 + 1.05 * Math.sin(i * Math.PI / 36)]), x => ridge(x), x => ridge(x) - .12));
  // Herringbone ring around the soundhole
  const box = boxAt(0, 4.69, 1.95, 1.5, .03), up = x => ridge(x) + .012, twist = []; put('rosette', ringOn(oval, box, up, 1.77, 1.33, 1.72, 1.28)); put('rosette', ringOn(oval, box, up, 1.58, 1.11, 1.52, 1.05));
  for (let i = 0; i < 80; i++) { const at = (t, k) => [(1.6 + .11 * k) * Math.cos(t), 4.69 + (1.13 + .14 * k) * Math.sin(t)], t = i * Math.PI / 40, h = .03; twist.push(plate([at(t, 0), at(t + h, 0), at(t + h * 1.6, .5), at(t + h, 1), at(t, 1), at(t + h * .6, .5)], up, x => ridge(x) - .02)); }
  put('rosette', join(twist));
  // The inlaid guard. The maker's monogram in the middle is left off.
  const GUARD = curve(mirrored([[0, 3.75], [1.1, 3.7], [1.6, 3.46], [1.98, 3.12], [2.45, 2.88, 1], [2.36, 2.62, 1], [2.66, 2.25], [2.74, 1.75], [2.5, 1.27], [2.08, 1.06], [1.58, 1.1, 1], [1.26, .82, 1], [.94, 1.05], [.4, 1.2], [0, 1.24]]), true, 6), gf = field(GUARD, .04);
  put('pickguard', sheet(gf, cut(gf, (x, y) => oval(x, y, 1.77, 1.33) * -1), x => ridge(x) + .008, true));
  const scroll = [[[.16, 1.42], [.62, 1.62], [.98, 2.1], [1.3, 2.62], [1.86, 2.9]], [[.98, 2.1], [1.42, 2.4], [1.98, 2.5], [2.36, 2.2], [2.34, 1.76], [2.0, 1.5], [1.7, 1.64], [1.76, 1.9]], [[1.3, 2.62], [1.24, 2.94], [1.0, 3.12]], [[1.42, 2.4], [1.74, 2.68], [2.1, 2.7]], [[.62, 1.62], [.98, 1.52], [1.24, 1.66], [1.16, 1.88]], [[.62, 1.62], [.56, 2.1], [.78, 2.6], [.66, 2.92]], [[2.36, 2.2], [2.16, 2.12], [2.02, 1.98]], [[2.0, 1.5], [2.2, 1.4], [2.36, 1.44]]];
  put('inlay', join(scroll.flatMap((q, i) => [1, -1].map(s => plate(ribbon(q.map(([x, y]) => [s * x, y]), i < 2 ? .05 : .038), x => ridge(x) + .022, x => ridge(x) - .01)))));
  K.neck(9.45, y => .7 + .12 * (S - y) / 8 + 1.7 * Math.pow(1 - smooth(9.45, 11, y), 1.6) + .1 * smooth(16, 17.1, y)); K.riser(6.13, 9.7);
  K.board([[-hn(S), S], [-hn(6.13), 6.13], [hn(6.13), 6.13], [hn(S), S]]); K.frets(17); K.dots([[3, [0]], [12, [-.42, .42]]], .11); K.dots([[15, [0]]], .07); K.nut();
  const mid = n => (K.fy(n) + K.fy(n - 1)) / 2, inlay = (list, z) => put('inlay', join(list.map(q => plate(q, z, (x, y) => z(x, y) - .03)))), diamond = (y, a, b) => [[-a, y], [0, y - b], [a, y], [0, y + b]], petal = (x, y, t, l, w) => curve([[0, 0, 1], [l * .55, w], [l, 0, 1], [l * .55, -w]].map(([u, v, c]) => [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t), c]), true, 4);
  inlay([diamond(mid(5), .42, .2), diamond(mid(7), .38, .1), ...[0, .5, -.5, Math.PI, Math.PI - .5, Math.PI + .5].map(t => petal(0, mid(10), t, .48, .055)), petal(0, mid(10), Math.PI / 2, .22, .07), petal(0, mid(10), -Math.PI / 2, .22, .07)], (x, y) => bz(y) + .008);
  const HEAD = curve(mirrored([[0, S + 6.12], [.6, S + 6.2], [.86, S + 6.08], [.98, S + 5.84], [.94, S + 5.58], [.72, S + 5.4, 1], [1.17, S + 1.4], [1.1, S + 1.12], [.84, S + .72], [.68, S + .32], [.65, S, 1]]), true, 6); K.head(HEAD, .55, [], .08);
  inlay([Array.from({ length: 10 }, (_, i) => { const r = i & 1 ? .115 : .3, t = Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(t), S + 5.72 + r * Math.sin(t)]; }), [[-.14, S + 3.2], [0, S + 2.7], [.14, S + 3.2], [0, S + 3.7]]], (x, y) => hz(y) + .01);
  const posts = K.posts([-1, 1].flatMap(s => [[.42, 4.74, 1.24], [.5, 3.85, 1.34], [.61, 2.94, 1.44], [.70, 2.05, 1.54]].map(([x, u, b]) => [s * x, u, s * b, .4])), .55, [.23, .21, .12]); K.tuners(.88, .55, S + 1.35, S + 5.1, .55);
  put('bridge', bridgeOn(x => ridge(x), 1.93, 1.15, .82, .42, .34));
  const tail = curve(mirrored([[0, -2.98], [.22, -3.02], [.4, -3.14, 1], [.62, -3.12], [.82, -3.26], [.8, -3.44, 1], [1.0, -3.52], [1.04, -3.72], [.9, -3.86, 1]]), true, 6), tf = field(tail, .04), tz = (x, y) => ridge(x) * .4 + .34 - .12 * smooth(-3.5, -3.86, y);
  put('tailpiece', sheet(tf, tf.d, tz, true)); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .08)); put('tailstrap', plate([[-.8, -3.86], [.8, -3.86], [.8, -3.7], [-.8, -3.7]], x => ridge(x) + .12, () => -1));
  const strings = K.strings({ posts, n: [.33, .1], b: [.52, .13], t: [.4, .12], bridge: .82, tail: x => [x, -3.05, ridge(x) + .26], r: [.026, .019, .014, .01] });
  return K.done({ strings, frets: 17, bridgeZ: .82, half: [.5, .32], mid: -9.8, low: -3.9, high: 23.3, rise: 2.4, wide: 13, key: .5,
    dims: [['face', [-5, 0, .3], [-5, S, .3], [-1.4, 0, 0], 'Scale about 17 in'], ['face', [-4.89, -.45, 0], [4.89, -.45, 0], [0, -4.9, 0], 'Body about 9¾ in'], ['side', [0, -3.65, 0], [0, -3.65, -2.75], [0, -1.4, 0], 'About 2¾ in']] });
}

// Embergher 5-bis: the bowl is swept along the outline and the side profile, one fluted rib at a time
const along = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][0] > y) i++; const [a, p] = list[i - 1], [b, q] = list[i], t = Math.max(0, Math.min(1, (y - a) / (b - a || 1))); return p + (q - p) * t; };
function patch(F, nu, nv, out) { // a surface from a function of u and v, facing away from out(p)
  const pos = [], nor = [], idx = [], e = .004, A = new THREE.Vector3(), B = new THREE.Vector3(); let turn = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = F(u, v), d = (a, b) => a.map((q, k) => q - b[k]), m = Math.max(.012, Math.min(.988, u));
    A.set(...d(F(Math.min(1, m + e), v), F(Math.max(0, m - e), v))); B.set(...d(F(m, Math.min(1, v + e)), F(m, Math.max(0, v - e)))); const n = A.cross(B); if (n.lengthSq() < 1e-14) n.set(0, 0, 1); n.normalize();
    const o = out(p), s = n.x * o[0] + n.y * o[1] + n.z * o[2]; turn += s; if (s < 0) n.negate(); pos.push(...p); nor.push(n.x, n.y, n.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const b = j * (nu + 1) + i, c = b + nu + 1; turn > 0 ? idx.push(b, b + 1, c, b + 1, c + 1, c) : idx.push(b, c, b + 1, b + 1, c, c + 1); }
  return geo(pos, nor, idx);
}
function buildEM() {
  const K = kit({ S: 13, nut: .475, slope: .037, low: .20, rise: .010, tilt: .27, under: .2 }), { put, bz, hn, hz, S } = K, side = EM_BODY.slice(0, EM_BODY.findIndex((p, i) => i > 5 && p[0] < .01) + 1).map(([x, y]) => [y, x]), bot = side.at(-1)[0];
  const z0 = y => -.042 * Math.max(0, -y - .3) ** 2, w = y => along(side, y), back = y => Math.max(along(EM_BACK, y), -z0(y) + .02), strip = y => Math.min(along([[7.6, .12], [5.7, .3], [3.8, .5], [1.8, .66], [-.2, .78], [-4.7, .78]], y), .8 * (back(y) + z0(y)));
  const oval = inOval(0, 3.2), f = field(EM_BODY, .05); put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.26, .93)), (x, y) => z0(y), true), .15);
  const out = p => [p[0], p[1] < -3 ? -.8 : .1, p[2] + 1.2], sec = (y, a, dent = 0) => { const zr = -z0(y) + strip(y), c = Math.cos(a), g = 1 - dent; return [w(y) * Math.sign(c) * Math.pow(Math.abs(c), .84) * g, y, -zr - (back(y) - zr) * Math.pow(Math.sin(a), .92) * g]; };
  const seam = a => { const s = Math.sin(a); return -.2 - 2.75 * (1 - Math.exp(-4 * Math.max(0, s - .06))) - .16 * Math.cos(6 * (a - Math.PI / 2)) * s; }, N = 34, ribs = [], TOP = 7.6;
  for (let i = 0; i < N; i++) ribs.push(patch((u, v) => { const a = Math.PI * (i + u) / N, y0 = seam(a), y = TOP + (y0 - .1 - TOP) * v; return sec(y, a, .032 * Math.sin(Math.PI * u) * Math.min(1, w(y) / 1.6) + .006 * smooth(.9, 1, v)); }, 5, 34, out)); put('ribs', join(ribs));
  put('clasp', patch((u, v) => { const a = Math.PI * Math.min(.9999, Math.max(.0001, u)), y0 = seam(a); return sec(y0 + (bot - y0) * v, a); }, 90, 22, out));
  const end = u => -.2 - .7 * (1 - u); for (const s of [-1, 1]) {
    const F = (a, b, lap = 0) => (u, v) => { const y = a(u) + (b(u) - a(u)) * v; return [s * (w(y) - lap * .1 * smooth(.9, 1, u)), y, z0(y) - strip(y) * u * (1 + lap)]; }, o = p => [s, p[1] < -3 ? -1 : 0, 0];
    put('sidestrip', patch(F(() => TOP, end), 4, 40, o)); put('clasp', patch(F(end, () => bot, .06), 12, 40, o));
  }
  // Black rosette with an ivory ring and a running vine, then the ebony guard drawn as an unrolling parchment
  const box = boxAt(0, 3.2, 1.95, 1.7, .035), ring = (z, ...r) => ringOn(oval, box, () => z, ...r); put('roseband', ring(.01, 1.68, 1.35, 1.41, 1.08)); put('rosette', ring(.014, 1.72, 1.39, 1.68, 1.35)); put('rosette', ring(.014, 1.41, 1.08, 1.26, .93));
  const vine = []; for (let i = 0; i < 22; i++) { const p = []; for (let j = 0; j <= 8; j++) { const t = (i + j / 8 * 1.12) * 2 * Math.PI / 22, q = .075 * Math.sin(j / 8 * Math.PI * 1.5) * (i % 2 ? 1 : -1); p.push([(1.545 + q) * Math.cos(t), 3.2 + (1.215 + q) * Math.sin(t)]); } vine.push(plate(ribbon(p, [.026, .008]), () => .02, () => .01)); } put('rope', join(vine));
  const gf = field(EM_GUARD, .04); put('roseband', sheet(gf, cut(gf, (x, y) => -oval(x, y, 1.73, 1.4)), (x, y) => z0(y) + .012, true)); for (const r of EM_ROLL) { const q = field(r, .03); put('parchment', sheet(q, q.d, (x, y) => z0(y) + .02, true)); }

  K.neck(7.35, y => .60 + .032 * (S - y) + .30 * Math.pow(1 - smooth(7.35, 9.8, y), 1.5) + .12 * smooth(12.4, 13.1, y));
  const edge = curve([[-hn(4.35), 4.35, 1], [-.45, 4.28], [-.05, 4.02], [.18, 3.63], [.33, 3.2], [.45, 2.7], [.5, 2.55], [.68, 2.5], [hn(2.7), 2.62, 1]], false, 6); K.board([[-hn(S), S], ...edge, [hn(S), S]]);
  K.frets(29, (n, y) => n < 19 ? null : [Math.min(.5, [-.36, -.1, .06, .16, .23, .29, .34, .39, .42, .45, .47][n - 19]) + .04, hn(y) - .03]);
  const petal = []; for (const n of [5, 7, 10, 12, 15, 17]) { const y = (K.fy(n) + K.fy(n - 1)) / 2, r = n < 9 ? .15 : .12; for (let q = 0; q < 6; q++) petal.push(plate(Array.from({ length: 8 }, (_, i) => { const t = i * Math.PI / 4, g = q * Math.PI / 3, u = r * .6 + r * .4 * Math.cos(t), v = r * .26 * Math.sin(t); return [u * Math.cos(g) - v * Math.sin(g), y + u * Math.sin(g) + v * Math.cos(g)]; }), (x, y) => bz(y) + .012, (x, y) => bz(y) - .01)); } put('dot', join(petal)); K.nut();
  // Slotted headstock that curls forward to a small framed mirror
  const slot = s => [[.15, S + 3.92], [.36, S + 3.92], [.44, S + 1.05], [.36, S + .98], [.22, S + 1.02]].map(([x, y]) => [s * x, y]); K.head(EM_HEAD, .74, [slot(-1), slot(1)]);
  const across = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)), ex = (name, poly, h) => put(name, withEdge(plate(poly, () => h, () => -h), across)), shift = hz(S + 4.4) + .93; const hook = EM_HOOK.map(([z, y]) => [z + shift, y]); ex('hook', hook, .4);
  const a = [.079 + shift, 19.01], b = [-.596 + shift, 18.144], nx = [.77, -.64], band = (t0, t1, q0, q1) => [[t0, q0], [t1, q0], [t1, q1], [t0, q1]].map(([t, q]) => [a[0] + (b[0] - a[0]) * t + nx[0] * q, a[1] + (b[1] - a[1]) * t + nx[1] * q]); ex('frame', band(-.06, 1.08, 0, .16), .5); ex('glass', band(.09, .92, .16, .2), .36);
  const posts = []; for (const s of [-1, 1]) [3.66, 2.88, 2.1, 1.3].forEach((u, i) => { const y = S + u, z = hz(y) - .13, x = s * (.74 - (u - 1.6) * .075); put('post', rod(.075, .5, s * .37, y, z, 0, 0, Math.PI / 2, 18)); put('wheel', rod(.17, .1, x + s * .06, y, z, 0, 0, Math.PI / 2, 20)); put('shaft', rod(.04, 1.1, x + s * .12, y - .32, z - .62, Math.PI / 2 - .26, 0, 0, 12)); put('knob', ball(x + s * .12, y - .46, z - 1.22, [.14, .26, .27])); posts.push([s * .3, y, z + .11]); });
  for (const s of [-1, 1]) put('tunerplate', withEdge(plate([[-.17, 0], [.17, 0], [.17, 3.5], [0, 3.72], [-.17, 3.5]], () => .03, () => -.03), new THREE.Matrix4().makeTranslation(s * .80, S + .75, hz(S + .75) - .28).multiply(new THREE.Matrix4().makeRotationZ(s * .075)).multiply(new THREE.Matrix4().makeRotationX(-Math.atan(.27))).multiply(across)));
  put('bridge', stand([[-2.05, 0], [1.55, 0], [1.55, .2], [1.0, .36], [-1.15, .36], [-2.05, .2]], 0, .2)); put('nut', stand([[-1.04, .34], [.9, .34], [.84, .5], [-.98, .5]], 0, .1));
  const tz = (x, y) => z0(Math.max(y, bot)) + .16 - .1 * smooth(-4.3, -4.95, y), tf = field(EM_TAIL, .04); put('tailpiece', sheet(tf, tf.d, tz, true)); put('tailedge', wall(EM_TAIL, tz, (x, y) => tz(x, y) - .07));
  put('strap', withEdge(plate(curve(mirrored([[0, 0], [.46, 0, 1], [.45, .4], [.38, .5], [.2, .62], [.08, .82], [.07, 1.12], [0, 1.2]]), true, 5), () => .05, () => 0), new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, .383, -.924), new THREE.Vector3(0, -.924, -.383)).setPosition(0, bot - .03, z0(bot) + .03)));
  const strings = K.strings({ posts, n: [.24, .08], b: [.43, .11], t: [.33, .1], bridge: .51, tail: x => [x, -4.1, z0(-4.1) + .1] });
  return K.done({ strings, frets: 29, bridgeZ: .51, half: [.42, .34], mid: -7.1, low: -4.9, high: 19.2, rise: -1.3,
    dims: [['face', [-4.1, 0, .3], [-4.1, S, .3], [-1.4, 0, 0], 'Scale 13 in'], ['face', [-3.92, -.8, 0], [3.92, -.8, 0], [0, -5.6, 0], 'Body about 7¾ in'], ['side', [0, -.9, 0], [0, -.9, -5.7], [0, -5.4, 0], 'About 5¾ in']] });
}

// The wall, oldest instrument to newest
const WALL = [
  { id: 'mandolino', name: 'Roman mandolin, about 1710', short: 'Roman', when: 'The early mandolin', build: buildRM },
  { id: 'orville', name: 'Orville Gibson, 1898', short: 'Orville', when: 'Carved by the founder', build: buildOG },
  { id: 'octave', name: 'Howe-Orme octave, about 1900', short: 'Octave', when: 'The octave mandolin', build: buildHO },
  { id: 'k-4', name: 'Gibson K-4, 1916', short: 'K-4', when: 'The mandocello', build: buildK4 },
  { id: 'a-4', name: 'Gibson A-4, 1917', short: 'A-4', when: 'The classic teardrop', build: buildA4 },
  { id: 'army-navy', name: 'Army-Navy Special, 1919', short: 'Army-Navy', when: 'The plain flatback', build: buildDY },
  { id: 'style-a', name: 'Lyon & Healy, 1919', short: 'Style A', when: 'The two-point', build: buildLH },
  { id: 'f-5', name: 'Gibson F-5, 1923', short: 'F-5', when: 'Bill Monroe’s mandolin', build: buildF5 },
  { id: 'a-5', name: 'Gibson A-5, 1923', short: 'A-5', when: 'The teardrop with f-holes', build: buildA5 },
  { id: '5-bis', name: 'Embergher 5-bis, 1927', short: '5-bis', when: 'The Roman bowlback', build: buildEM },
  { id: 'national', name: 'National, about 1930', short: 'National', when: 'The metal resonator', build: buildNA },
  { id: 'dobro', name: 'Dobro, about 1939', short: 'Dobro', when: 'The wooden resonator', build: buildDO },
  { id: 'mandocaster', name: 'Fender Mandocaster, 1956', short: 'Mandocaster', when: 'Four strings, solid body', build: buildMC },
  { id: 'h35', name: 'Harmony H35, 1967', short: 'H35', when: 'The electric batwing', build: buildH35 }
];
