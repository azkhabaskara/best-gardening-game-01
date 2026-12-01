// Tiny synthesised sounds (WebAudio, no assets): a pop for planting, a splash for
// watering, a chime for harvest, a ding for coins, a squeak for pests. Silent until the
// first user gesture creates the audio context.

let audio = null;

function context() {
  if (audio === null) {
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      audio = Ctor ? new Ctor() : false;
    } catch {
      audio = false;
    }
  }
  return audio || null;
}

function tone(freq, dur, type, gain) {
  const ac = context();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise(dur, gain) {
  const ac = context();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start();
}

export const SOUND_PLANT = 0;
export const SOUND_WATER = 1;
export const SOUND_HARVEST = 2;
export const SOUND_COIN = 3;
export const SOUND_PEST = 4;
export const SOUND_DAY = 5;

export function playSound(kind) {
  if (kind === SOUND_PLANT) tone(520, 0.12, 'sine', 0.15);
  else if (kind === SOUND_WATER) noise(0.25, 0.12);
  else if (kind === SOUND_HARVEST) {
    tone(660, 0.12, 'triangle', 0.15);
    setTimeout(() => tone(880, 0.16, 'triangle', 0.15), 90);
  } else if (kind === SOUND_COIN) tone(1320, 0.1, 'square', 0.06);
  else if (kind === SOUND_PEST) tone(220, 0.15, 'sawtooth', 0.08);
  else if (kind === SOUND_DAY) tone(440, 0.2, 'sine', 0.1);
}

/** Unlock audio on the first gesture (browsers block sound before one). */
export function unlockAudio() {
  const ac = context();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
