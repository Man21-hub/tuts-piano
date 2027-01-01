// Bunyi piano ringkas: beberapa harmonik sinus dengan susutan berbeza.
let ctx, master;
const live = new Map();

export function unlockSound() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor();
    const vol = ctx.createGain();
    vol.gain.value = 0.6;
    vol.connect(master); master.connect(ctx.destination);
    master = vol;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function noteOn(m, vel = 90, dur = null) {
  if (!ctx) return;
  noteOff(m);
  const t = ctx.currentTime, f = 440 * 2 ** ((m - 69) / 12);
  const out = ctx.createGain();
  // Speaker laptop tak mampu bunyikan nada asas yang rendah, jadi kuatkan harmonik bagi not bass.
  const low = Math.max(0, Math.min(1, (62 - m) / 24));
  out.gain.value = 0.32 * (vel / 127) ** 1.3 * (1 + 0.5 * low);
  out.connect(master);
  const long = Math.min(6, 2.8 * 2 ** ((60 - m) / 24));
  const oscs = [[1, 1, 1], [2, .45 + .5 * low, .6 + .2 * low], [3, .2 + .45 * low, .4 + .25 * low], [4, .1 + .25 * low, .28 + .2 * low], [6, .04 + .1 * low, .15 + .1 * low]].filter(([k]) => f * k < 12000).map(([k, amp, life]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f * k * Math.sqrt(1 + 0.0003 * k * k);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t + long * life);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + long * life + 0.05);
    return o;
  });
  const voice = { out, oscs };
  live.set(m, voice);
  if (dur != null) release(voice, t + dur);
}

// Ketukan metronom; `delay` dalam saat dari sekarang.
export function click(delay = 0, strong = false) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1500 : 1000;
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + 0.06);
}

function release({ out, oscs }, at) {
  out.gain.setTargetAtTime(0, at, 0.07);
  for (const o of oscs) { try { o.stop(at + 0.5); } catch { /* sudah tamat */ } }
}

export function noteOff(m) {
  const v = live.get(m);
  if (v) { live.delete(m); release(v, ctx.currentTime); }
}
export const allOff = () => [...live.keys()].forEach(noteOff);
