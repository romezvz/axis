import { SoundBuilder } from './kit';
import { calm, lofi } from './music';
import { brown, fire, forest, ocean, rain, white } from './nature';

export { Buffers } from './buffers';
export { startVoice } from './kit';
export type { Voice } from './kit';

/** Every sound, in menu order, grouped as music, nature and noise. */
export const SOUND_GROUPS = {
  music: ['lofi', 'calm'],
  nature: ['rain', 'ocean', 'forest', 'fire'],
  noise: ['white', 'brown'],
} as const;

export type SoundId = (typeof SOUND_GROUPS)[keyof typeof SOUND_GROUPS][number];

/**
 * Each sound and its output trim. Trims bring every sound to a similar loudness, measured by
 * rendering them offline (RMS −22 to −24 dBFS at full volume; music and forest a little lower) so switching never jumps in level.
 */
export const SOUNDS: Record<SoundId, { build: SoundBuilder; trim: number }> = {
  lofi: { build: lofi, trim: 0.24 },
  calm: { build: calm, trim: 0.52 },
  rain: { build: rain, trim: 1.2 },
  ocean: { build: ocean, trim: 0.92 },
  forest: { build: forest, trim: 2 },
  fire: { build: fire, trim: 0.9 },
  white: { build: white, trim: 0.78 },
  brown: { build: brown, trim: 0.63 },
};
