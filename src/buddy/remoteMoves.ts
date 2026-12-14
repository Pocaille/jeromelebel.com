import type { Move } from './clipLibrary';
import type { Dance } from './musicDirector';

export const BUDDY_REMOTE_EVENT = 'jerome-buddy:remote';

export type BuddyRemoteGroupId =
  | 'dances'
  | 'idles'
  | 'locomotion'
  | 'climb'
  | 'reactions';

export interface BuddyRemoteGroup {
  id: BuddyRemoteGroupId;
  label: { fr: string; en: string };
}

export interface BuddyRemoteMove {
  id: string;
  label: { fr: string; en: string };
  group: BuddyRemoteGroupId;
  kind: 'clip' | 'dance' | 'chair' | 'ladder';
  clip?: Move;
  dance?: Dance;
  once?: boolean;
}

export const BUDDY_REMOTE_GROUPS: readonly BuddyRemoteGroup[] = [
  { id: 'dances', label: { fr: 'Danses', en: 'Dances' } },
  { id: 'idles', label: { fr: 'Idles & poses', en: 'Idles & poses' } },
  { id: 'locomotion', label: { fr: 'Marche & furtif', en: 'Walk & sneak' } },
  { id: 'climb', label: { fr: 'Grimpe & acro', en: 'Climb & stunts' } },
  { id: 'reactions', label: { fr: 'Réactions', en: 'Reactions' } },
];

