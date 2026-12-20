function gestureSound(audio, event) {
  const now = audio.currentTime;
  function burst(delay, duration, freq, volume, quality) {
    const len = Math.ceil(duration * audio.sampleRate);
    const buffer = audio.createBuffer(1, len, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < len; i++)
      samples[i] =
        (Math.random() * 2 - 1) *
        Math.min(1, i / 45) *
        Math.exp((-5 * i) / len);
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      gain = audio.createGain();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = quality;
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(now + delay);
  }
  if (event === "clap" || event === "doubleClap") {
    for (const offset of event === "clap" ? [0] : [0, 0.052]) {
      burst(offset, 0.14, 1450, 0.91, 0.8);
      burst(offset + 0.009, 0.09, 3400, 0.52, 1.4);
      burst(offset + 0.024, 0.21, 870, 0.34, 1.1);
    }
  } else if (event === "steps") {
    // Soft heel strike with a short, low-pitched decay and a muted sand rustle.
    for (let n = 0; n < 5; n++) {
      const at = now + n * 0.123;
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n % 2 ? 128 : 143, at);
      osc.frequency.exponentialRampToValueAtTime(54, at + 0.095);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(n % 2 ? 0.055 : 0.075, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.125);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.13);
      burst(n * 0.123, 0.12, 185, 0.048, 0.58);
    }
  } else if (event === "block") {
    burst(0, 0.16, 820, 0.66, 0.9);
    burst(0.025, 0.12, 270, 0.5, 0.65);
  } else if (event === "sigh" || event === "toss") {
    const up = event === "toss",
      duration = up ? 0.18 : 0.34;
    const src = audio.createOscillator(),
      gain = audio.createGain();
    src.type = "sine";
    src.frequency.setValueAtTime(up ? 260 : 330, now);
    src.frequency.exponentialRampToValueAtTime(up ? 510 : 165, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(up ? 0.035 : 0.044, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(gain).connect(audio.destination);
    src.start(now);
    src.stop(now + duration);
    burst(0, duration, up ? 1900 : 540, 0.16, 1.2);
  } else return false;
  return true;
}
export function playEffect(audio, event) {
  if (!audio || gestureSound(audio, event)) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  if (event === "spike") o.type = "triangle";
  o.frequency.value = event === "spike" ? 420 : event === "point" ? 660 : 200;
  o.frequency.exponentialRampToValueAtTime(
    event === "point" ? 880 : 60,
    t + 0.1,
  );
  g.gain.value = event === "spike" ? 0.38 : 0.14;
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + 0.17);
}
