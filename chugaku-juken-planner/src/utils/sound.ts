export function playSound(
  type: 'notify' | 'done' | 'break' | 'overload',
  enabled: boolean,
  volume: number
) {
  if (!enabled || volume <= 0) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.25), now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration);
    };

    if (type === 'done') {
      playTone(523.25, 0, 0.14); // C5
      playTone(659.25, 0.1, 0.14); // E5
      playTone(783.99, 0.2, 0.28); // G5
    } else if (type === 'notify') {
      playTone(587.33, 0, 0.15); // D5
      playTone(880.0, 0.16, 0.22); // A5
    } else if (type === 'break') {
      playTone(440, 0, 0.2, 'triangle');
      playTone(523.25, 0.22, 0.35, 'triangle');
    } else if (type === 'overload') {
      playTone(392, 0, 0.18, 'triangle');
      playTone(329.63, 0.2, 0.28, 'triangle');
    }
  } catch {
    // Audio playback blocked by browser policy
  }
}
