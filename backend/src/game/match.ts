import { v4 as uuid } from 'uuid';
import {
  Match, MatchConfig, PublicMatch, RoundResult, POINTS_BY_POSITION,
  PlayerTheme,
} from './types';
import {
  createGame, defaultPlayerNames, defaultPlayerThemes, publicState,
} from './engine';

export function createMatch(config: MatchConfig, avatars?: (string | undefined)[]): Match {
  const names = defaultPlayerNames();
  const themes = defaultPlayerThemes();
  const game = createGame({
    difficulty: config.difficulty,
    endMode: config.endMode,
    names,
    themes,
    avatars,
  });
  return {
    id: uuid(),
    config,
    currentRound: 1,
    scores: [0, 0, 0, 0],
    roundResults: [],
    game,
    matchOver: false,
    overallWinner: null,
    playerNames: names,
    playerThemes: themes,
  };
}

/**
 * Called by the server when a round has just ended — record the scores
 * and get ready for the next round (or end the match).
 */
export function finishRoundIfNeeded(match: Match): void {
  if (!match.game.roundOver) return;
  // Skip if we already recorded this round.
  if (match.roundResults.find(r => r.round === match.currentRound)) return;

  const pointsThisRound = [0, 0, 0, 0];
  match.game.finishers.forEach((pid, idx) => {
    pointsThisRound[pid] = POINTS_BY_POSITION[idx] ?? 0;
  });
  for (let i = 0; i < 4; i++) match.scores[i] += pointsThisRound[i];

  match.roundResults.push({
    round: match.currentRound,
    finishers: [...match.game.finishers],
    pointsThisRound,
  });

  if (match.currentRound >= match.config.rounds) {
    match.matchOver = true;
    match.overallWinner = pickOverallWinner(match.scores);
  }
}

function pickOverallWinner(scores: number[]): number {
  let best = 0;
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] > scores[best]) best = i;
  }
  // If tied, still return the first-index winner — scoreboard will show the tie.
  return best;
}

export function startNextRound(match: Match): void {
  if (!match.game.roundOver || match.matchOver) return;
  match.currentRound += 1;
  const avatars = match.game.players.map(p => p.avatarUrl);
  match.game = createGame({
    difficulty: match.config.difficulty,
    endMode: match.config.endMode,
    names: match.playerNames,
    themes: match.playerThemes,
    avatars,
  });
}

export function publicMatch(match: Match): PublicMatch {
  return {
    id: match.id,
    config: match.config,
    currentRound: match.currentRound,
    scores: match.scores,
    roundResults: match.roundResults,
    game: publicState(match.game),
    matchOver: match.matchOver,
    overallWinner: match.overallWinner,
    playerNames: match.playerNames,
    playerThemes: match.playerThemes,
  };
}
