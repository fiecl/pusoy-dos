import { v4 as uuid } from 'uuid';
import { PlayerTheme } from '../game/types';
import {
  AscendMatch, AscendMatchConfig, AscendRoundResult, computePenalty,
  PublicAscendMatch,
} from './types';
import { createAscendGame, publicAscendState } from './engine';
import { CPU_PROFILES, decksForPlayers } from './profiles';

export interface CreateAscendMatchOpts {
  config: AscendMatchConfig;
  humanName: string;
  humanTheme: PlayerTheme;
  humanAvatar?: string;
  // Custom CPU overrides (slot 1..3 only, keyed by index into CPU_PROFILES).
  cpuNameOverrides?: Record<number, string>;
  cpuAvatarOverrides?: Record<number, string | undefined>;
}

const HUMAN_THEME_DEFAULT: PlayerTheme = {
  primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: 'Y',
};

export function createAscendMatch(opts: CreateAscendMatchOpts): AscendMatch {
  const N = opts.config.playerCount;

  // Build stable rosters.
  const playerNames: string[] = new Array(N);
  const playerThemes: PlayerTheme[] = new Array(N);
  const playerAvatars: (string | undefined)[] = new Array(N);

  // Human at globalId 0.
  playerNames[0] = opts.humanName;
  playerThemes[0] = opts.humanTheme ?? HUMAN_THEME_DEFAULT;
  playerAvatars[0] = opts.humanAvatar;

  // CPUs at globalIds 1..N-1.
  for (let i = 1; i < N; i++) {
    const profile = CPU_PROFILES[(i - 1) % CPU_PROFILES.length];
    const nameOverride = opts.cpuNameOverrides?.[i - 1];
    const avatarOverride = opts.cpuAvatarOverrides?.[i - 1];
    playerNames[i] = nameOverride ?? profile.name;
    playerThemes[i] = profile.theme;
    playerAvatars[i] = avatarOverride;
  }

  // First round seats: every globalId maps 1:1 to seat.
  const seatToGlobal = Array.from({ length: N }, (_, i) => i);
  const deckCount = decksForPlayers(N);

  // Random visual placement: shuffle CPU globalIds [1..N-1] into a display
  // order. The human stays at display index 0 (bottom of the layout).
  const cpuIds = Array.from({ length: N - 1 }, (_, i) => i + 1);
  for (let k = cpuIds.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [cpuIds[k], cpuIds[j]] = [cpuIds[j], cpuIds[k]];
  }
  const displayOrder: number[] = [0, ...cpuIds];

  const game = createAscendGame({
    mode: opts.config.mode,
    difficulty: opts.config.difficulty,
    round: 1,
    names: seatToGlobal.map(g => playerNames[g]),
    themes: seatToGlobal.map(g => playerThemes[g]),
    avatars: seatToGlobal.map(g => playerAvatars[g]),
    deckCount,
  });

  return {
    id: uuid(),
    config: opts.config,
    currentRound: 1,
    playerNames,
    playerThemes,
    playerAvatars,
    seatToGlobal,
    eliminatedIds: [],
    scores: new Array(N).fill(0),
    roundResults: [],
    game,
    matchOver: false,
    overallWinnerId: null,
    placements: new Array(N).fill(0),
    displayOrder,
  };
}

/**
 * Called by the server right after the engine marks a round over.
 * - Classic: record penalties, advance roundCount, check match-over.
 * - Survival: record eliminated player, assign placement, possibly end match.
 */
export function finishAscendRound(match: AscendMatch): void {
  if (!match.game.roundOver) return;
  if (match.roundResults.find(r => r.round === match.currentRound)) return;

  if (match.config.mode === 'classic') {
    // Map seats -> globals for recording.
    const cardsRemaining = match.game.players.map(p => p.hand.length);
    const penalty = cardsRemaining.map(computePenalty);
    const perGlobal = new Array(match.playerNames.length).fill(0);
    cardsRemaining.forEach((_, seat) => {
      const g = match.seatToGlobal[seat];
      perGlobal[g] = penalty[seat];
      match.scores[g] += penalty[seat];
    });
    match.roundResults.push({
      round: match.currentRound,
      finishers: match.game.finishers.map(seat => match.seatToGlobal[seat]),
      cardsRemaining: match.game.players.map(p => p.hand.length),
      penaltyThisRound: penalty,
    });
    if (match.currentRound >= match.config.rounds) {
      match.matchOver = true;
      let best = 0;
      for (let i = 1; i < match.scores.length; i++) {
        if (match.scores[i] < match.scores[best]) best = i;
      }
      match.overallWinnerId = best;
    }
    return;
  }

  // ---- SURVIVAL ----
  // Last entry in finishers is the player with cards still (eliminated).
  const lastSeat = match.game.finishers[match.game.finishers.length - 1];
  const eliminatedGlobal = match.seatToGlobal[lastSeat];
  match.eliminatedIds.push(eliminatedGlobal);

  const remainingCount = match.playerNames.length - match.eliminatedIds.length;
  // Placement: (#of eliminations) determines last-place rank.
  //   eliminated first -> placement = playerCount
  //   eliminated last  -> placement = 2
  //   final survivor   -> placement = 1
  const placementForEliminated = match.playerNames.length - match.eliminatedIds.length + 1;
  match.placements[eliminatedGlobal] = placementForEliminated;

  match.roundResults.push({
    round: match.currentRound,
    survivingGlobalIds: match.seatToGlobal.filter(g => g !== eliminatedGlobal),
    eliminatedGlobalId: eliminatedGlobal,
    placement: placementForEliminated,
  });

  // Match over if only 1 player remains.
  if (remainingCount <= 1) {
    const championGlobal = findRemainingGlobal(match);
    if (championGlobal !== null) {
      match.placements[championGlobal] = 1;
      match.overallWinnerId = championGlobal;
    }
    match.matchOver = true;
    return;
  }

  // Human elimination no longer ends the match — the player becomes a
  // spectator and the tournament plays out automatically to find the champion.
}

