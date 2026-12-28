/**
 * Generated audio material: noise loops, vinyl crackle, strings and reverb impulses. Each buffer is
 * made the first time a sound needs it and kept for the page view.
 */
export class Buffers {
  private readonly cache = new Map<string, AudioBuffer>();

  constructor(private readonly context: BaseAudioContext) {}

  get white(): AudioBuffer {
    return this.memo('white', () => this.loop(5, whiteNoise));
  }

  get pink(): AudioBuffer {
    return this.memo('pink', () => this.loop(5, pinkNoise));
  }

  get brown(): AudioBuffer {
    return this.memo('brown', () => this.loop(5, brownNoise));
  }

  /** Vinyl surface: sparse clicks of random size. */
  get vinyl(): AudioBuffer {
    return this.memo('vinyl', () =>
      this.loop(8.3, (data, rate) => {
        sprinkle(data, rate, 9, () => Math.random() ** 4 * 0.8, 0.00012);
        sprinkle(data, rate, 0.6, () => random(0.3, 0.7), 0.0004);
      }),
    );
  }

  /**
   * A felt piano string near `midi` and the speed that tunes it. One string in three is rendered,
   * the first time it is played.
   */
  piano(midi: number): { buffer: AudioBuffer; rate: number } {
    const base = Math.round(midi / 3) * 3;
    const buffer = this.memo(`piano${base}`, () =>
      this.string(5.5, (data, rate) => pianoString(data, rate, mtof(base))),
    );
    return { buffer, rate: 2 ** ((midi - base) / 12) };
  }

  /**
   * A plucked nylon string, in the same way. The string is a delay of whole samples, so its own pitch
   * is slightly off and the speed makes up for it.
   */
  guitar(midi: number): { buffer: AudioBuffer; rate: number } {
    const base = Math.round(midi / 3) * 3;
    const length = Math.round(this.context.sampleRate / mtof(base) - 0.5);
    const buffer = this.memo(`guitar${base}`, () =>
      this.string(4.5, (data, rate) => nylonString(data, rate, length)),
    );
    return { buffer, rate: (mtof(midi) * (length + 0.5)) / this.context.sampleRate };
  }

  /** A small room, for drums and piano. */
  get roomReverb(): AudioBuffer {
    return this.memo('roomReverb', () => impulse(this.context, 1.8, 3));
  }

  /** A large, soft hall for pads and chimes. */
  get hallReverb(): AudioBuffer {
    return this.memo('hallReverb', () => impulse(this.context, 5, 2.2));
  }

  private string(seconds: number, fill: (data: Float32Array, rate: number) => void): AudioBuffer {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, Math.round(rate * seconds), rate);
    fill(buffer.getChannelData(0), rate);
    return buffer;
  }

  private memo(key: string, make: () => AudioBuffer): AudioBuffer {
    let buffer = this.cache.get(key);
    if (!buffer) {
      buffer = make();
      this.cache.set(key, buffer);
    }
    return buffer;
  }

  /**
   * A stereo loop of `seconds`, each channel filled separately. It is generated a quarter second
   * longer and the tail crossfaded into the start, so the loop point has no click.
   */
  private loop(seconds: number, fill: (data: Float32Array, rate: number) => void): AudioBuffer {
    const rate = this.context.sampleRate;
    const length = Math.round(rate * seconds);
    const overlap = Math.round(rate * 0.25);
    const buffer = this.context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const raw = new Float32Array(length + overlap);
      fill(raw, rate);
      const data = buffer.getChannelData(channel);
      data.set(raw.subarray(0, length));
      for (let i = 0; i < overlap; i++) {
        const t = i / overlap;
        data[i] = raw[i] * t + raw[length + i] * (1 - t);
      }
    }
    return buffer;
  }
}

const random = (min: number, max: number) => min + Math.random() * (max - min);
const mtof = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/**
 * A piano string struck through felt: few overtones, slightly sharp as in real strings, and the high
 * ones fading first. Two strings a hair apart give each note its slow life.
 */
