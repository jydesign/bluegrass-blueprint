{
const $ = id => document.getElementById(id), stage = $('stage'), ink = $('ink').getContext('2d'), V3 = THREE.Vector3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WALL_Z = -2.9, PULL = 17, GAP = 17;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); } catch { $('wait').textContent = 'This page needs WebGL, which this browser has turned off.'; throw new Error('no WebGL'); }
renderer.autoClear = false; renderer.getContext().getExtension('EXT_color_buffer_float');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 2, 400);
const U = { lamp: { value: new V3() }, sun: { value: new V3() }, far: { value: 0 }, day: { value: 0 }, px: { value: 1 }, centre: { value: 0 }, wallZ: { value: WALL_Z }, time: { value: 0 } };

// --- Hatching. Lines are slices through the instrument, so they bend with the carving. The lamp sets their weight.
const VERT = `attribute float edge; varying vec3 vP, vN, vW; varying float vE;
void main(){ vP = position; vE = edge; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HATCH = `
float hatch(float u, float tone, float gap){
  float f = length(vec2(dFdx(u), dFdy(u))) + 1e-6, l = log2(gap * px * f), o = floor(l), r = fract(l), P = exp2(o);
  float n = floor(u / P + .5), d = abs(u - n * P) / f, odd = mod(n, 2.);
  float w = tone * 1.15 * px * mix(1., 1. - smoothstep(.25, .95, r), odd);
  return smoothstep(w + .55, w - .55, d) * smoothstep(0., .5, w);
}`;
const hatchMat = (bind, dark, dir, metal = 0) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, bind: { value: bind }, dark: { value: dark }, metal: { value: metal }, dir: { value: dir } }, vertexShader: VERT, fragmentShader: `
uniform vec3 lamp, dir; uniform float px, bind, dark, day, metal; varying vec3 vP, vN, vW; varying float vE;${HATCH}
void main(){
  vec3 ink = vec3(.90,.95,1.), low = mix(vec3(.012,.070,.205), vec3(.005,.034,.105), dark), high = mix(vec3(.075,.255,.56), vec3(.018,.085,.23), dark);
  if(!gl_FrontFacing){ gl_FragColor = vec4(mix(vec3(.004,.022,.065), vec3(.010,.050,.140), day), 1.);
  #include <colorspace_fragment>
  return; }
  vec3 n = normalize(vN), L = normalize(lamp - vW), V = normalize(cameraPosition - vW);
  float d = max(dot(n, L), 0.), s = pow(max(dot(n, normalize(L + V)), 0.), 38.), t = clamp(pow(d, 1.5) * (1. - .35 * dark) + .04, 0., 1.);
  if(metal > .5){ vec3 R = reflect(-V, n); float m = .5 + .5 * sin(R.x * 6. + R.y * 9. + 1.); t = clamp(mix(t, smoothstep(.12, .88, m), .42), 0., 1.); } // polished metal carries soft bands that slide as it turns
  float gloss = dark > 1.1 ? .9 : 1. - dark; // a black finish stays black on either paper, and shines
  if(day > .5 && dark < 1.1){ // light paper: dark ink gathers in the shade instead of the light
    float sh = 1. - t; ink = vec3(.012,.060,.180);
    vec3 c = mix(mix(vec3(.93,.965,1.), vec3(.40,.60,.85), smoothstep(.15, 1., sh)), vec3(.20,.36,.62), dark * .55);
    float a = hatch(dot(vP, dir), smoothstep(.04, .92, sh + dark * .15), 6.5), b = hatch(dot(vP, vec3(-dir.y, dir.x, dir.z) * 1.03), smoothstep(.72, 1.1, sh) * .8, 6.5);
    c = mix(c, ink, max(a * .8, b * .6)); c = mix(c, vec3(1.), smoothstep(.3, .9, s) * .7 * (1. - dark));
    if(bind > 0.){ float w = length(vec2(dFdx(vE), dFdy(vE))); c = mix(c, vec3(1.), 1. - smoothstep(bind - w, bind, vE)); c = mix(c, ink, 1. - smoothstep(px * .5, px * .5 + 1., abs(vE - bind) / w)); }
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    return;
  }
  vec3 c = mix(low, high, smoothstep(0., 1., t));
  float a = hatch(dot(vP, dir), smoothstep(.10, .95, t), 6.5);
  float b = hatch(dot(vP, vec3(-dir.y, dir.x, dir.z) * 1.03), smoothstep(.62, 1., t) * .8, 6.5);
  float e = hatch(dot(vP, dir), smoothstep(.25, .95, s) * .95 * gloss, 3.2);
  c = mix(c, ink, max(max(a * .78, b * .6), e * .95));
  if(bind > 0.){ float w = length(vec2(dFdx(vE), dFdy(vE))); c = mix(c, vec3(.72,.86,1.) * (.45 + .55 * t), 1. - smoothstep(bind - w, bind, vE)); c = mix(c, ink, 1. - smoothstep(px * .5, px * .5 + 1., abs(vE - bind) / w)); }
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}` });
const inkMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: VERT, fragmentShader: `uniform vec3 lamp; uniform float day; varying vec3 vN, vW; void main(){ float d = max(dot(normalize(vN), normalize(lamp - vW)), 0.); gl_FragColor = vec4(mix(mix(vec3(.30,.50,.80), vec3(.45,.62,.85), day), mix(vec3(.93,.97,1.), vec3(1.), day), smoothstep(.05,.8,d)), 1.);
  #include <colorspace_fragment>
}` });
const shadowMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `uniform vec3 sun; uniform float wallZ; void main(){ vec3 lamp = sun, w = (modelMatrix * vec4(position,1.)).xyz; float k = (lamp.z - wallZ - .02) / max(lamp.z - w.z, .5); gl_Position = projectionMatrix * viewMatrix * vec4(lamp.xy + (w.xy - lamp.xy) * k, wallZ + .02, 1.); }`,
  fragmentShader: `uniform float px, far, day; void main(){ float u = (gl_FragCoord.x - gl_FragCoord.y) / px; float l = smoothstep(1.1, .3, abs(mod(u, 7.) - 3.5)); gl_FragColor = vec4(mix(mix(vec3(.008,.050,.150), vec3(.005,.030,.100), l), vec3(.011,.066,.190), far * .6), 1.);
  if(day > .5) gl_FragColor.rgb = mix(mix(vec3(.60,.76,.93), vec3(.36,.55,.80), l), vec3(.70,.83,.95), far * .6);
  #include <colorspace_fragment>
}` });
const infoMat = id => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, id: { value: id } }, vertexShader: `varying vec3 n; varying float z; uniform float centre; void main(){ vec4 v = modelViewMatrix * vec4(position,1.); n = normalMatrix * normal; z = v.z - centre; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `uniform float id; varying vec3 n; varying float z; void main(){ vec3 m = normalize(n); if(!gl_FrontFacing) m = -m; gl_FragColor = vec4(m.xy, gl_FrontFacing ? id : id + .5, z); }` });

