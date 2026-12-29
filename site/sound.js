// Plucked strings by Karplus-Strong synthesis, two strings a course, through a small wooden-body filter.
const Sound = (() => {
  let ac, bus, amp, wood, tuned = 1; const cache = new Map(), live = [], OPEN = [196, 293.66, 440, 659.26];
  function start() {
    if (ac) { ac.resume?.().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ac = new AC(); bus = ac.createGain(); bus.gain.value = .75;
    const f = (type, hz, g = 0, q = 1) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.gain.value = g; b.Q.value = q; return b; };
    const chain = [f('highpass', 130), f('peaking', 285, 6, 2.2), f('peaking', 560, 4, 2), f('peaking', 1150, -2, 1.2), f('peaking', 2700, 4, 1), f('lowpass', 8500)];
    wood = chain.slice(0, 4).map(b => [b.frequency, b.frequency.value]); let n = bus; for (const b of chain) { n.connect(b); n = b; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    const len = ac.sampleRate * .7 | 0, room = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-6 * i / len); }
    const rv = ac.createConvolver(), wet = ac.createGain(); rv.buffer = room; wet.gain.value = .16;
    n.connect(comp); n.connect(rv); rv.connect(wet); wet.connect(comp); comp.connect(ac.destination);
    // Single strings skip the wooden body and the room, as through a small amplifier
    amp = f('lowpass', 4200, 0, .8); const mid = f('peaking', 900, 5, .8); amp.connect(mid); mid.connect(comp); return true;
  }
  function render(hz, single, gut, metal) {
    const sr = ac.sampleRate, N = sr * 3.4 | 0, buf = ac.createBuffer(1, N, sr), out = buf.getChannelData(0);
    for (const [cents, gain, lag] of single ? [[0, .9, 0]] : [[-3.2, .55, 0], [3.4, .45, .0035]]) {
      const f = hz * 2 ** (cents / 1200), soft = .22, P = sr / f - soft, L = Math.floor(P), fr = P - L, raw = new Float32Array(L), line = new Float32Array(L), pick = Math.max(2, Math.round(L * .14));
      let lp = 0; for (let i = 0; i < L; i++) { lp += (gut ? .34 : metal ? .9 : .72) * ((Math.random() * 2 - 1) - lp); raw[i] = lp; }
      for (let i = 0; i < L; i++) line[i] = raw[i] - .9 * raw[(i + L - pick) % L]; // picked near the bridge
      const loss = 10 ** (-3 / (f * (gut ? .55 : metal ? .72 : 1) * (3.8 - 1.3 * Math.min(1, hz / 1200)))), o = lag * sr | 0;
      for (let i = 0, p = 0, x1 = 0, y1 = 0; i < N - o; i++) {
        const x = line[p], y = (1 - fr) * x + fr * x1, v = (1 - soft) * y + soft * y1;
        x1 = x; y1 = y; line[p] = loss * v; out[i + o] += v * gain; p = (p + 1) % L;
      }
    }
    let m = 0; for (const v of out) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < N; i++) out[i] *= .8 / m * Math.min(1, (N - i) / 4000);
    return buf;
  }
  function pluck(course, fret, when = 0, vel = 1, mute = 0) {
    if (!start()) return; const single = api.single, tune = api.key, key = `${course}:${fret}:${single}:${tune}:${api.gut}:${api.metal}`, t = ac.currentTime + when;
    if (tune !== tuned) { tuned = tune; for (const [p, hz] of wood) p.value = hz * tune ** .7; } // a bigger body rings lower
    if (!cache.has(key)) cache.set(key, render((api.open || OPEN)[course] * tune * 2 ** (fret / 12), single, api.gut, api.metal));
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = cache.get(key); g.gain.value = vel * [.62, .56, .5, .42, .38][course];
    if (live[course]) live[course].gain.setTargetAtTime(0, t, .012);
    s.connect(g); g.connect(single ? amp : bus); s.start(t); if (mute) g.gain.setTargetAtTime(0, t + mute, .022); live[course] = g;
  }
  const api = { single: false, key: 1, open: null, gut: false, metal: false, start, pluck, _render(hz, sr) { ac = { sampleRate: sr, createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d }; } }; const b = render(hz).getChannelData(0); ac = null; return b; } };
  return api;
})();