function pianoString(data: Float32Array, rate: number, frequency: number): void {
  const sustain = 2.4 * Math.sqrt(220 / frequency);
  let total = 0;
  for (let n = 1; n <= 9; n++) {
    const partial = n * frequency * Math.sqrt(1 + 0.0004 * n * n);
    if (partial > 6000) break;
    const amplitude = n ** -1.7;
    total += amplitude;
    const fade = Math.exp(-(1 + 0.5 * (n - 1)) / (sustain * rate));
    for (const detune of [1, 1.0006]) {
      // A decaying sine by recurrence: two products per sample instead of a sine.
      const angle = (2 * Math.PI * partial * detune) / rate;
      const turn = 2 * Math.cos(angle) * fade;
      const damp = fade * fade;
      let before = 0;
      let now = Math.sin(angle) * fade * amplitude * 0.5;
      for (let i = 1; i < data.length; i++) {
        data[i] += now;
        const after = turn * now - damp * before;
        before = now;
        now = after;
      }
    }
  }
  const attack = rate * 0.007;
  let felt = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = (data[i] / total) * Math.min(1, i / attack);
    // The thump of the hammer.
    felt = felt * 0.97 + (Math.random() * 2 - 1) * 0.03;
    data[i] += felt * 0.5 * Math.exp(-i / (rate * 0.025));
  }
  fadeTail(data, rate);
}

/** Karplus-Strong: a burst of soft noise that travels along the string and loses its edge. */
function nylonString(data: Float32Array, rate: number, length: number): void {
  const pluck = new Float32Array(length);
  let soft = 0;
  for (let i = 0; i < length; i++) {
    soft = soft * 0.62 + (Math.random() * 2 - 1) * 0.38;
    pluck[i] = soft;
  }
  const middle = pluck.reduce((sum, v) => sum + v, 0) / length;
  // Plucked at a fifth of the string, which hollows some overtones.
  const place = Math.floor(length / 5);
  for (let i = 0; i < length; i++) {
    data[i] = pluck[i] - middle - 0.6 * (pluck[(i + length - place) % length] - middle);
  }
  const loss = 0.5 ** (length / rate / 1.1);
  for (let i = length; i < data.length; i++) {
    const near = data[i - length];
    const far = i > length ? data[i - length - 1] : 0;
    data[i] = loss * 0.5 * (near + far);
  }
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const attack = rate * 0.002;
  for (let i = 0; i < data.length; i++) data[i] *= Math.min(1, i / attack) / peak;
  fadeTail(data, rate);
}

/** No click if a note reaches the end of its recording. */
function fadeTail(data: Float32Array, rate: number): void {
  const tail = Math.round(rate * 0.3);
  for (let i = 0; i < tail; i++) data[data.length - 1 - i] *= i / tail;
}

function whiteNoise(data: Float32Array): void {
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

/** Paul Kellet's pink noise filter. */
function pinkNoise(data: Float32Array): void {
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
}

function brownNoise(data: Float32Array): void {
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
}

/** Adds `perSecond` impulses of random amplitude, each a noise tick decaying over `decay` seconds. */
function sprinkle(
  data: Float32Array,
  rate: number,
  perSecond: number,
  amplitude: () => number,
  decay: number,
): void {
  const count = Math.round((data.length / rate) * perSecond);
  for (let n = 0; n < count; n++) {
    burst(data, Math.floor(Math.random() * data.length), rate, decay, amplitude());
  }
}

/**
 * A noise burst decaying exponentially over `decay` seconds. `smooth` (0–1) low-passes the noise,
 * which makes the burst duller and rounder (pops rather than clicks).
 */
function burst(
  data: Float32Array,
  at: number,
  rate: number,
  decay: number,
  amplitude: number,
  smooth = 0,
): void {
  const length = Math.min(data.length - at, Math.ceil(rate * decay * 6));
  let value = 0;
  for (let i = 0; i < length; i++) {
    value = value * smooth + (Math.random() * 2 - 1) * (1 - smooth);
    data[at + i] += value * amplitude * Math.exp(-i / (rate * decay));
  }
}

/** Reverb impulse: stereo noise with an exponential decay over `seconds`, darker as it fades. */
function impulse(context: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const rate = context.sampleRate;
  const length = Math.round(rate * seconds);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let value = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // The low-pass coefficient grows over time: early reflections bright, tail soft.
      const smooth = 0.2 + 0.75 * t;
      value = value * smooth + (Math.random() * 2 - 1) * (1 - smooth);
      data[i] = value * (1 - t) ** decay;
    }
  }
  return buffer;
}