// --- Wall, with drafting grid and a pool of lamp light
const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 400), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT.replace('attribute float edge;', '').replace('vE = edge;', 'vE = 0.;'), fragmentShader: `uniform vec3 lamp; uniform float px, day; varying vec3 vW;
float line(float u, float P, float w){ float f = fwidth(u); float d = abs(u - floor(u / P + .5) * P) / f; return smoothstep(w * px + .5, w * px - .5, d) * smoothstep(.45, .12, f / P * 3. ); }
void main(){ float r = length(vW.xy - lamp.xy) / 46.; vec3 c = mix(vec3(.020,.105,.290), vec3(.007,.045,.145), smoothstep(0., 1.5, r));
  float g = max(max(line(vW.x, 1., .3), line(vW.y, 1., .3)) * .07, max(line(vW.x, 6., .5), line(vW.y, 6., .5)) * .14);
  gl_FragColor = vec4(mix(c, vec3(.45,.68,1.), g), 1.);
  if(day > .5) gl_FragColor.rgb = mix(mix(vec3(.93,.965,1.), vec3(.76,.87,.97), smoothstep(0., 1.5, r)), vec3(.20,.45,.80), g * 1.5);
  #include <colorspace_fragment>
}` }));
wallMesh.position.z = WALL_Z; scene.add(wallMesh);

