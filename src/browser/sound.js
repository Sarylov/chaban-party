let sound = false,
  ctx;
export function setSound(enabled) {
  sound = enabled;
}
export function tone(hz) {
  if (!sound) return;
  try {
    ctx ??= new AudioContext();
    ctx.resume();
    let t = ctx.currentTime;
    for (let f of [hz, hz * 1.5]) {
      let g = ctx.createGain(),
        o = ctx.createOscillator();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.6);
      t += 0.06;
    }
  } catch {}
}
