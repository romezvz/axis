import { Kit, pick, random } from './kit';

/*
 * Nature and noise textures, built from generated noise shaped with filters and slow modulation.
 * Event sounds (birds) are scheduled on the audio timeline, never repeating exactly.
 */

/** Rain: a steady wash, hundreds of fine drops and nearby drops on leaves. */
export function rain(kit: Kit): void {
  const high = kit.filter('highpass', 500);
  const wash = kit.filter('lowpass', 8000);
  kit.loop(kit.buffers.pink, high);
  high.connect(wash);
  const washLevel = kit.gain(0.32);
  kit.lfo(0.11, 0.06, washLevel.gain);
  wash.connect(washLevel).connect(kit.output);

  const low = kit.filter('lowpass', 350);
  kit.loop(kit.buffers.brown, low);
  low.connect(kit.gain(0.3)).connect(kit.output);

  const drops = kit.filter('bandpass', 3200, 0.35);
  kit.loop(kit.buffers.rainDrops, drops);
  drops.connect(kit.gain(1.1)).connect(kit.output);

  const plinks = kit.filter('lowpass', 6000);
  kit.loop(kit.buffers.rainPlinks, plinks);
  plinks.connect(kit.gain(0.35)).connect(kit.output);
}

/** Ocean: waves about every nine seconds, with foam that brightens as each one breaks. */
export function ocean(kit: Kit): void {
  const body = kit.filter('lowpass', 650);
  kit.loop(kit.buffers.brown, body);
  const swell = kit.gain(0.55);
  body.connect(swell).connect(kit.output);
  kit.lfo(0.11, 0.38, swell.gain);
  kit.lfo(0.11, 420, body.frequency);
  kit.lfo(0.047, 0.12, swell.gain);

  const foam = kit.filter('highpass', 1600);
  kit.loop(kit.buffers.pink, foam);
  const foamLevel = kit.gain(0.05);
  foam.connect(foamLevel).connect(kit.output);
  kit.lfo(0.11, 0.045, foamLevel.gain);
}

/** Forest: wind through the trees, rustling leaves and several kinds of distant birdsong. */
export function forest(kit: Kit): void {
  const wind = kit.filter('lowpass', 900);
  kit.loop(kit.buffers.pink, wind);
  const windLevel = kit.gain(0.24);
  kit.lfo(0.06, 0.1, windLevel.gain);
  wind.connect(windLevel).connect(kit.output);

  const leaves = kit.filter('bandpass', 3200, 0.6);
  kit.loop(kit.buffers.pink, leaves);
  const leavesLevel = kit.gain(0.05);
  kit.lfo(0.23, 0.035, leavesLevel.gain);
  leaves.connect(leavesLevel).connect(kit.output);

  const birds = kit.gain(1);
  birds.connect(kit.output);
  birds.connect(kit.reverb(kit.buffers.roomReverb, 0.6, kit.output));

  let next = kit.start + random(1, 3);
  kit.schedule((_, to) => {
    while (next < to) {
      const call = pick(BIRD_CALLS);
      const side = random(-0.9, 0.9);
      const distance = random(0.4, 1);
      call(kit.context, birds, next, side, distance);
      // Another bird of the same kind sometimes answers from elsewhere.
      if (Math.random() < 0.35) {
        call(kit.context, birds, next + random(0.8, 1.8), -side * 0.7, distance * 0.7);
      }
      next += random(2, 7);
    }
  });
}

/** Fireplace: low roar of the flames, crackling wood and the odd louder pop. */
export function fire(kit: Kit): void {
  const roar = kit.filter('lowpass', 170);
  kit.loop(kit.buffers.brown, roar);
  const roarLevel = kit.gain(0.65);
  kit.lfo(0.09, 0.2, roarLevel.gain);
  roar.connect(roarLevel).connect(kit.output);

  const flame = kit.filter('bandpass', 550, 0.6);
  kit.loop(kit.buffers.pink, flame);
  const flameLevel = kit.gain(0.1);
  kit.lfo(0.27, 0.05, flameLevel.gain);
  flame.connect(flameLevel).connect(kit.output);

  const crackle = kit.filter('highpass', 700);
  kit.loop(kit.buffers.fireCrackle, crackle);
  crackle.connect(kit.gain(0.55)).connect(kit.output);

  const pops = kit.filter('lowpass', 2200);
  kit.loop(kit.buffers.firePops, pops);
  pops.connect(kit.gain(0.6)).connect(kit.output);
}

export function white(kit: Kit): void {
  const level = kit.gain(0.2);
  kit.loop(kit.buffers.white, level);
  level.connect(kit.output);
}

export function brown(kit: Kit): void {
  const level = kit.gain(0.9);
  kit.loop(kit.buffers.brown, level);
  level.connect(kit.output);
}

type BirdCall = (
  c: BaseAudioContext,
  destination: AudioNode,
  at: number,
  pan: number,
  distance: number,
) => void;

/** Up-sweeping chirps. */
const chirps: BirdCall = (c, destination, at, pan, distance) => {
  const base = random(2600, 4000);
  const count = 2 + Math.floor(random(0, 3));
  for (let i = 0; i < count; i++) {
    tone(c, destination, at + i * 0.16, 0.1, base, base * 1.35, 0.035 * distance, pan);
  }
};

/** A fast trill on one pitch. */
const trill: BirdCall = (c, destination, at, pan, distance) => {
  const base = random(3200, 5000);
  const count = 8 + Math.floor(random(0, 8));
  for (let i = 0; i < count; i++) {
    const pitch = base * (1 + 0.03 * Math.sin(i));
    tone(c, destination, at + i * 0.045, 0.03, pitch, pitch * 0.92, 0.022 * distance, pan);
  }
};

/** Two long whistled notes, the second lower: "tee-oo". */
const whistle: BirdCall = (c, destination, at, pan, distance) => {
  const base = random(2200, 3200);
  tone(c, destination, at, 0.28, base, base * 1.04, 0.03 * distance, pan);
  tone(c, destination, at + 0.34, 0.34, base * 0.82, base * 0.78, 0.028 * distance, pan);
};

/** A short varied song of quick notes. */
const warble: BirdCall = (c, destination, at, pan, distance) => {
  const count = 5 + Math.floor(random(0, 4));
  let time = at;
  for (let i = 0; i < count; i++) {
    const pitch = random(2200, 4200);
    const length = random(0.05, 0.09);
    tone(c, destination, time, length, pitch, pitch * random(0.85, 1.2), 0.026 * distance, pan);
    time += length + random(0.01, 0.04);
  }
};

const BIRD_CALLS: readonly BirdCall[] = [chirps, chirps, trill, whistle, warble];

/** A sine note gliding from `from` to `to` Hz, with a soft attack and release. */
function tone(
  c: BaseAudioContext,
  destination: AudioNode,
  at: number,
  length: number,
  from: number,
  to: number,
  level: number,
  pan: number,
): void {
  const oscillator = c.createOscillator();
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, at + Math.min(0.02, length / 3));
  envelope.gain.setValueAtTime(level, at + length * 0.6);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  const panner = c.createStereoPanner();
  panner.pan.value = pan;
  oscillator.connect(envelope).connect(panner).connect(destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}