// --- The finished instruments, each on its own peg
const MAPLE = new Set(['board', 'peghead', 'peg', 'shell']), FINISH = new Set(['top', 'back', 'sides', 'neck', 'headstock', 'headside', 'headback', 'riser', 'starhole', 'fingerboard']), DARK = new Set(['fingerboard', 'riser', 'headstock', 'headside', 'bridge', 'saddle', 'lid', 'pickup', 'pickguard', 'guardside', 'dial', 'foil', 'spot', 'sidestrip', 'roseband', 'pin', 'pinbridge', 'bridgeside', 'roseback', 'tortoise', 'starhole', 'ebony', 'pegwall', 'pegfloor', 'curl']), INK = new Set(['fret', 'dot', 'nut', 'inlay', 'bushing', 'post', 'wheel', 'shaft', 'rosette', 'rope', 'clamp', 'parchment', 'frame', 'lattice', 'tie', 'pearl', 'ivory']);
const dirs = { flange: [.3, 1, .4], handrest: [1, .25, .3], rib: [.6, .8, .5], top: [.62, .55, 1.15], back: [-.62, .55, 1.15], sides: [.15, .25, 1], neck: [.1, 1, .25], knob: [1, .6, .5], tailpiece: [.7, -.7, .4], fingerboard: [.8, .6, 0], headstock: [.7, .7, 0], pickguard: [.8, -.6, 0], foil: [1, 1, 0], cover: [.3, 1, .4], guard: [.75, -.65, 0], board: [.1, 1, .25], peghead: [.1, 1, 0], ribs: [.15, 1, .1], clasp: [1, .15, .2], hook: [.1, .7, .7], volute: [.2, 1, .8], volutein: [.2, .8, 1], pegwall: [.2, .9, .6], pegfloor: [.2, 1, .4], ebony: [.15, 1, .1], curl: [.3, .7, .9], peg: [.9, .5, .7], tortoise: [.9, -.6, 0], shell: [1.6, 1.1, 0], glass: [1, .8, .8], pinbridge: [1, .3, 0] };
const IDS = { top: 1, back: 2, sides: 3, neck: 4, riser: 5, fingerboard: 6, headstock: 7, headback: 8, headside: 9, tailpiece: 10, tailedge: 11, tailstrap: 12, bridge: 13, saddle: 14, knob: 15, endpin: 16, tunerplate: 17, lid: 18, cap: 19, rosette: 21, pickup: 22, cover: 24, foil: 26, pickguard: 28, guardside: 27, guardback: 29, dial: 30, dialcap: 32, guard: 34, board: 36, peghead: 38, pegside: 40, coverside: 42, dome: 44, neckplate: 46, ribs: 48, clasp: 51, sidestrip: 53, roseband: 55, parchment: 57, hook: 59, frame: 61, glass: 63, volute: 65, volutein: 67, crest: 69, holeedge: 71, pinbridge: 73, bridgeside: 75, pin: 77, clamp: 79, strap: 81, lattice: 83, pegwall: 85, pegfloor: 87, curl: 89, peg: 91, tortoise: 93, pearl: 95, shell: 97, starhole: 99, tie: 101, roseback: 103, ivory: 105, ebony: 107, flange: 109, handrest: 111, rib: 113, biscuit: 115, well: 117 };
const STR = 64, penMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: VERT, fragmentShader: `uniform float day; void main(){ gl_FragColor = vec4(mix(vec3(.93,.97,1.), vec3(.020,.085,.24), day), 1.);
  #include <colorspace_fragment>
}` });
const cutMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `void main(){ gl_FragColor = vec4(.020,.085,.24,1.);
  #include <colorspace_fragment>
}` }); // engraving stays dark on either paper
function hang(item, index) {
  const d = item.build(), rig = new THREE.Group(), body = new THREE.Group(), solids = []; rig.add(body); body.position.y = d.mid;
  for (const p of d.parts) {
  const m = new THREE.Mesh(p.g, p.name === 'rope' ? penMat : INK.has(p.name) ? inkMat : hatchMat(p.bind, p.dark !== undefined ? p.dark : d.finish && FINISH.has(p.name) ? d.finish : DARK.has(p.name) ? 1 : MAPLE.has(p.name) ? .6 : 0, new V3(...(dirs[p.name] || [.6, .6, .6])), p.metal));
  if (p.name === 'engrave' || p.name === 'well') m.material = cutMat;
  m.userData = { draw: m.material, info: infoMat(IDS[p.name] || 20), plain: p.name === 'fret' || p.name === 'dot' || p.name === 'rope' || p.name === 'spot' || p.name === 'engrave' }; body.add(m); solids.push(m);
}
const strings = d.strings.map(s => {
  const n = (STR + 3) * 2, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n), 1));
  const idx = []; for (let i = 0; i < n / 2 - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { hot: { value: 0 }, day: d.finish ? { value: 0 } : U.day }, vertexShader: 'void main(){gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);}', fragmentShader: `uniform float hot, day; void main(){ gl_FragColor = vec4(mix(mix(vec3(.93,.97,1.), vec3(.008,.042,.130), day), mix(vec3(1.,.27,.14), vec3(.75,.06,.02), day), hot), 1.);
  #include <colorspace_fragment>
}` })); m.frustumCulled = false; body.add(m); return { ...s, m, amp: 0, fret: 0, t: 0 };
});
scene.add(rig); return { ...item, ...d, strings, solids, rig, body, X: index * GAP };
}
const insts = WALL.map((w, i) => w.build && hang(w, i)).filter(Boolean); let cur = insts.find(i => i.id === 'f-5');
const shown = () => insts.filter(i => i === cur || k < 1);

