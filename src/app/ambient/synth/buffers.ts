/**
 * Generated audio material: noise loops, crackle, rain drops and reverb impulses. Each buffer is
 * made the first time a sound needs it and kept for the page view. Textures use lengths that share
 * no common beat (9.7 s, 11.3 s…), so layered loops never line up into an audible repeat.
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

  /** Light rain: hundreds of tiny drops per second, mostly faint. */
  get rainDrops(): AudioBuffer {
    return this.memo('rainDrops', () =>
      this.loop(9.7, (data, rate) =>
        sprinkle(data, rate, 700, () => Math.random() ** 5 * 0.55, 0.0006),
      ),
    );
  }

  /** Nearby drops on leaves and puddles: short pitched "plinks". */
  get rainPlinks(): AudioBuffer {
    return this.memo('rainPlinks', () =>
      this.loop(7.3, (data, rate) => {
        const count = Math.round(7.3 * 5);
        for (let n = 0; n < count; n++) {
          const at = Math.floor(Math.random() * data.length);
          const frequency = random(1400, 4200);
          const amplitude = 0.08 + 0.35 * Math.random() ** 2;
          const length = Math.floor(rate * 0.05);
          for (let i = 0; i < length && at + i < data.length; i++) {
            const t = i / rate;
            // Slight upward glide, as a drop's resonance shortens.
            data[at + i] +=
              amplitude *
              Math.sin(2 * Math.PI * frequency * (1 + t * 4) * t) *
              Math.exp(-t / 0.007);
          }
        }
      }),
    );
  }

  /** Burning wood: crackles that come in bursts. */
  get fireCrackle(): AudioBuffer {
    return this.memo('fireCrackle', () =>
      this.loop(11.3, (data, rate) => {
        let intensity = 0.5;
        const step = Math.floor(rate * 0.01);
        for (let at = 0; at < data.length; at += step) {
          intensity = Math.min(1, Math.max(0.05, intensity + random(-0.08, 0.08)));
          if (Math.random() > intensity * 0.35) continue;
          const cluster = Math.random() < 0.35 ? 2 + Math.floor(Math.random() * 5) : 1;
          for (let c = 0; c < cluster; c++) {
            const start = at + Math.floor(Math.random() * rate * 0.03);
            burst(data, start, rate, random(0.0004, 0.003), Math.random() ** 2.5 * 0.9);
          }
        }
      }),
    );
  }

  /** Occasional louder pops from the fire. */
  get firePops(): AudioBuffer {
    return this.memo('firePops', () =>
      this.loop(13.7, (data, rate) => {
        const count = Math.round(13.7 * 0.9);
        for (let n = 0; n < count; n++) {
          const at = Math.floor(Math.random() * data.length);
          burst(data, at, rate, random(0.006, 0.02), random(0.4, 0.9), 0.85);
        }
      }),
    );
  }

  /** A small room, for drums and piano. */
  get roomReverb(): AudioBuffer {
    return this.memo('roomReverb', () => impulse(this.context, 1.8, 3));
  }

  /** A large, soft hall for pads and chimes. */
  get hallReverb(): AudioBuffer {
    return this.memo('hallReverb', () => impulse(this.context, 5, 2.2));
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
