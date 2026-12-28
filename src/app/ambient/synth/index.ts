import { jazz, lofi, night } from './beats';
import { calm, guitar, piano } from './calm';
import { SoundBuilder } from './kit';

export { Buffers } from './buffers';
export { startVoice } from './kit';
export type { Voice } from './kit';

/** Every sound, in menu order: with a beat and without one. */
export const SOUND_GROUPS = {
  beats: ['lofi', 'night', 'jazz'],
  calm: ['calm', 'piano', 'guitar'],
} as const;

export type SoundId = (typeof SOUND_GROUPS)[keyof typeof SOUND_GROUPS][number];

/**
 * Each sound and its output trim. Trims bring every sound to a similar loudness, measured by
 * rendering them offline (RMS −23 to −26 dBFS at full volume, the thinner ones lower because they carry further on a phone), so switching never jumps in level.
 */
export const SOUNDS: Record<SoundId, { build: SoundBuilder; trim: number }> = {
  lofi: { build: lofi, trim: 0.24 },
  night: { build: night, trim: 0.5 },
  jazz: { build: jazz, trim: 0.53 },
  calm: { build: calm, trim: 0.52 },
  piano: { build: piano, trim: 0.85 },
  guitar: { build: guitar, trim: 0.76 },
};
