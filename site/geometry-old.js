// The two oldest: a Roman mandolin and Orville Gibson's own. Same axes as geometry.js: inches, bridge at the origin.
const disc = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i * 2 * Math.PI / n), cy + r * Math.sin(i * 2 * Math.PI / n)]);

// Roman mandolin, about 1710: thirteen ribs of dark wood and engraved ivory, a double eagle in the rose, gut frets and a sickle-shaped head
function buildRM() {
  const S = 13.92, K = kit({ S, nut: .84, slope: .024, low: .10, rise: -.0145, under: .12 }), { put, bz, hn } = K, HOLE = [0, 4.39], oval = inOval(...HOLE), flat = z => () => z, turnAll = 2 * Math.PI, RM_BODY = curve([...RM_SIDE, ...RM_SIDE.slice(0, -1).reverse().map(([x, y, s]) => [-x, y, s])], true, 6);
  const side = RM_BODY.slice(0, RM_BODY.reduce((b, p, i) => p[1] < RM_BODY[b][1] ? i : b, 0) + 1).map(([x, y]) => [y, x]), bot = side.at(-1)[0]; side.at(-1)[1] = 0;
  const w = y => along(side, y), deep = curve([[8.73, .74], [8.5, .79], [7.78, 1.15], [7.06, 1.39], [5.6, 1.84], [4.17, 2.2], [2.7, 2.52], [1.99, 2.65], [1.24, 2.67], [.52, 2.56], [.1, 2.43], [-.33, 2.22], [-.78, 1.82], [-1.07, 1.5], [-1.36, 1.08], [bot, .9]], false, 5), back = y => along(deep, y);
  const f = field(RM_BODY, .04); put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1, 1)), flat(0), true), .06);
  put('roseband', sheet(f, f.d.map((v, k) => f.y0 + Math.floor(k / f.W) * f.step > 8.2 ? -1 : Math.min(v - .06, .11 - v)), flat(.012), true));
  for (const s of [-1, 1]) put('roseband', plate([[.93, 8.73], [.56, 8.73], [.58, 7.95], [.64, 8.32], [.78, 8.42], [1.0, 8.3]].map(([x, y]) => [s * x, y]), flat(.014), flat(0)));

  // Bowl. Dark ribs at both edges and down the middle, ivory between, a pale line at every seam
  const out = p => [p[0], p[1] < -.9 ? -.8 : .05, p[2] + .8], sec = (y, a, g = 1) => [w(y) * Math.cos(a) * g, y, -back(y) * Math.sin(a) * g], TOP = 8.62, N = 13, at = v => TOP + (bot - TOP) * (1 - (1 - v) ** 1.5);
  const ivory = [], ebony = [], seams = []; for (let i = 0; i < N; i++) (i % 2 ? ivory : ebony).push(patch((u, v) => sec(at(v), Math.PI * (i + u) / N), 5, 48, out));
  for (let i = 1; i < N; i++) seams.push(patch((u, v) => sec(at(v), Math.PI * i / N + (u - .5) * .02, 1.004), 1, 48, out));
  put('ivory', join(ivory)); put('ebony', join(ebony)); put('engrave', join(seams));
  // Flowers engraved on the ivory: a stem with leaves, and a bloom every inch or so
  const cuts = [], ink = (i, pts, r) => { // pts are [across the rib -1..1, y]; r is the line's half width in inches
    const c = curve(pts, false, 5), pos = [], nor = [], idx = [], P = ([u, y]) => sec(y, Math.PI * (i + .5 + u * .5) / N, 1.007);
    c.forEach((p, k) => { const a = P(c[Math.max(0, k - 1)]), b = P(c[Math.min(c.length - 1, k + 1)]), q = P(p), t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), n = new THREE.Vector3(q[0] / w(p[1]) ** 2, .02, q[2] / back(p[1]) ** 2).normalize(), o = t.cross(n).multiplyScalar(r * (.5 + .5 * Math.sin(Math.PI * k / (c.length - 1)))); for (const s of [-1, 1]) { pos.push(q[0] + s * o.x, q[1] + s * o.y, q[2] + s * o.z); nor.push(n.x, n.y, n.z); } if (k) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k); });
    cuts.push(geo(pos, nor, idx)); };
  for (let i = 1; i < N; i += 2) for (let n = 0, y = 7.6 - (i % 4) * .12; y > -.6; n++) {
    const h = .34 + .42 * Math.min(1, w(y) / 2.4), s = (n + (i >> 1)) % 2 ? 1 : -1, e = y - h; if (e < -.9) break;
    ink(i, [[s * .1, y], [-s * .22, y - h * .5], [s * .1, e]], .014);
    for (const q of [-1, 1]) { ink(i, [[-s * .15, y - h * .35], [q * .5, y - h * .2], [q * .72, y + h * .02]], .016); ink(i, [[-s * .15, y - h * .4], [q * .62, y - h * .38], [q * .72, y + h * .02]], .012); }
    if (n % 2) for (let p = 0; p < 5; p++) { const a = p * turnAll / 5 + .3, X = Math.cos(a), Y = Math.sin(a) * h * .27, c = e + h * .1; ink(i, [[0, c], [X * .62 - Y * .5, c + Y * .8 + X * .05], [X * .7, c + Y], [X * .62 + Y * .5, c + Y * .8 - X * .05], [0, c]], .013); }
    else for (const q of [-1, 0, 1]) ink(i, [[0, e - h * .06], [q * .42 - .12, e + h * .12], [q * .55, e + h * .34], [q * .42 + .12, e + h * .12], [0, e - h * .06]], .013);
    y = e - .03;
  }
  put('engrave', join(cuts));
  const low = q => { let a = bot, b = .2; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; back(m) < q ? a = m : b = m; } return b; };
  put('ivory', patch((u, v) => { const q = .001 + .86 * v, c = Math.abs(2 * u - 1), y = bot + (1.6 - bot) * c ** 2.6 * (1 - .35 * v), x = w(y) * Math.sqrt(Math.max(0, 1 - (q / back(y)) ** 2)); return [Math.sign(u - .5) * x * 1.012, y - .015 * (1 - c), -q]; }, 90, 6, out)); // the ivory cap at the tail

  // Rose: a ring of chip carving round a crowned double eagle
  const px = ([x, y, s]) => [(x - 500) * .00254, HOLE[1] + (520 - y) * .00254, s], flip = ([x, y, s]) => [1000 - x, y, s], leaf = [], put2 = (p, z) => { const q = p.map(px); leaf.push(plate(q, flat(z), flat(z - .06))); }, both = (p, z = -.04) => { put2(p, z); put2(p.map(flip), z); }, shape = p => curve(p, true, 3), rib = (p, r) => ribbon(p, r);
  put('holeedge', wall(disc(...HOLE, 1, 72), flat(0), flat(-.12))); put('roseback', plate(disc(...HOLE, 1.02), flat(-.25), flat(-.27)));
  const ring = (a, b, z, name) => put(name, join(disc(...HOLE, a, 90).map((p, i, A) => { const B = disc(...HOLE, b, 90), j = (i + 1) % 90; return plate([p, A[j], B[j], B[i]], flat(z), flat(z - .012)); })));
  ring(1.21, .995, .012, 'roseband'); const chips = []; for (let i = 0; i < 44; i++) { const a = i * turnAll / 44, b = a + turnAll / 88, d = turnAll / 44, P = (r, t) => [HOLE[0] + r * Math.cos(t), HOLE[1] + r * Math.sin(t)]; chips.push(plate([P(1.185, a - d * .36), P(1.185, a + d * .36), P(1.11, a + d * .02)], flat(.024), flat(.01)), plate([P(1.035, b - d * .36), P(1.035, b + d * .36), P(1.105, b)], flat(.024), flat(.01))); } put('lattice', join(chips));
  both(shape([[297,312,1],[288,280],[318,245],[360,224],[410,222],[445,245],[470,275],[486,300],[500,322,1],[500,352,1],[470,342],[440,326],[400,314],[365,297],[335,280],[312,295]]));
  both([[334,215],[343,165],[356,180],[368,160],[380,176],[392,157],[403,174],[416,160],[427,214]]);
  both([[500,136],[482,165],[494,178],[465,190],[482,206],[500,202]]); both(rib([[497,205],[486,235],[470,262]], [11, 9]));
  put2([[440,340],[462,352],[468,392],[446,416],[554,416],[532,392],[538,352],[560,340],[525,330],[475,330]], -.045); put2(shape([[442,424,1],[558,424,1],[590,470],[600,520],[572,585],[530,640],[500,682,1],[470,640],[428,585],[400,520],[410,470]]), -.03);
  both(rib([[445,328],[350,362],[282,350],[238,308],[226,262]], [6, 9])); both(rib([[226,262],[218,325],[258,372],[340,384],[424,432]], [8, 13]));
  both([[242,402],[310,388],[380,405],[424,436],[408,470],[388,520],[372,568],[358,524],[336,566],[318,532],[292,586],[278,536],[238,580],[226,526],[214,480],[228,440]]);
  for (const p of [[[166,330],[190,372],[250,398]], [[142,392],[180,428],[236,440]], [[118,470],[168,488],[226,484]], [[116,512],[170,520],[226,508]]]) both(rib(p, [5, 13]));
  both(rib([[226,530],[180,580],[134,634]], [15, 7])); both([[430,570],[395,575],[345,612],[372,612],[338,642],[380,640],[372,668],[420,640],[452,620]]);
  const petals = (x, y, r, n, t) => { for (let i = 0; i < n; i++) { const a = t + i * turnAll / n, c = Math.cos(a), s = Math.sin(a); both(shape([[x, y, 1], [x + r * .55 * c - r * .24 * s, y + r * .55 * s + r * .24 * c], [x + r * c, y + r * s, 1], [x + r * .55 * c + r * .24 * s, y + r * .55 * s - r * .24 * c]])); } };
  petals(276, 694, 72, 5, -Math.PI / 2); petals(402, 712, 56, 4, -Math.PI / 2 + .2); both(rib([[340,718],[402,752],[470,748],[498,690]], [9, 12])); both(rib([[140,650],[205,640],[262,690]], [9, 9])); both(rib([[150,700],[215,735],[270,706]], [8, 8]));
  both(rib([[268,712],[262,770],[206,790]], [8, 9])); both(rib([[404,756],[340,790],[330,850],[352,884]], [9, 10])); both(rib([[498,800],[440,776],[398,820],[410,880],[440,904]], [10, 9])); both(rib([[330,800],[280,800],[250,836]], [8, 9]));
  put2(shape([[500,750,1],[470,800],[482,850],[500,912,1],[518,850],[530,800]]), -.03); put('lattice', join(leaf));
  const lines = []; for (let i = -5; i <= 6; i++) for (const s of [-1, 1]) { const c = i * 20; const q = []; for (let t = 0; t <= 12; t++) { const y = 446 + t * 18, x = 500 + s * (c + (y - 446) * .45), lim = y < 520 ? 60 + (y - 446) * .5 : 97 - (y - 520) * .6; if (Math.abs(x - 500) < lim - 4) q.push(px([x, y])); } if (q.length > 1) lines.push(plate(ribbon([q[0], q.at(-1)], .005), flat(-.026), flat(-.031))); }
  for (const m of [p => p, flip]) for (const q of [[[262,404],[236,440],[222,482]],[[318,392],[286,450],[262,520]],[[372,404],[340,460],[318,526]],[[416,434],[388,480],[364,522]],[[240,440],[320,446],[404,470]],[[226,482],[310,490],[386,514]],[[250,404],[330,414],[418,440]],[[232,522],[300,528],[368,522]]]) lines.push(plate(ribbon(q.map(m).map(px), .0045), flat(-.036), flat(-.042)));
  for (const s of [-1, 1]) lines.push(plate(disc(...px([500 + s * 110, 263]), .02, 10), flat(-.036), flat(-.042))); put('engrave', join(lines));

  // Neck and flush fingerboard, later widened on the bass side, with two ivory panels and pearl dots
  const depth = y => .40 + .36 * (S - y) / 5.4, L = y => -1.15 - .0155 * (S - y), BZ = d => (x, y) => bz(y) + d, E = 8.73; K.neck(8.4, depth); K.board([[L(S), S], [L(E), E], [hn(E), E], [hn(S), S]]);
  put('ebony', plate([[L(S), S], [-hn(S) + .05, S], [-hn(7.85) + .1, 7.85], [L(7.85) + .05, 7.8], [L(7.95), 7.95]], (x, y) => Math.min(bz(y) - .12, y < E ? -.02 : 9), BZ(-.42)));
  const lace = []; for (let i = 0; i < 7; i++) lace.push(patch((u, v) => { const y = 8.55 + (S - .55 - 8.55) * v, a = Math.PI * (i + 1) / 8 + (u - .5) * .09, r = hn(y) - .02 - .1 * (1 - smooth(8.4, 9.8, y)) * Math.sin(a); return [-r * Math.cos(a) * 1.01, y, bz(y) - .12 - depth(y) * Math.sin(a) ** .85 * 1.012]; }, 2, 16, p => [p[0], 0, p[2] + .1])); put('ivory', join(lace));
  const V = v => S + (421 - v) / 46.2, X = u => (u - 449) / 46.2; for (const [a, b] of [[421, 506], [525, 634]]) put('ivory', plate([[X(421), V(a)], [X(477), V(a)], [X(478), V(b)], [X(419), V(b)]], BZ(.012), BZ(-.01)));
  const pearl = []; for (const [u, v] of [[417.5,444],[482,445],[416,474.5],[483,474],[415.5,505.5],[483.5,506.5],[433.5,514],[465,514.5],[415,537],[484,537],[414,563],[485,563],[413,586.5],[485.5,590],[412.5,614.5],[486,615],[412,641.5],[435,643],[463,643],[486.5,642.5]]) pearl.push(rod(.075, .012, X(u), V(v), bz(V(v)) + .008, Math.PI / 2, 0, 0, 16)); put('dot', join(pearl));
  const FY = [462.3, 499.2, 531, 562, 586.5, 612, 635.4, 660.8].map(V), gut = [];
  for (const y of FY) for (const o of [-.024, .024]) { const t = y + o, a = L(t) - .02, b = hn(t) + .02, q = (u, v) => [[a, t - .014], [b, t - .014], [b, t + .014], [a, t + .014]]; gut.push(plate(q(), () => bz(t) + .035, () => bz(t) - .1)); gut.push(neckLoft({ y0: t - .014, y1: t + .014, S, bz, hn: y => hn(y) + .04, under: .12, pinch: () => 0, depth: y => depth(y) + .022 })); } put('fret', join(gut));
  put('nut', plate([[L(S), S - .02], [hn(S) + .02, S - .02], [hn(S) + .02, S + .13], [L(S), S + .13]], (x, y) => bz(S) + .07 - .5 * Math.max(0, y - S - .03), () => bz(S) - .16));

  // Head, drawn from the side then given its width: two walls, a floor and the sickle
  const zy = ([u, v, c]) => [bz(S) + (u - 503) / 44.5, S + (419 - v) / 44.5, c], across = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)), half = y => Math.max(.37, .75 - .082 * (y - S));
  const fresh = g => { const q = g.toNonIndexed(); q.computeVertexNormals(); const n = q.attributes.normal, o = g.index, N0 = g.attributes.normal; for (let i = 0; i < n.count; i++) { const k = o.getX(i); if (n.getX(i) * N0.getX(k) + n.getY(i) * N0.getY(k) + n.getZ(i) * N0.getZ(k) > .8) n.setXYZ(i, N0.getX(k), N0.getY(k), N0.getZ(k)); } q.setIndex([...Array(n.count).keys()]); return q; };
  const ex = (name, pts, x) => { const g = withEdge(plate(pts.map(p => p.slice(0, 2)), () => 1, () => 0), across), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, x(-p.getX(i), half(p.getY(i)))); if (x(1, 1) > x(0, 1)) for (let i = 0, a = g.index.array; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; put(name, fresh(g)); };
  const fore = [[503,418,1],[498,403],[493,370],[486.7,350],[480,323],[475,306.7],[468,290],[458,273],[446.7,256.7],[433,241.7],[421.7,226.7],[410,213],[405,208,1]], aft = [[384,213,1],[391.7,228],[403,246.7],[416.7,265],[430,283],[438,298],[445,313],[450,330],[455,350],[458,370],[461.7,386.7],[465,406],[471,432],[481,446],[492,457,1]];
  const shell = curve([...fore, ...aft, [500, 436, 1]].map(zy), true, 4); for (const s of [-1, 1]) { ex('pegwall', shell, (t, h) => s * (h - .13 * t)); }
  const floor = aft.slice(0, -2); ex('pegfloor', curve([...floor.map((p, i) => [p[0], p[1], i && i < floor.length - 1 ? 0 : 1]), ...floor.slice().reverse().map((p, i) => [p[0] + 7, p[1], i && i < floor.length - 1 ? 0 : 1])].map(zy), true, 3), (t, h) => (1 - 2 * t) * (h - .1));
  ex('pegfloor', [[465,406],[471,432],[481,446],[492,457],[500,436],[501,418],[490,412]].map(zy), (t, h) => (1 - 2 * t) * (h - .1));
  for (const s of [-1, 1]) ex('ivory', curve([...fore.map(p => [p[0] + .8, p[1], p[2]]), ...fore.slice().reverse().map(p => [p[0] - 1.6, p[1], p[2]])].map(zy), true, 3), (t, h) => s * (h + .012 - .1 * t)); // ivory along the front edges
  ex('curl', curve([[405,208,1],[406.7,200],[410,195.7],[415,196.7],[419,201.7],[420.3,209.3,1],[444.7,184,1],[433,178],[421.7,172.7],[410,170.7],[400,173],[390,180],[384,190],[382.3,201.7],[384,213,1]].map(zy), true, 5), (t, h) => (1 - 2 * t) * h);
  const A = zy([420.3, 209.3]), B = zy([444.7, 184]), nl = Math.hypot(B[0] - A[0], B[1] - A[1]), nn = [(B[1] - A[1]) / nl, -(B[0] - A[0]) / nl], face = (pts, o) => { const g = plate(pts, () => o, () => o - .01), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = p.getY(i), z = p.getZ(i); p.setXYZ(i, x, A[1] + (B[1] - A[1]) * t + nn[1] * z, A[0] + (B[0] - A[0]) * t + nn[0] * z); } g.computeVertexNormals(); return withEdge(g); };
  const gems = [face([[-.13, .33], [.13, .33], [.13, .67], [-.13, .67]], .02)]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) { const x = -.27 + i * .18, t = .13 + j * .247; gems.push(face([[x - .065, t], [x, t - .1], [x + .065, t], [x, t + .1]], .02)); } put('pearl', join(gems));
  const edge = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][1] > y) i++; const [a, b] = [list[i - 1], list[i]]; return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); }, back2 = aft.slice().reverse();
  const ends = [[398,-1,1.32,1.45],[379,1,1.36,.2],[355.7,-1,1.26,.1],[340.7,1,1.34,.15],[315,-1,1.21,.1],[297.7,1,1.12,.15],[274,-1,1.12,.9],[256,1,1.0,1.4],[235,-1,1.17,.6],[219,1,.93,.15],[199,-1,1.08,.1]].map(([v, s, X, g]) => {
    const y = S + (421 - v) / 46.2, sv = 419 - (y - S) * 44.5, z = zy([(edge(fore, sv) + edge(back2, sv)) / 2, sv])[0], h = half(y), R = Math.PI / 2, x0 = -s * (h + .13), x1 = s * (X - .27);
    put('peg', join([rod(.075, Math.abs(x1 - x0), (x0 + x1) / 2, y, z, 0, 0, R, 18), rod(.1, .05, s * (X - .3), y, z, 0, 0, R, 18), rod(.1, .04, s * (X - .37), y, z, 0, 0, R, 18)])); put('peg', withEdge(new THREE.SphereGeometry(1, 28, 18), M(s * X, y, z, g, 0, 0, [.34, .25, .075]))); put('peg', ball(s * (X + .37), y, z, [.045, .05, .05])); return [s * .05, y, z + .08]; });

  // Ivory tie bridge with dark curled ends
  put('ivory', plate([[-1.35, -.12], [1.44, -.12], [1.44, .11], [-1.35, .11]], flat(.2), flat(0))); for (const [s, o] of [[-1, 1.35], [1, 1.44]]) put('bridge', plate(curve([[0, .08, 1], [0, -.12, 1], [.2, -.13], [.36, -.06, 1], [.28, .1, 1], [.2, .1, 1], [.23, 0], [.12, 0]].map(([x, y, c]) => [s * (o + x), y, c]), true, 4), flat(.1), flat(0)));
  const XB = [-1.16, -1.01, -.69, -.53, -.24, -.07, .26, .42, .74, .88, 1.21], XN = [-1.0, -.89, -.63, -.51, -.29, -.19, .04, .14, .37, .45, .78], peg = [0, 2, 4, 6, 8, 10, 9, 7, 5, 3, 1], ties = [];
  for (const x of XB) ties.push(plate([[x - .03, -.13], [x + .03, -.13], [x + .03, .12], [x - .03, .12]], flat(.225), flat(.1))); put('tie', join(ties));
  const strings = XB.map((x, i) => ({ course: i >> 1, x: [x, x, XN[i]], pts: [[x, -.1, .22], [x, 0, .22], [XN[i], S, bz(S) + .085], ends[peg[i]]], r: [.022, .019, .016, .013, .011, .009][i >> 1] }));
  return K.done({ strings, frets: 8, bridgeZ: .22, half: [.88, .28], mid: -9.0, low: -1.5, high: 19.6, rise: 0, wide: 9, courses: 6, gut: true, open: [196, 246.94, 329.63, 440, 587.33, 783.99], chord: [0, 0, 3, 2, 0, 0], chop: [5, 5, 3, 3, 2, 5],
    dims: [['face', [-2.75, 0, .1], [-2.75, S, .1], [-1.6, 0, 0], 'Scale about 14 in'], ['face', [-2.5, 1.21, 0], [2.5, 1.21, 0], [0, -4.0, 0], 'Body 5 in'], ['side', [0, 1.2, 0], [0, 1.2, -2.67], [0, -4.0, 0], '2⅝ in']] });
}

