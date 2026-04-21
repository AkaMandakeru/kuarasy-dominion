export interface AvatarOption {
  id: string;
  label: string;
  emoji: string;
  accent: string;  // CSS color
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'pilot-orion',    label: 'Orion Pilot',  emoji: '🧑‍🚀', accent: 'var(--color-plasma)' },
  { id: 'cmdr-nebula',    label: 'Nebula Commander', emoji: '👩‍🚀', accent: 'var(--color-nebula)' },
  { id: 'scavenger-kai',  label: 'Scavenger Kai', emoji: '🛸', accent: 'var(--color-solar)' },
];

export function getAvatar(id?: string): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
