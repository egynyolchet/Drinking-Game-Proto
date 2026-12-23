// Sound effects made with the Web Audio API (no audio files) and light vibration where the phone supports it.
// Browsers only allow audio after a tap, so unlock() runs on the first tap anywhere.

const Sound = (() => {
  let ctx = null, tapped = false;
  let muted = false;
  try { muted = localStorage.getItem('szilveszter-hang') === 'ki'; } catch (e) { /* private mode */ }

  function unlock() {
    tapped = true;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  // one note: frequency (Hz), start offset and length (s), wave shape, volume
  function tone(freq, at, len, type = 'sine', vol = 0.12) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len + 0.05);
  }

  // a short burst of filtered noise: the card's paper sound
  function swish(at = 0, len = 0.18) {
    const t = ctx.currentTime + at;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf;
    filter.type = 'bandpass'; filter.frequency.value = 2400; filter.Q.value = 0.8;
    gain.gain.value = 0.25;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  const effects = {
    flip() { swish(0, 0.16); },
    clink() { tone(2093, 0, 0.5, 'sine', 0.1); tone(3136, 0.02, 0.4, 'sine', 0.06); tone(2637, 0.09, 0.45, 'sine', 0.07); },
    buzz() { tone(110, 0, 0.28, 'square', 0.06); tone(98, 0.12, 0.3, 'square', 0.05); },
    tick() { tone(1200, 0, 0.05, 'square', 0.04); },
    chord() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.06, 1.6, 'triangle', 0.08)); },
    done() { tone(880, 0, 0.6, 'sine', 0.1); tone(1318.5, 0.18, 0.8, 'sine', 0.08); },
  };

  return {
    unlock,
    play(name) { if (!muted && ctx && ctx.state === 'running' && effects[name]) effects[name](); },
    get muted() { return muted; },
    get tapped() { return tapped; },
    setMuted(v) {
      muted = v;
      try { localStorage.setItem('szilveszter-hang', v ? 'ki' : 'be'); } catch (e) { /* private mode */ }
    },
  };
})();

// Vibration exists on Android; iPhone Safari has no navigator.vibrate, so this quietly does nothing there.
// Browsers refuse it before the first tap on the page, so wait for that.
function haptic(pattern) {
  if (Sound.muted || !Sound.tapped) return;
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* not allowed */ }
}