// --- Edge lines from normals, depth and part changes
let info; const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const edgeMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, s: { value: new THREE.Vector2() }, gain: { value: 1 }, day: U.day }, vertexShader: 'varying vec2 u; void main(){u = uv; gl_Position = vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t; uniform vec2 s; uniform float gain, day; varying vec2 u;
void main(){ vec4 c = texture2D(t,u), a = texture2D(t,u+vec2(s.x,0.)), b = texture2D(t,u-vec2(s.x,0.)), d = texture2D(t,u+vec2(0.,s.y)), e = texture2D(t,u-vec2(0.,s.y));
  float n = max(length(a.xy-b.xy), length(d.xy-e.xy)), z = max(2.*c.w-a.w-b.w, 2.*c.w-d.w-e.w), i = c.z - min(min(a.z,b.z), min(d.z,e.z));
  float k = max(max(smoothstep(.45,.95,n), smoothstep(.16,.42,z)), smoothstep(.2,.45,i) * .92);
  k *= smoothstep(.0, .6, c.z); if(k < .01) discard; gl_FragColor = vec4(mix(vec3(.93,.97,1.), vec3(.07,.22,.46), day), k * gain); }` });
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edgeMat));

// --- State
let W = 1, H = 1, dpr = 1, open = false, k = 0, panX = 0, panGoal = 0, zoom = 1, zoomGoal = 1, off = [0, 0], offGoal = [0, 0], base = 20, dirty = true, showDims = true, last = 0, spinV = [0, 0];
const lampN = { x: -.64, y: .5 }, pose = new THREE.Quaternion(), goal = new THREE.Quaternion(), HOME = new THREE.Quaternion(), G = [0, 0, 2, 3];
let easing = false, folded = false; try { folded = localStorage.getItem('blueprint-info') === 'hidden'; } catch {}
const narrow = () => W <= 640, q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));
const roll = () => { const a = layout(); return a.w / a.h < 1 ? 0 : -.5; };
const VIEWS = { front: () => q(0, 0, roll()), side: () => q(0, -1.35, roll()), back: () => q(0, Math.PI, roll()), start: () => q(-.16, .42, roll()) };
const setView = (v, now) => { goal.copy(VIEWS[v]()); spinV = [0, 0]; if (now || calm.matches) pose.copy(goal); else easing = true; dirty = true; };

function layout() {
  // The free area of the screen, in pixels, that a drawing should fill
  if (narrow() && folded) return { x: W / 2, y: (H + 6) / 2, w: W, h: H - 140 }; // between the buttons at the top and the one at the bottom
  if (narrow()) return { x: W / 2, y: H * .06 + (H * .5) / 2, w: W, h: H * .5 };
  const w = W - ($('panel').offsetWidth || 330) - 24; const top = w < H ? 60 : 0; return { x: w / 2, y: (H + top) / 2, w, h: H - top }; // an upright drawing stays clear of the buttons
}
function placeCamera() {
  const T = Math.tan(camera.fov * Math.PI / 360), wallH = Math.max(50, 25 / camera.aspect), d0 = wallH / 2 / T;
  const a = layout(), r = Math.abs(roll()), wide = cur.wide || 12, long = cur.high - cur.low + 1.8, needH = long * Math.cos(r) + (wide - 1) * Math.sin(r), needW = long * Math.sin(r) + wide * Math.cos(r);
  base = Math.min(a.h * .93 / needH, a.w * .93 / needW); const pxIn = base * zoom, d1 = H / (2 * T * pxIn);
  const e = k * k * (3 - 2 * k);
  const rig = cur.rig; for (const i of insts) { i.rig.visible = i === cur || k < 1; if (i !== cur) { i.rig.position.set(i.X + Math.sign(i.X - cur.X) * e * 90, i.rise || 0, 0); i.rig.quaternion.copy(HOME); i.rig.updateMatrixWorld(true); } } // neighbours slide aside
  rig.position.set(cur.X, (cur.rise || 0) * (1 - e), PULL * e); rig.quaternion.copy(HOME).slerp(pose, e);
  const c1x = cur.X + off[0] - (a.x - W / 2) / pxIn, c1y = off[1] + (a.y - H / 2) / pxIn;
  const z0 = WALL_Z + d0, z1 = PULL + d1;
  camera.position.set(panX + (c1x - panX) * e, 4 * (1 - e) + c1y * e, z0 + (z1 - z0) * e);
  camera.lookAt(camera.position.x, camera.position.y, -100); camera.updateMatrixWorld();
  // The lamp keeps its place on the screen, a little in front of the instrument
  const lz = rig.position.z + 14 + 6 * (1 - e), dz = camera.position.z - lz;
  U.lamp.value.set(camera.position.x + lampN.x * dz * T * camera.aspect, camera.position.y + lampN.y * dz * T, lz);
  U.sun.value.copy(U.lamp.value).sub(rig.position).multiplyScalar(1 + 4 * e).add(rig.position); U.far.value = e;
  U.centre.value = -(camera.position.z - rig.position.z); rig.updateMatrixWorld(true);
  $('lamp').style.transform = `translate(${(lampN.x + 1) / 2 * W}px,${(1 - lampN.y) / 2 * H}px)`;
}
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  $('ink').width = W * dpr; $('ink').height = H * dpr; U.px.value = dpr; camera.aspect = W / H; camera.updateProjectionMatrix();
  info?.dispose(); info = new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  edgeMat.uniforms.t.value = info.texture; dirty = true;
}

// --- Strings: ribbons that face the viewer, never thinner than a pen line
const tmp = new V3(), eye = new V3(), side = new V3();
function drawStrings(now) { let moving = false; for (const i of shown()) moving = drawSet(i, now) || moving; return moving; }
function drawSet({ body, rig, strings, S }, now) {
  body.updateMatrixWorld(true); eye.copy(camera.position); body.worldToLocal(eye);
  const pxIn = H / (2 * Math.tan(camera.fov * Math.PI / 360) * (camera.position.z - rig.position.z)); let moving = false;
  for (const s of strings) {
    const age = (now - s.t) / 1000, A = s.amp * Math.exp(-age * 2.6), pos = s.m.geometry.attributes.position, a = s.pts, pts = [a[0]]; if (A > .003) moving = true;
    const stop = s.fret ? S - S * 2 ** (-s.fret / 12) : 0, w = Math.max(s.r, .55 / pxIn);
    for (let i = 0; i <= STR; i++) { const t = i / STR, y = t * S, free = S - stop, wob = y < free ? Math.sin(Math.PI * y / free) * A * Math.sin(age * 71 + s.course) : 0; pts.push([a[1][0] + (a[2][0] - a[1][0]) * t + wob, y, a[1][2] + (a[2][2] - a[1][2]) * t]); }
    pts.push(a[3]);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], n = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(i - 1, 0)];
      side.set(n[0] - b[0], n[1] - b[1], n[2] - b[2]).cross(tmp.set(eye.x - p[0], eye.y - p[1], eye.z - p[2])).normalize().multiplyScalar(w);
      pos.setXYZ(i * 2, p[0] - side.x, p[1] - side.y, p[2] - side.z); pos.setXYZ(i * 2 + 1, p[0] + side.x, p[1] + side.y, p[2] + side.z);
    }
    pos.needsUpdate = true; s.m.material.uniforms.hot.value = Math.min(1, A * 14);
  }
  return moving;
}

// --- Ink overlay: pegs, outlines still to draw, dimensions
const project = (x, y, z, m) => { tmp.set(x, y, z); if (m) tmp.applyMatrix4(m); tmp.project(camera); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H]; };
const path = p => { ink.beginPath(); p.forEach((c, i) => i ? ink.lineTo(...c) : ink.moveTo(...c)); };
function annotate() {
  const day = U.day.value, pen = day ? '#12386b' : '#eef5ff', paper = day ? '#f1f7fe' : '#0c3873';
  ink.setTransform(dpr, 0, 0, dpr, 0, 0); ink.clearRect(0, 0, W, H); ink.textAlign = 'center'; ink.textBaseline = 'alphabetic'; ink.lineJoin = 'round';
  const wa = Math.max(0, 1 - k * 2.2), da = Math.max(0, k * 3 - 2);
  if (wa > 0) {
    ink.globalAlpha = wa; ink.strokeStyle = ink.fillStyle = pen;
    const label = (x, a, b) => { const [u, v] = project(x, -15.6, WALL_Z); ink.font = '700 19px "National Park",sans-serif'; ink.fillText(a, u, v); ink.font = '400 16px "National Park",sans-serif'; ink.fillText(b, u, v + 21); };
    WALL.forEach((n, i) => {
      const X = i * GAP; if (n.build) return label(X, n.name, n.when);
      const len = n.neck[1] + n.head, low = -Math.min(...n.body.map(p => p[1])), s = Math.min(1, 26.5 / (len + low)), Y = 14.2 - len * s, at = (x, y) => project(X + x * s, Y + y * s, WALL_Z);
      ink.lineWidth = 1.5; ink.globalAlpha = wa * .75; ink.setLineDash([7, 5]);
      path(n.body.map(p => at(...p))); ink.closePath(); ink.stroke();
      const [j, nut, h] = n.neck; path([at(-h * 1.3, j - .1), at(-h, nut), at(-h * 2.4, nut + 1.4), at(-h * 2, len), at(h * 2, len), at(h * 2.4, nut + 1.4), at(h, nut), at(h * 1.3, j - .1)]); ink.stroke();
      ink.setLineDash([]); path([at(0, len + .8), at(0, -low - .8)]); ink.setLineDash([14, 4, 2, 4]); ink.lineWidth = .75; ink.stroke(); ink.setLineDash([]);
      ink.globalAlpha = wa; label(X, n.name, n.when + ', to be drawn');
    });
  }
  if (da > 0 && showDims) {
    const { body, rig } = cur, m = body.matrixWorld, face = new V3(0, 0, 1).transformDirection(m).dot(tmp.copy(camera.position).sub(rig.position).normalize());
    const sideOn = Math.abs(new V3(1, 0, 0).transformDirection(m).dot(tmp.copy(camera.position).sub(rig.position).normalize()));
    const dim = (a, b, off, text, alpha) => {
      if (alpha <= .02) return; ink.globalAlpha = da * alpha; ink.strokeStyle = pen; ink.lineWidth = 1;
      const A = a.map((v, i) => v + off[i]), B = b.map((v, i) => v + off[i]), p = project(...A, m), r = project(...B, m), l = Math.hypot(r[0] - p[0], r[1] - p[1]); if (l < 30) return;
      const ux = (r[0] - p[0]) / l, uy = (r[1] - p[1]) / l; path([p, r]); ink.stroke();
      for (const [s, e] of [[a, A], [b, B]]) { const d = e.map((v, i) => v + off[i] * .12); path([project(...s.map((v, i) => v + off[i] * .15), m), project(...d, m)]); ink.stroke(); }
      for (const c of [p, r]) { path([[c[0] - (ux + uy) * 5, c[1] - (uy - ux) * 5], [c[0] + (ux + uy) * 5, c[1] + (uy - ux) * 5]]); ink.lineWidth = 2; ink.stroke(); ink.lineWidth = 1; }
      ink.save(); ink.translate((p[0] + r[0]) / 2, (p[1] + r[1]) / 2); let g = Math.atan2(uy, ux); if (g > Math.PI / 2 - .01) g -= Math.PI; if (g <= -Math.PI / 2 - .01) g += Math.PI; ink.rotate(g);
      ink.font = '500 15px "National Park",sans-serif'; const w = ink.measureText(text).width; ink.fillStyle = paper; ink.fillRect(-w / 2 - 6, -10, w + 12, 20); ink.fillStyle = pen; ink.fillText(text, 0, 5); ink.restore();
    };
    const fa = smooth(.7, .85, Math.abs(face)), sa = smooth(.76, .9, sideOn);
    for (const [side, a, b, o, text] of cur.dims) dim(a, b, o, text, side === 'face' ? fa : sa);
  }
  ink.globalAlpha = 1;
}

// --- Draw
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const kg = open ? 1 : 0; if (k !== kg) { k = calm.matches ? kg : Math.max(0, Math.min(1, k + Math.sign(kg - k) * dt / .9)); dirty = true; if (Math.abs(k - kg) < .001) k = kg; }
  const f = 1 - Math.exp(-dt * 9);
  if (Math.abs(panGoal - panX) > .002) { panX += (panGoal - panX) * f; dirty = true; }
  if (Math.abs(zoomGoal - zoom) > .0005) { zoom += (zoomGoal - zoom) * f; dirty = true; }
  for (const i of [0, 1]) if (Math.abs(offGoal[i] - off[i]) > .002) { off[i] += (offGoal[i] - off[i]) * f; dirty = true; }
  if (easing) { pose.slerp(goal, 1 - Math.exp(-dt * 6)); dirty = true; if (pose.angleTo(goal) < .002) { pose.copy(goal); easing = false; } }
  else if (!drag && Math.hypot(...spinV) > .02) { spin(spinV[0] * dt, spinV[1] * dt); const d = Math.exp(-dt * 3.2); spinV = [spinV[0] * d, spinV[1] * d]; }
  if (!dirty) return; dirty = false;
  placeCamera(); if (drawStrings(now)) dirty = true;
  const now_ = shown(), solids = now_.flatMap(i => i.solids), strings = now_.flatMap(i => i.strings);
  for (const s of strings) s.m.visible = false; wallMesh.visible = false; for (const m of solids) { m.material = m.userData.info; m.visible = !m.userData.plain; }
  renderer.setRenderTarget(info); renderer.setClearColor(0, 0); scene.background = null; renderer.getContext().clearColor(0, 0, 0, -40); renderer.state.buffers.color.setClear(0, 0, 0, -40); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.setClearColor(0x0f4286, 1); renderer.clear();
  for (const m of solids) m.visible = false; wallMesh.visible = true; renderer.render(scene, camera); wallMesh.visible = false;
  for (const m of solids) { m.visible = true; m.material = shadowMat; } renderer.render(scene, camera); renderer.clearDepth();
  for (const m of solids) m.material = m.userData.draw; renderer.render(scene, camera);
  const th = (.5 + .3 * k) * dpr; edgeMat.uniforms.s.value.set(th / (W * dpr), th / (H * dpr)); renderer.render(quadScene, quadCam);
  for (const m of solids) m.visible = false; for (const s of strings) s.m.visible = true; renderer.render(scene, camera); for (const m of solids) m.visible = true;
  annotate();
}

// --- Playing
function ring(c, fret, vel, when = 0, mute = 0) {
  Sound.pluck(c, fret, when, vel, mute);
  setTimeout(() => { for (const s of cur.strings) if (s.course === c) { s.amp = .085 * vel * (mute ? .6 : 1); s.fret = fret; s.t = performance.now() - (mute ? 500 : 0); } dirty = true; }, when * 1000);
}
const frets = () => cur.chord || G, courses = () => cur.courses || 4;
const strum = () => frets().forEach((f, c) => ring(c, f, .95, c * .024));
const chop = () => (cur.chop || [7, 5, 2, 3]).forEach((f, c) => ring(c, f, 1.1, c * .007, .055));

// --- Pointer: strings pluck, the rest spins; on the wall, dragging pans
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4();
function onStrings(x, y, reach = 1.1) {
  const { body, S, bridgeZ, nutZ, half: [h0, h1], frets: count } = cur;
  if (!open) return null; ray.setFromCamera(ndc.set(x / W * 2 - 1, 1 - y / H * 2), camera); inv.copy(body.matrixWorld).invert(); const r = ray.ray.clone().applyMatrix4(inv);
  const s = (nutZ - bridgeZ) / S; if (r.direction.z > -.25) return null;
  const t = (bridgeZ + s * r.origin.y - r.origin.z) / (r.direction.z - s * r.direction.y), px = r.origin.x + r.direction.x * t, py = r.origin.y + r.direction.y * t;
  if (py < -3.6 || py > S) return null; const half = h0 + h1 * (1 - Math.max(0, py) / S); if (Math.abs(px) > half + reach) return null;
  return { u: (px / half + 1) * (courses() - 1) / 2, fret: py > S * 2 ** (-count / 12) ? Math.max(0, Math.ceil(12 * Math.log2(S / py))) : null, inside: Math.abs(px) < half + (py < 2.4 ? 1 : .3) };
}
const pickAt = (x, y) => insts.find(i => { const [u, v] = project(i.X, i.mid + i.low + (i.rise || 0), 0), [a, b] = project(i.X + 6, i.mid + i.high + (i.rise || 0), 0); return Math.abs(x - u) < a - u && y > b && y < v + 60; });
function spin(dx, dy) { const s = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), dx).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), dy)); pose.premultiply(s).normalize(); easing = false; dirty = true; }
let drag = null; const touches = new Map(); let pinch = 0, mid = null;
const shift = (x, y) => { offGoal = [x, y].map(v => Math.max(-14, Math.min(14, v))); dirty = true; };
function zoomAt(z, x, y) { const a = layout(); z = clampZoom(z); const g = (1 / zoomGoal - 1 / z) / base; zoomGoal = z; if (z <= 1) shift(0, 0); else shift(offGoal[0] + (x - a.x) * g, offGoal[1] - (y - a.y) * g); }
const clampPan = v => Math.max(0, Math.min((WALL.length - 1) * GAP, v)), clampZoom = v => Math.max(.7, Math.min(7, v));
stage.onpointerdown = e => {
  try { stage.setPointerCapture(e.pointerId); } catch {} touches.set(e.pointerId, [e.clientX, e.clientY]); Sound.start();
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; drag = null; return; }
  const s = onStrings(e.clientX, e.clientY);
  drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: 0, t: e.timeStamp, str: s && s.inside ? s : null }; spinV = [0, 0];
  if (drag.str) { const c = Math.round(s.u); if (c >= 0 && c < courses() && Math.abs(s.u - c) < .45) { ring(c, s.fret ?? frets()[c], .85); drag.skip = c; } }
  stage.className = drag.str ? 'string' : 'down';
};
stage.onpointermove = e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && open) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomAt(zoomGoal * d / (pinch || d), ...m); if (zoomGoal > 1) shift(offGoal[0] - (m[0] - mid[0]) / base / zoomGoal, offGoal[1] + (m[1] - mid[1]) / base / zoomGoal); pinch = d; mid = m; return; }
  if (!drag) { const s = onStrings(e.clientX, e.clientY); stage.className = open ? (s?.inside ? 'string' : '') : pickAt(e.clientX, e.clientY) ? 'pick' : ''; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, e.timeStamp - drag.t); drag.moved += Math.hypot(dx, dy);
  if (drag.str) {
    const s = onStrings(e.clientX, e.clientY, 3); if (s) { const a = drag.str.u, b = s.u, hit = []; for (let c = 0; c < courses(); c++) if ((a - c) * (b - c) < 0 && c !== drag.skip) hit.push(c); if (Math.abs(b - drag.skip) > .5) drag.skip = -1; if (b < a) hit.reverse(); hit.forEach((c, i) => ring(c, s.fret ?? frets()[c], Math.min(1, .6 + Math.abs(b - a) * .3), i * .012)); drag.str = s; }
  } else if (open && e.shiftKey) shift(offGoal[0] - dx / base / zoomGoal, offGoal[1] + dy / base / zoomGoal);
  else if (open) { spin(dx * .0085, dy * .0085); spinV = [dx * 8.5 / dt * .6, dy * 8.5 / dt * .6]; }
  else { const pxIn = H / (2 * Math.tan(camera.fov * Math.PI / 360) * (camera.position.z - WALL_Z)); panGoal = clampPan(panGoal - dx / pxIn); panX = panGoal; dirty = true; }
  drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
};
const lift = e => { touches.delete(e.pointerId); if (drag && e.type === 'pointerup' && !open && drag.moved < 8) { const p = pickAt(e.clientX, e.clientY); if (p) go(p); } if (drag && e.timeStamp - drag.t > 90) spinV = [0, 0]; if (calm.matches) spinV = [0, 0]; drag = null; pinch = 0; stage.className = ''; };
stage.onpointerup = lift; stage.onpointercancel = lift;
stage.addEventListener('wheel', e => { e.preventDefault(); if (open) zoomAt(zoomGoal * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), e.clientX, e.clientY); else panGoal = clampPan(panGoal + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .04); dirty = true; }, { passive: false });
stage.onkeydown = e => {
  const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (a) { e.preventDefault(); if (open) spin(a[0] * .12, a[1] * .12); else panGoal = clampPan(panGoal + a[0] * GAP); }
  else if (e.key === 'Enter' && !open) go(insts.reduce((a, b) => Math.abs(b.X - panX) < Math.abs(a.X - panX) ? b : a)); else if (!open) return;
  else if ('+=-'.includes(e.key)) { const a = layout(); zoomAt(zoomGoal * (e.key === '-' ? .85 : 1.18), a.x, a.y); }
  else if ('123456'.slice(0, courses()).includes(e.key)) { const c = e.key - 1; ring(c, frets()[c], .9); } else if (e.key === ' ') { e.preventDefault(); strum(); } else if (e.key === 'c') chop();
  dirty = true;
};
addEventListener('keydown', e => { if (e.key === 'Escape' && open) go(false); });

// --- Lamp
let lampMoved = false; const lampEl = $('lamp'), setLamp = (x, y) => { lampN.x = Math.max(-.95, Math.min(.95, x)); lampN.y = Math.max(-.92, Math.min(.92, y)); dirty = true; };
lampEl.onpointerdown = e => lampEl.setPointerCapture(e.pointerId);
lampEl.onpointermove = e => { if (lampEl.hasPointerCapture(e.pointerId)) lampMoved = true, setLamp(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); };
lampEl.onkeydown = e => { const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (a) { e.preventDefault(); setLamp(lampN.x + a[0] * .06, lampN.y + a[1] * .06); } };

// --- Opening and closing, kept in the address as #f-5, #a-4 and so on
function go(to, quiet) {
  const on = !!to; if (open === on && (!on || to === cur)) return; if (on) cur = to; open = on; Sound.single = !!cur.single; Sound.key = cur.key || 1; Sound.open = cur.open; Sound.gut = !!cur.gut; Sound.metal = !!cur.metal;
  for (const el of document.querySelectorAll('[data-for]')) el.hidden = el.dataset.for !== cur.id; $('panel').scrollTop = 0;
  $('panel').hidden = $('back').hidden = !on; document.body.classList.toggle('open', on); $('head').hidden = $('hint').hidden = on; zoom = zoomGoal = 1; off = [0, 0]; offGoal = [0, 0]; dirty = true;
  if (on) { pose.copy(VIEWS.start()); easing = false; if (!lampMoved) { const a = layout(); setLamp(narrow() ? -.72 : (a.x - a.w * .22) / W * 2 - 1, .5); } }
  if (!quiet) { try { history.replaceState(null, '', on ? '#' + cur.id : '#wall'); } catch {} stage.focus({ preventScroll: true }); }
}
const fromHash = () => insts.find(i => '#' + i.id === location.hash);
addEventListener('hashchange', () => go(fromHash(), true));
$('back').onclick = () => go(false);
$('views').onclick = e => { const v = e.target.dataset.v; if (v) { zoomGoal = 1; shift(0, 0); setView(v); } };
const setPaper = d => { U.day.value = d ? 1 : 0; document.body.classList.toggle('day', d); $('paper').setAttribute('aria-checked', !d); dirty = true; };
let day = true; try { day = localStorage.getItem('blueprint-paper') !== 'dark'; } catch {}
setPaper(day); $('paper').onclick = () => { day = !day; setPaper(day); try { localStorage.setItem('blueprint-paper', day ? 'light' : 'dark'); } catch {} };
// On phones the panel can fold away, and stays that way from one mandolin to the next
const setFold = f => {
  const was = roll(); folded = f; document.body.classList.toggle('folded', f); $('fold').textContent = f ? 'Show info' : 'Hide info'; $('fold').setAttribute('aria-expanded', !f);
  const turn = q(0, 0, roll() - was); pose.premultiply(turn); goal.premultiply(turn); dirty = true; // a tall space suits an upright drawing
};
$('fold').onclick = () => { setFold(!folded); try { localStorage.setItem('blueprint-info', folded ? 'hidden' : 'shown'); } catch {} };
$('dims').onclick = () => { showDims = !showDims; $('dims').setAttribute('aria-pressed', showDims); dirty = true; };
addEventListener('resize', resize); document.fonts?.ready.then(() => dirty = true); calm.addEventListener?.('change', () => dirty = true);
resize(); setFold(folded); panX = panGoal = W > 1000 ? Math.max(25 * W / H - .62 * GAP, fromHash()?.X ?? 0) : fromHash()?.X ?? cur.X; if (narrow()) $('hint').textContent = 'Tap to open. Swipe for more.';
go(fromHash(), true); if (open) k = 1; $('wait').hidden = true; requestAnimationFrame(frame);
}
{ const about = document.getElementById('about'); document.getElementById('aboutopen').onclick = () => about.showModal(); about.onclick = e => { if (e.target === about) about.close(); }; }