// Orville Gibson 1898: carved walnut, nearly black, with pearl and tortoiseshell let into the top
function buildOG() {
  const S = 14.88, K = kit({ S, nut: .70, slope: .0117, low: .42, rise: .040, under: .16 }), { put, bz, hn, hz } = K, RIM = 1.7, C = [.02, 3.97], oval = inOval(...C), f = carve(field(OG_BODY, .05), .42, .13), top = (x, y) => sample(f, f.h, x, y);
  put('top', sheet(f, cut(f, (x, y) => -oval(x, y, 1.53, .87)), (x, y, k) => f.h[k], true)); put('back', sheet(f, f.d, (x, y, k) => -RIM - f.h[k] * .8 - .16 * smooth(.55, 1.25, f.d[k]), false)); put('sides', wall(OG_BODY, () => 0, () => -RIM));
  put('holeedge', wall(Array.from({ length: 72 }, (_, i) => [C[0] + 1.53 * Math.cos(i * Math.PI / 36), C[1] + .87 * Math.sin(i * Math.PI / 36)]), top, (x, y) => top(x, y) - .14));
  const on = h => (x, y) => top(x, y) + h, lay = (list, h = .016) => join(list.map(p => plate(p, on(h), on(0))));
  // Wood herringbone round the soundhole
  const box = boxAt(...C, 2.1, 1.45, .035); put('roseband', ringOn(oval, box, on(.01), 1.89, 1.21, 1.69, 1.01)); for (const [a, b] of [[1.9, 1.22], [1.7, 1.02]]) put('rosette', ringOn(oval, box, on(.014), a, b, a - .025, b - .025));
  const weave = [], A = 1.79, B = 1.11, L = [0]; for (let i = 1; i <= 720; i++) { const t = i * Math.PI / 360, q = t - Math.PI / 360; L.push(L[i - 1] + Math.hypot(A * (Math.cos(t) - Math.cos(q)), B * (Math.sin(t) - Math.sin(q)))); }
  for (let q = 0, i = 0; q < 72; q++) { while (L[i] < L[720] * q / 72) i++; const t = i * Math.PI / 360, g = Math.atan2(B * Math.cos(t), -A * Math.sin(t)), c = Math.cos(g), s = Math.sin(g), x = C[0] + A * Math.cos(t), y = C[1] + B * Math.sin(t); for (const m of [-1, 1]) weave.push([[-.05, 0], [.0, 0], [.055, .075], [.005, .075]].map(([u, v]) => [x + u * c - v * m * s, y + u * s + v * m * c])); }
  put('inlay', lay(weave, .02));

  // Tortoiseshell plate and pearl butterfly. Points are the right half, then mirrored.
  const px = ([u, v, c]) => [(u - 506) / 151.9, (2995 - 2560 - v / 1.25) / 121.5, c], flip = p => p.map(([u, v, c]) => [1012 - u, v, c]).reverse(), pair = (p, s = 4) => [p, flip(p)].map(q => curve(q.map(px), true, s));
  const guard = [[773,52,1],[800,55],[840,71],[880,101],[905,137],[915,180],[915,235],[926,290],[945,324,1],[880,342],[835,366],[806,390,1],[786,386],[765,389],[742,405,1],[700,409],[655,430,1],[600,420],[560,431],[528,426],[506,418,1]], hem = [...guard.map(p => p), ...flip(guard).slice(1)];
  const gp = curve(hem.map(px), false, 5), under = []; for (let i = 0; i <= 40; i++) { const t = (-153 + i * 126 / 40) * Math.PI / 180; under.push([C[0] + 1.9 * Math.cos(t), C[1] + 1.22 * Math.sin(t)]); }
  const gf = field([...gp, ...under], .035); put('tortoise', sheet(gf, gf.d, on(.009), true)); const line = [], n = gp.length; for (const [a, b] of [[0, n >> 1], [n >> 1, n - 1]]) line.push(ribbon(gp.slice(a, b + 1).filter((_, i, l) => i % 3 === 0 || i === l.length - 1), .014)); put('inlay', join(line.flatMap(p => { const o = [], h = p.length / 2; for (let i = 0; i < h - 1; i++) o.push(plate([p[i], p[i + 1], p[2 * h - 2 - i], p[2 * h - 1 - i]], on(.018), on(0))); return o; })));
  const pearl = [ [[534,214,1],[566,194],[640,166],[744,131,1],[728,164],[698,199],[670,211],[620,212],[576,221],[540,238,1]], [[748,132,1],[803,157,1],[778,188],[741,218],[726,228,1],[707,206,1],[734,168]], [[807,159,1],[838,176],[860,206],[862,228],[846,244],[812,262],[766,276,1],[752,256],[742,236],[757,212],[782,190]], [[678,214,1],[704,209,1],[724,232],[742,256],[761,275,1],[702,267],[676,254],[676,232]], [[536,244,1],[570,247],[650,254],[694,270,1],[640,261],[560,257],[536,252,1]], [[645,268,1],[700,273],[764,280,1],[742,290],[700,299],[667,300,1],[650,284]], [[704,303,1],[765,285],[825,295,1],[780,313],[728,338,1],[694,318]], [[606,314,1],[668,305,1],[692,323],[722,340,1],[680,345],[640,356,1],[616,332]], [[543,312,1],[600,317,1],[614,336],[632,357,1],[580,361],[541,374,1],[536,350]] ];
  put('pearl', lay(pearl.flatMap(p => pair(p)), .018));
  const shell = [ [[572,223,1],[620,215],[672,215,1],[672,238],[650,250,1],[572,243,1]], [[543,264,1],[590,262],[640,282],[661,300,1],[604,309],[545,304,1],[540,284]] ], spot = [[744,222,1],[780,196],[818,200],[822,234],[792,247],[752,238,1]];
  put('shell', lay(shell.flatMap(p => pair(p)), .018)); put('shell', lay(pair(spot), .026)); put('spot', lay(pair([[815,218],[833,200],[851,218],[833,236]], 6), .032));
  put('shell', lay([curve([[487,270,1],[525,270,1],[530,308],[509,362,1],[485,316]].map(px), true, 5), curve([[492,186],[508,178],[523,187],[508,200]].map(px), true, 5)], .024)); put('shell', lay([curve([[488,235],[508,202],[528,235],[508,268]].map(px), true, 6)], .022)); put('pearl', lay([curve([[497,237],[508,214],[519,237],[508,260]].map(px), true, 6)], .03));
  put('inlay', lay([[[522,178],[560,169],[628,172],[668,144]], [[766,276],[815,291],[850,293],[872,284],[874,266],[861,260],[852,271]]].flatMap(p => [p, flip(p)].map(q => ribbon(q.map(px), .022))), .02));

  K.neck(8.65, y => .66 + .1 * (S - y) / 6 + 1.35 * Math.pow(1 - smooth(8.65, 10.1, y), 1.6) + .1 * smooth(14.1, 15, y)); K.riser(5.14, 8.9);
  K.board([[-hn(S), S], [-hn(5.14), 5.14], [hn(5.14), 5.14], [hn(S), S]]); K.frets(18); K.dots([[5, [0]], [7, [0]], [10, [0]], [12, [-.55, .55]], [15, [0]]], .11); K.nut();
  K.head(OG_HEAD, .6); K.tuners(.84, 1.13, S + .75, S + 4.5, .6);
  const posts = K.posts([-1, 1].flatMap(s => [[1.09, 4.01, 1.83], [.97, 3.16, 1.74], [.90, 2.35, 1.68], [.80, 1.54, 1.58]].map(([x, u, b]) => [s * x, u, s * b, .6])), .6, [.28, .28, .14]);
  // Crescent and star
  const hp = ([u, v]) => [(u - 1483) / 121.5, S + (1187 - v) / 121.5], moon = [], ang = (x, y, cx, cy) => Math.atan2(y - cy, x - cx), swing = (cx, cy, r, a, b) => Array.from({ length: 41 }, (_, i) => { const t = a + (b - a) * i / 40; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
  const o = [1485, 561, 86], q = [1473, 546, 69], a0 = ang(1468, 477, 1485, 561), a1 = ang(1407, 525, 1485, 561) + 2 * Math.PI; moon.push(...swing(...o, a0, a1), ...swing(...q, ang(1407, 525, 1473, 546) + 2 * Math.PI, ang(1468, 477, 1473, 546)));
  const star = [[1464,613],[1484,579],[1524,574],[1494,548],[1504,512],[1467,531],[1430,506],[1440,549],[1406,576],[1446,580]], up = (x, y) => hz(y) + .014, dn = (x, y) => hz(y) - .01; put('pearl', join([plate(moon.map(hp), up, dn), plate(star.map(hp), up, dn)])); put('starhole', plate(disc(...hp([1465, 555]), .172, 28), (x, y) => hz(y) + .022, dn));

  put('bridge', bridgeOn(x => top(x, 0), 2.45, 1.15, 1.05, .82, .24));
  const tz = (x, y) => Math.max(0, top(x, Math.max(y, -4.7))) + .2 - .14 * smooth(-4.4, -5.2, y) + .08 * smooth(-3.1, -3.9, y), tail = curve(mirrored([[484,193],[508,201],[519,214,1],[545,220],[559,247,1],[600,258],[638,295,1],[660,275],[690,272],[718,290],[725,322],[712,348],[698,370,1],[705,385,1],[708,762,1]].map(([u, v, c]) => [(u - 484) / 264, (2995 - 3280 - v / 2.174) / 121.5, c])), true, 5), tf = field(tail, .04);
  put('tailpiece', sheet(tf, tf.d, tz, true), .05); put('tailedge', wall(tail, tz, (x, y) => tz(x, y) - .09)); put('tailstrap', plate([[-.85, -5.26], [.85, -5.26], [.85, -5.14], [-.85, -5.14]], () => .1, () => -.95)); put('endpin', rod(.16, .34, 0, -5.42, -1, 0, 0, 0, 24, .13));
  const strings = K.strings({ posts, n: [.33, .1], b: [.49, .17], t: [.37, .16], bridge: 1.05, tail: x => [x, -3.2, tz(x, -3.4) - .02] });
  return K.done({ strings, frets: 18, bridgeZ: 1.05, half: [.5, .24], mid: -7.7, low: -5.6, high: 21.2, rise: 0, wide: 13, finish: 1.3,
    dims: [['face', [-5.7, 0, .4], [-5.7, S, .4], [-1.3, 0, 0], 'Scale about 15 in'], ['face', [-5.49, .4, 0], [5.49, .4, 0], [0, -7.2, 0], 'Body 11 in'], ['side', [0, -5.3, .6], [0, -5.3, -2.35], [0, -1.7, 0], 'About 3 in']] });
}