function findRemainingGlobal(match: AscendMatch): number | null {
  for (let i = 0; i < match.playerNames.length; i++) {
    if (!match.eliminatedIds.includes(i)) return i;
  }
  return null;
}

export function startNextAscendRound(match: AscendMatch): void {
  if (!match.game.roundOver || match.matchOver) return;

  match.currentRound += 1;

  if (match.config.mode === 'classic') {
    const N = match.playerNames.length;
    const seatToGlobal = Array.from({ length: N }, (_, i) => i);
    match.seatToGlobal = seatToGlobal;
    match.game = createAscendGame({
      mode: 'classic',
      difficulty: match.config.difficulty,
      round: match.currentRound,
      names: seatToGlobal.map(g => match.playerNames[g]),
      themes: seatToGlobal.map(g => match.playerThemes[g]),
      avatars: seatToGlobal.map(g => match.playerAvatars[g]),
      deckCount: decksForPlayers(N),
    });
    return;
  }

  // Survival: build a new game with only the survivors.
  const survivors: number[] = [];
  for (let g = 0; g < match.playerNames.length; g++) {
    if (!match.eliminatedIds.includes(g)) survivors.push(g);
  }
  match.seatToGlobal = survivors;

  const deckCount = decksForPlayers(survivors.length);
  match.game = createAscendGame({
    mode: 'survival',
    difficulty: match.config.difficulty,
    round: match.currentRound,
    names: survivors.map(g => match.playerNames[g]),
    themes: survivors.map(g => match.playerThemes[g]),
    avatars: survivors.map(g => match.playerAvatars[g]),
    deckCount,
  });
}

export function publicAscendMatch(match: AscendMatch): PublicAscendMatch {
  const humanEliminated = match.eliminatedIds.includes(0);
  const humanSeat = match.seatToGlobal.indexOf(0);
  const humanInRound = humanSeat >= 0;
  const humanQualified = humanInRound && (match.game.players[humanSeat]?.hand.length ?? 0) === 0;
  const spectatorMode = humanEliminated || humanQualified;

  const game = publicAscendState(match.game, spectatorMode);

  // When the human has been eliminated AND is no longer in the current round
  // (i.e. we've advanced to a round the human isn't seated in), the game state
  // has no "you". Synthesize one from the stable match roster and surface every
  // current round player as an opponent with their hand exposed.
  if (humanEliminated && !humanInRound) {
    game.you = {
      id: -1,
      name: match.playerNames[0],
      isHuman: true,
      handSize: 0,
      hand: [],
      passed: false,
      theme: match.playerThemes[0],
      avatarUrl: match.playerAvatars[0],
      hasReversal: false,
    };
    game.opponents = match.game.players.map(p => ({
      id: p.id,
      name: p.name,
      isHuman: false,
      handSize: p.handSize,
      passed: p.passed,
      theme: p.theme,
      avatarUrl: p.avatarUrl,
      hasReversal: p.hasReversal,
      hand: p.hand,
    }));
  }

  game.spectatorMode = spectatorMode;
  game.humanEliminated = humanEliminated;

  return {
    id: match.id,
    config: match.config,
    currentRound: match.currentRound,
    playerNames: match.playerNames,
    playerThemes: match.playerThemes,
    playerAvatars: match.playerAvatars,
    seatToGlobal: match.seatToGlobal,
    eliminatedIds: match.eliminatedIds,
    scores: match.scores,
    roundResults: match.roundResults,
    game,
    matchOver: match.matchOver,
    overallWinnerId: match.overallWinnerId,
    placements: match.placements,
    displayOrder: match.displayOrder,
    spectatorMode,
    humanEliminated,
  };
}
