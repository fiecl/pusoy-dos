import express, { Response } from 'express';
import cors from 'cors';
import {
  clearActionLog, passTurn, playCards, PlayError,
} from './game/engine';
import {
  createMatch, finishRoundIfNeeded, publicMatch, startNextRound,
} from './game/match';
import { Difficulty, EndMode, Match } from './game/types';
import { decide } from './ai/ai';
import { authRouter, optionalAuth, AuthedRequest } from './auth/routes';
import { recordMatchHistory, userStore } from './auth/store';
import { initDatabase } from './db';

const app = express();
app.use(cors());
app.use(express.json());

const matches = new Map<string, Match>();
const matchOwners = new Map<string, string>();
const recordedMatches = new Set<string>();

function runCpuTurns(match: Match): void {
  const state = match.game;
  let safety = 0;
  while (!state.roundOver && state.currentPlayer !== 0 && safety < 80) {
    const decision = decide(state);
    const pid = state.currentPlayer;
    try {
      if (decision.action === 'play' && decision.cards && decision.cards.length > 0) {
        playCards(state, pid, decision.cards.map(c => c.id));
      } else {
        passTurn(state, pid);
      }
    } catch {
      const player = state.players[pid];
      try {
        if (state.currentCombo) {
          passTurn(state, pid);
        } else if (player.hand.length > 0) {
          const low = [...player.hand].sort((a, b) => a.value - b.value)[0];
          playCards(state, pid, [low.id]);
        } else {
          break;
        }
      } catch {
        break;
      }
    }
    safety++;
  }
  finishRoundIfNeeded(match);
  void maybeRecordMatchResult(match);
}

async function maybeRecordMatchResult(match: Match): Promise<void> {
  if (!match.matchOver) return;
  if (recordedMatches.has(match.id)) return;
  recordedMatches.add(match.id);

  const userId = matchOwners.get(match.id) ?? null;

  try {
    // Persist match history (works for both guests and signed-in users).
    await recordMatchHistory({
      matchId: match.id,
      userId,
      difficulty: match.config.difficulty,
      endMode: match.config.endMode,
      rounds: match.config.rounds,
      finalScores: match.scores,
      overallWinner: match.overallWinner,
      playerNames: match.playerNames,
      roundResults: match.roundResults.map(r => ({
        round: r.round,
        finishers: r.finishers,
        pointsThisRound: r.pointsThisRound,
      })),
    });

    // Update user stats if signed in.
    if (userId) {
      const sortedIndices = [0, 1, 2, 3].sort((a, b) => match.scores[b] - match.scores[a]);
      const humanPlace = sortedIndices.indexOf(0) + 1;
      const humanPoints = match.scores[0];
      const roundsPlayed = match.roundResults.length;
      const roundsWon = match.roundResults.filter(r => r.finishers[0] === 0).length;
      await userStore.recordMatchResult(userId, humanPlace, roundsPlayed, roundsWon, humanPoints);
    }
  } catch (e) {
    console.error('Failed to record match:', e);
    recordedMatches.delete(match.id); // allow a later retry on the next tick
  }
}

/* -------------------- routes -------------------- */

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true, service: 'pusoy-dos' });
});

app.use('/api/auth', authRouter);

app.post('/api/match/new', optionalAuth, async (req: AuthedRequest, res: Response) => {
  const difficulty = (req.body?.difficulty ?? 'medium') as Difficulty;
  const endMode   = (req.body?.endMode ?? 'first') as EndMode;
  const rounds    = Number(req.body?.rounds ?? 1);

  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return res.status(400).json({ error: 'Invalid difficulty.' });
  }
  if (!['first', 'last'].includes(endMode)) {
    return res.status(400).json({ error: 'Invalid endMode.' });
  }
  if (!Number.isFinite(rounds) || rounds < 1 || rounds > 20) {
    return res.status(400).json({ error: 'rounds must be between 1 and 20.' });
  }

  let username: string | undefined;
  if (req.userId) {
    const u = await userStore.get(req.userId);
    if (u) username = u.username;
  }

  const match = createMatch({ difficulty, endMode, rounds });
  if (username) {
    match.playerNames[0] = username;
    match.game.players[0].name = username;
  }
  matches.set(match.id, match);
  if (req.userId) matchOwners.set(match.id, req.userId);

  clearActionLog(match.game);
  runCpuTurns(match);
  res.json(publicMatch(match));
});

app.get('/api/match/:id', (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  const view = publicMatch(match);
  view.game.actionLog = [];
  res.json(view);
});

app.post('/api/match/:id/play', (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  const cardIds: string[] = req.body?.cardIds ?? [];
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    return res.status(400).json({ error: 'cardIds required.' });
  }

  clearActionLog(match.game);
  try {
    playCards(match.game, 0, cardIds);
  } catch (e) {
    if (e instanceof PlayError) {
      return res.status(400).json({ error: e.message, state: publicMatch(match) });
    }
    throw e;
  }
  runCpuTurns(match);
  res.json(publicMatch(match));
});

app.post('/api/match/:id/pass', (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  clearActionLog(match.game);
  try {
    passTurn(match.game, 0);
  } catch (e) {
    if (e instanceof PlayError) {
      return res.status(400).json({ error: e.message, state: publicMatch(match) });
    }
    throw e;
  }
  runCpuTurns(match);
  res.json(publicMatch(match));
});

app.post('/api/match/:id/next-round', (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (!match.game.roundOver) {
    return res.status(400).json({ error: 'Current round is not over.' });
  }
  if (match.matchOver) {
    return res.status(400).json({ error: 'Match is already over.' });
  }

  startNextRound(match);
  clearActionLog(match.game);
  runCpuTurns(match);
  res.json(publicMatch(match));
});

const PORT = Number(process.env.PORT) || 8004;

async function main() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`Pusoy Dos backend listening on :${PORT}`);
  });
}

main().catch(err => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
