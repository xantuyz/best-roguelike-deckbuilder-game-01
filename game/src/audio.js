// Synthesised sound: no audio files, only WebAudio oscillators and noise.
// The context is created after the first click or keypress, per autoplay
// rules. A slow pentatonic pluck loop drifts under the fog.

let context = null;
let masterGain = null;
let muted = false;
let musicTimer = null;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  masterGain = context.createGain();
  masterGain.gain.value = muted ? 0 : 0.5;
  masterGain.connect(context.destination);
  startAmbientMusic();
  return context;
}

export function setMuted(value) {
  muted = Boolean(value);
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, seconds, type, volume, delay) {
  if (!context || muted) return;
  const start = context.currentTime + (delay || 0);
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + seconds);
  gain.gain.setValueAtTime(volume || 0.18, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, volume, filterFreq) {
  if (!context || muted) return;
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const gain = context.createGain();
  gain.gain.value = volume || 0.12;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

export function playCardSound() {
  noiseBurst(0.14, 0.1, 1400);
  tone(520, 760, 0.1, 'triangle', 0.06);
}

export function playHitSound() {
  tone(120, 55, 0.18, 'sine', 0.3);
  noiseBurst(0.1, 0.16, 500);
}

export function playBlockSound() {
  tone(880, 660, 0.09, 'square', 0.05);
  tone(1320, 990, 0.12, 'triangle', 0.05, 0.03);
}

export function playCoinSound() {
  tone(880, 880, 0.09, 'sine', 0.12);
  tone(1318, 1318, 0.16, 'sine', 0.12, 0.08);
}

export function playHealSound() {
  tone(523, 523, 0.14, 'sine', 0.1);
  tone(659, 659, 0.14, 'sine', 0.1, 0.1);
  tone(784, 784, 0.22, 'sine', 0.1, 0.2);
}

export function playEnemyDownSound() {
  tone(392, 98, 0.45, 'triangle', 0.16);
  noiseBurst(0.3, 0.08, 300);
}

export function playBossSting() {
  // A dissonant bell: two close low tones beating against each other.
  tone(110, 110, 0.7, 'sawtooth', 0.08);
  tone(116, 116, 0.7, 'sawtooth', 0.08, 0.02);
  tone(220, 208, 0.9, 'triangle', 0.12, 0.1);
  tone(55, 55, 1.1, 'sine', 0.2, 0.05);
}

export function playClickSound() {
  tone(660, 880, 0.06, 'triangle', 0.06);
}

const PENTATONIC = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];

function startAmbientMusic() {
  if (musicTimer) return;
  const pluck = () => {
    if (context && !muted) {
      const note = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
      tone(note, note, 1.6, 'sine', 0.045);
      tone(note * 2, note * 2, 0.9, 'triangle', 0.015);
    }
    musicTimer = window.setTimeout(pluck, 900 + Math.random() * 1600);
  };
  pluck();
}