export const BUDDY_REMOTE_MOVES: readonly BuddyRemoteMove[] = [
  // Dances (mocap + procedural)
  { id: 'Bass_Beats', label: { fr: 'Bass Beats', en: 'Bass Beats' }, group: 'dances', kind: 'clip', clip: 'Bass_Beats' },
  { id: 'shuffle', label: { fr: 'Shuffle', en: 'Shuffle' }, group: 'dances', kind: 'clip', clip: 'shuffle' },
  { id: 'hiphop', label: { fr: 'Hip-Hop', en: 'Hip-Hop' }, group: 'dances', kind: 'clip', clip: 'hiphop' },
  { id: 'pop', label: { fr: 'Pop', en: 'Pop' }, group: 'dances', kind: 'clip', clip: 'pop' },
  { id: 'groove', label: { fr: 'Groove', en: 'Groove' }, group: 'dances', kind: 'clip', clip: 'groove' },
  { id: 'swing', label: { fr: 'Swing', en: 'Swing' }, group: 'dances', kind: 'clip', clip: 'swing' },
  { id: 'macarena', label: { fr: 'Macarena', en: 'Macarena' }, group: 'dances', kind: 'clip', clip: 'macarena' },
  { id: 'gangnam', label: { fr: 'Gangnam', en: 'Gangnam' }, group: 'dances', kind: 'clip', clip: 'gangnam' },
  { id: 'silly', label: { fr: 'Silly', en: 'Silly' }, group: 'dances', kind: 'clip', clip: 'silly' },
  { id: 'twerk', label: { fr: 'Twerk', en: 'Twerk' }, group: 'dances', kind: 'clip', clip: 'twerk' },
  { id: 'two-step', label: { fr: 'Two-Step', en: 'Two-Step' }, group: 'dances', kind: 'dance', dance: 'two-step' },
  { id: 'disco', label: { fr: 'Disco', en: 'Disco' }, group: 'dances', kind: 'dance', dance: 'disco' },
  { id: 'march', label: { fr: 'Marche DJ', en: 'March' }, group: 'dances', kind: 'dance', dance: 'march' },
  { id: 'mixer', label: { fr: 'Mixer', en: 'Mixer' }, group: 'dances', kind: 'dance', dance: 'mixer' },
  { id: 'build', label: { fr: 'Buildup', en: 'Buildup' }, group: 'dances', kind: 'dance', dance: 'build' },
  { id: 'chill-nod', label: { fr: 'Chill Nod', en: 'Chill Nod' }, group: 'dances', kind: 'dance', dance: 'chill-nod' },
  { id: 'sway', label: { fr: 'Sway', en: 'Sway' }, group: 'dances', kind: 'dance', dance: 'sway' },

  // Idles & poses
  { id: 'idle', label: { fr: 'Idle', en: 'Idle' }, group: 'idles', kind: 'clip', clip: 'idle' },
  { id: 'relax', label: { fr: 'Relax', en: 'Relax' }, group: 'idles', kind: 'clip', clip: 'relax' },
  { id: 'look', label: { fr: 'Regarder', en: 'Look' }, group: 'idles', kind: 'clip', clip: 'look' },
  { id: 'scan', label: { fr: 'Observer', en: 'Scan' }, group: 'idles', kind: 'clip', clip: 'scan' },
  { id: 'wave', label: { fr: 'Coucou', en: 'Wave' }, group: 'idles', kind: 'clip', clip: 'wave' },
  { id: 'chair', label: { fr: 'Chaise', en: 'Chair' }, group: 'idles', kind: 'chair' },

  // Walk & sneak
  { id: 'walk', label: { fr: 'Marche', en: 'Walk' }, group: 'locomotion', kind: 'clip', clip: 'walk' },
  { id: 'swagger', label: { fr: 'Swagger', en: 'Swagger' }, group: 'locomotion', kind: 'clip', clip: 'swagger' },
  { id: 'sneak', label: { fr: 'Furtif', en: 'Sneak' }, group: 'locomotion', kind: 'clip', clip: 'sneak' },
  { id: 'cover', label: { fr: 'Raser mur', en: 'Cover' }, group: 'locomotion', kind: 'clip', clip: 'cover' },
  { id: 'crouch', label: { fr: 'Accroupi', en: 'Crouch' }, group: 'locomotion', kind: 'clip', clip: 'crouch', once: true },
  { id: 'press', label: { fr: 'Appuyer', en: 'Press' }, group: 'locomotion', kind: 'clip', clip: 'press', once: true },

  // Climb & stunts
  { id: 'ladder', label: { fr: 'Échelle', en: 'Ladder' }, group: 'climb', kind: 'ladder', clip: 'ladder' },
  { id: 'descend', label: { fr: 'Descente', en: 'Descend' }, group: 'climb', kind: 'clip', clip: 'descend' },
  { id: 'hang', label: { fr: 'Suspendu', en: 'Hang' }, group: 'climb', kind: 'clip', clip: 'hang' },
  { id: 'shimmy', label: { fr: 'Shimmy', en: 'Shimmy' }, group: 'climb', kind: 'clip', clip: 'shimmy' },
  { id: 'fall', label: { fr: 'Chute', en: 'Fall' }, group: 'climb', kind: 'clip', clip: 'fall' },
  { id: 'roll', label: { fr: 'Roulade', en: 'Roll' }, group: 'climb', kind: 'clip', clip: 'roll', once: true },
  { id: 'slip', label: { fr: 'Glissade', en: 'Slip' }, group: 'climb', kind: 'clip', clip: 'slip', once: true },

  // Reactions
  { id: 'dodge', label: { fr: 'Esquive', en: 'Dodge' }, group: 'reactions', kind: 'clip', clip: 'dodge', once: true },
  { id: 'shoved', label: { fr: 'Poussé', en: 'Shoved' }, group: 'reactions', kind: 'clip', clip: 'shoved', once: true },
  { id: 'down', label: { fr: 'K.O.', en: 'Down' }, group: 'reactions', kind: 'clip', clip: 'down', once: true },
  { id: 'recover', label: { fr: 'Relever', en: 'Recover' }, group: 'reactions', kind: 'clip', clip: 'recover', once: true },
  { id: 'duck', label: { fr: 'Baisser', en: 'Duck' }, group: 'reactions', kind: 'clip', clip: 'duck', once: true },
];

export function dispatchBuddyRemoteMove(moveId: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ moveId: string | null }>(BUDDY_REMOTE_EVENT, {
      detail: { moveId },
    })
  );
}
