import { PlayerTheme } from '../game/types';

/**
 * 16 CPU profiles for Survival Royale. Names are just common Japanese
 * first names — no third-party art is referenced; each profile has an
 * original gradient theme and the first letter of its name as initial.
 */
export const CPU_PROFILES: { name: string; theme: PlayerTheme }[] = [
  { name: 'Ichika', theme: { primary: '#5aa9ff', secondary: '#3b7bd6', accent: '#8ecaff', initial: 'I' } },
  { name: 'Saki',   theme: { primary: '#ff9a7a', secondary: '#f26f5e', accent: '#ffc19b', initial: 'S' } },
  { name: 'Honami', theme: { primary: '#ff80a8', secondary: '#d14a7c', accent: '#ffb3cf', initial: 'H' } },
  { name: 'Shiho',  theme: { primary: '#9b7bff', secondary: '#6c4dd6', accent: '#c0a8ff', initial: 'S' } },
  { name: 'Minori', theme: { primary: '#7fd97f', secondary: '#4ea84e', accent: '#a7eea7', initial: 'M' } },
  { name: 'Haruka', theme: { primary: '#5edcc4', secondary: '#2fa389', accent: '#9bedd9', initial: 'H' } },
  { name: 'Airi',   theme: { primary: '#ffb366', secondary: '#d68222', accent: '#ffd49b', initial: 'A' } },
  { name: 'Shizuku',theme: { primary: '#bdd8ff', secondary: '#7fa6e0', accent: '#e4efff', initial: 'S' } },
  { name: 'Kohane', theme: { primary: '#ffb3c6', secondary: '#d67a8f', accent: '#ffd6e2', initial: 'K' } },
  { name: 'An',     theme: { primary: '#ff6b7a', secondary: '#c43a4a', accent: '#ff9ea9', initial: 'A' } },
  { name: 'Akito',  theme: { primary: '#f5c54a', secondary: '#b89216', accent: '#ffe085', initial: 'A' } },
  { name: 'Toya',   theme: { primary: '#6472e0', secondary: '#3a4bb5', accent: '#9aa3ef', initial: 'T' } },
  { name: 'Tsukasa',theme: { primary: '#ff8ab3', secondary: '#c75784', accent: '#ffb3cf', initial: 'T' } },
  { name: 'Emu',    theme: { primary: '#ffd16b', secondary: '#c79d2c', accent: '#ffe6a0', initial: 'E' } },
  { name: 'Nene',   theme: { primary: '#a8e6a8', secondary: '#70b270', accent: '#d2f3d2', initial: 'N' } },
  { name: 'Rui',    theme: { primary: '#9c7fff', secondary: '#6845d6', accent: '#c7b3ff', initial: 'R' } },
];

/** Number of decks for N players, rulebook p.3: ceil(N/4). */
export function decksForPlayers(n: number): number {
  return Math.max(1, Math.ceil(n / 4));
}
