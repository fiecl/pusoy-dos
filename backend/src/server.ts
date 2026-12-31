import express, { Response } from 'express';
import cors from 'cors';
import path from 'path';
import {
  clearActionLog as clearPdLog, passTurn as pdPass, playCards as pdPlay, PlayError,
} from './game/engine';
import {
  createMatch, finishRoundIfNeeded, publicMatch, startNextRound,
} from './game/match';
import { Difficulty, EndMode, Match } from './game/types';
import { decide as pdDecide } from './ai/ai';

import {
  AscendError, clearActionLog as clearAscLog,
  passTurn as ascPass, playCards as ascPlay, publicAscendState,
} from './ascend/engine';
import {
  createAscendMatch, finishAscendRound, publicAscendMatch, startNextAscendRound,
} from './ascend/match';
import { AscendMatch } from './ascend/types';
import { decide as ascDecide } from './ascend/ai';
import {
  saveActiveMatch as saveAscActive,
  loadActiveMatch as loadAscActive,
  loadMatchById as loadAscById,
  deleteActiveMatchById as deleteAscActiveById,
} from './ascend/persistence';

import { authRouter, optionalAuth, AuthedRequest } from './auth/routes';
import { recordMatchHistory, userStore } from './auth/store';
import { usersRouter, UPLOADS_DIR } from './users/routes';
import { getUserCpuProfilesComplete } from './users/store';
import { initDatabase } from './db';

const app = express();
app.use(cors());
app.use(express.json());

// Serve uploaded avatars.
app.use('/api/uploads', express.static(UPLOADS_DIR, { maxAge: '1h' }));

const pdMatches = new Map<string, Match>();
const ascendMatches = new Map<string, AscendMatch>();
const matchOwners = new Map<string, string>();
const recordedMatches = new Set<string>();

/* -------- Pusoy Dos CPU runner -------- */
function runPdCpuTurns(match: Match): void {
  const state = match.game;
  let safety = 0;
  // Must be large enough to run an entire round after the human qualifies in
  // "keep playing" mode without ever handing control back. 4 players × ~13 cards
  // plus passes rarely exceeds a few hundred actions — 5000 is generous.
  const SAFETY_LIMIT = 5000;
  while (!state.roundOver && state.currentPlayer !== 0 && safety < SAFETY_LIMIT) {
    const d = pdDecide(state);
    const pid = state.currentPlayer;
    try {
      if (d.action === 'play' && d.cards && d.cards.length > 0) {
        pdPlay(state, pid, d.cards.map(c => c.id));
      } else {
        pdPass(state, pid);
      }
    } catch {
      const player = state.players[pid];
      try {
        if (state.currentCombo) pdPass(state, pid);
        else if (player.hand.length > 0) {
          const low = [...player.hand].sort((a, b) => a.value - b.value)[0];
          pdPlay(state, pid, [low.id]);
        } else break;
      } catch { break; }
    }
    safety++;
  }
  if (safety >= 5000) {
    console.warn(`PD safety limit hit on match ${match.id} (round ${match.currentRound})`);
  }
  finishRoundIfNeeded(match);
  void maybeRecordPdMatchResult(match);
}

/* -------- Ascend CPU runner -------- */
function runAscendCpuTurns(match: AscendMatch): void {
  const state = match.game;
  let safety = 0;
  const SAFETY_LIMIT = 5000;
  // Seat where the human is currently playing. -1 when they've been eliminated
  // from the match entirely — in that case the loop drives every seat until
  // round end (spectator mode).
  const humanSeat = match.seatToGlobal.indexOf(0);
  while (
    !state.roundOver &&
    state.currentPlayer !== humanSeat &&
    safety < SAFETY_LIMIT
  ) {
    const d = ascDecide(state);
    const pid = state.currentPlayer;
    try {
      if (d.action === 'play' && d.cards && d.cards.length > 0) {
        ascPlay(state, pid, d.cards.map(c => c.id), !!d.useReversal);
      } else {
        ascPass(state, pid);
      }
    } catch {
      const player = state.players[pid];
      try {
        if (state.currentCombo) ascPass(state, pid);
        else if (player.hand.length > 0) {
          const low = [...player.hand].sort((a, b) => a.value - b.value)[0];
          ascPlay(state, pid, [low.id], false);
        } else break;
      } catch { break; }
    }
    safety++;
  }
  if (safety >= 5000) {
    console.warn(`Ascend safety limit hit on match ${match.id} (round ${match.currentRound}, mode ${match.config.mode}, ${match.game.players.length} seats)`);
  }
  finishAscendRound(match);
  void maybeRecordAscendMatchResult(match);
}

async function maybeRecordPdMatchResult(match: Match) {
  if (!match.matchOver) return;
  if (recordedMatches.has(match.id)) return;
  recordedMatches.add(match.id);
  const userId = matchOwners.get(match.id) ?? null;
  try {
    await recordMatchHistory({
      matchId: match.id, userId,
      difficulty: match.config.difficulty,
      endMode: match.config.endMode,
      rounds: match.config.rounds,
      finalScores: match.scores,
      overallWinner: match.overallWinner,
      playerNames: match.playerNames,
      roundResults: match.roundResults.map(r => ({
        round: r.round, finishers: r.finishers, pointsThisRound: r.pointsThisRound,
      })),
    });
    if (userId) {
      const sorted = [0, 1, 2, 3].sort((a, b) => match.scores[b] - match.scores[a]);
      const place = sorted.indexOf(0) + 1;
      const points = match.scores[0];
      const roundsPlayed = match.roundResults.length;
      const roundsWon = match.roundResults.filter(r => (r.finishers ?? [])[0] === 0).length;
      await userStore.recordMatchResult(userId, place, roundsPlayed, roundsWon, points);
    }
  } catch (e) {
    console.error('Record PD match error:', e);
    recordedMatches.delete(match.id);
  }
}

async function maybeRecordAscendMatchResult(match: AscendMatch) {
  if (!match.matchOver) return;
  if (recordedMatches.has(match.id)) return;
  recordedMatches.add(match.id);
  try { await deleteAscActiveById(match.id); } catch {}
  const userId = matchOwners.get(match.id) ?? null;
  try {
    // Human placement: classic uses penalty ranking; survival uses tournament placement.
    const place = match.config.mode === 'survival'
      ? (match.placements[0] || match.playerNames.length)
      : (() => {
          const ids = Array.from({ length: match.playerNames.length }, (_, i) => i);
          const sorted = ids.sort((a, b) => match.scores[a] - match.scores[b]);
          return sorted.indexOf(0) + 1;
        })();
    const points = match.scores[0];
    const roundsPlayed = match.roundResults.length;
    const roundsWon = match.roundResults.filter(r => (r.finishers ?? [])[0] === 0).length;
    await recordMatchHistory({
      matchId: match.id, userId,
      difficulty: match.config.difficulty,
      endMode: match.config.mode,  // store mode in end_mode column
      rounds: match.config.rounds,
      finalScores: match.scores,
      overallWinner: match.overallWinnerId,
      playerNames: match.playerNames,
      gameType: 'ascend',
      roundResults: match.roundResults.map(r => ({
        round: r.round,
        finishers: r.finishers ?? [],
        pointsThisRound: r.penaltyThisRound ?? [],
      })),
    });
    if (userId) {
      await userStore.recordMatchResult(userId, place, roundsPlayed, roundsWon, points);
    }
  } catch (e) {
    console.error('Record Ascend match error:', e);
    recordedMatches.delete(match.id);
  }
}

/* -------------------- routes -------------------- */

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'pusoy-dos' }));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);

/** 16 default CPU names used for new users / fallbacks. */
const CPU_DEFAULT_NAMES_16 = [
  { name: 'Ichika' }, { name: 'Saki' },    { name: 'Honami' },  { name: 'Shiho' },
  { name: 'Minori' }, { name: 'Haruka' },  { name: 'Airi' },    { name: 'Shizuku' },
  { name: 'Kohane' }, { name: 'An' },      { name: 'Akito' },   { name: 'Toya' },
  { name: 'Tsukasa' },{ name: 'Emu' },     { name: 'Nene' },    { name: 'Rui' },
];

/** Load user's CPU customization and their own avatar for match creation. */
async function loadCpuData(userId: string | undefined) {
  if (!userId) {
    return {
      names: null as (string[] | null),
      avatars: new Array(16).fill(undefined) as (string | undefined)[],
      userAvatar: undefined as string | undefined,
    };
  }
  const cps = await getUserCpuProfilesComplete(userId, CPU_DEFAULT_NAMES_16);
  const names = cps.map(c => c.name ?? CPU_DEFAULT_NAMES_16[c.slot - 1].name);
  const avatars = cps.map(c => c.avatarPath ? `/api/uploads/${userId}/${c.avatarPath}` : undefined);
  const user = await userStore.getRaw(userId);
  const userAvatar = user?.avatarPath ? `/api/uploads/${userId}/${user.avatarPath}` : undefined;
  return { names, avatars, userAvatar };
}

/* ======= Pusoy Dos ======= */

app.post('/api/match/new', optionalAuth, async (req: AuthedRequest, res: Response) => {
  const difficulty = (req.body?.difficulty ?? 'medium') as Difficulty;
  const endMode   = (req.body?.endMode ?? 'first') as EndMode;
  const rounds    = Number(req.body?.rounds ?? 1);
  if (!['easy','medium','hard'].includes(difficulty)) return res.status(400).json({ error: 'Invalid difficulty.' });
  if (!['first','last'].includes(endMode)) return res.status(400).json({ error: 'Invalid endMode.' });
  if (!Number.isFinite(rounds) || rounds < 1 || rounds > 20) return res.status(400).json({ error: 'rounds 1..20.' });

  let username: string | undefined;
  if (req.userId) {
    const u = await userStore.get(req.userId);
    if (u) username = u.username;
  }
  const cpu = await loadCpuData(req.userId);
  const avatarsForGame: (string | undefined)[] = [cpu.userAvatar, ...cpu.avatars.slice(0, 3)];
  // PD only uses the first 3 CPU names.

  const match = createMatch({ difficulty, endMode, rounds }, avatarsForGame);
  if (username) {
    match.playerNames[0] = username;
    match.game.players[0].name = username;
  }
  if (cpu.names) {
    for (let i = 1; i < 4; i++) {
      match.playerNames[i] = cpu.names[i - 1];
      match.game.players[i].name = cpu.names[i - 1];
    }
  }
  pdMatches.set(match.id, match);
  if (req.userId) matchOwners.set(match.id, req.userId);
  clearPdLog(match.game);
  runPdCpuTurns(match);
  res.json(publicMatch(match));
});

app.get('/api/match/:id', (req, res) => {
  const match = pdMatches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  const view = publicMatch(match);
  view.game.actionLog = [];
  res.json(view);
});

app.post('/api/match/:id/play', (req, res) => {
  const match = pdMatches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  const cardIds: string[] = req.body?.cardIds ?? [];
  if (!Array.isArray(cardIds) || cardIds.length === 0) return res.status(400).json({ error: 'cardIds required.' });
  clearPdLog(match.game);
  try { pdPlay(match.game, 0, cardIds); }
  catch (e) {
    if (e instanceof PlayError) return res.status(400).json({ error: e.message, state: publicMatch(match) });
    throw e;
  }
  runPdCpuTurns(match);
  res.json(publicMatch(match));
});

app.post('/api/match/:id/pass', (req, res) => {
  const match = pdMatches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  clearPdLog(match.game);
  try { pdPass(match.game, 0); }
  catch (e) {
    if (e instanceof PlayError) return res.status(400).json({ error: e.message, state: publicMatch(match) });
    throw e;
  }
  runPdCpuTurns(match);
  res.json(publicMatch(match));
});

app.post('/api/match/:id/next-round', (req, res) => {
  const match = pdMatches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (!match.game.roundOver) return res.status(400).json({ error: 'Current round is not over.' });
  if (match.matchOver) return res.status(400).json({ error: 'Match is already over.' });
  startNextRound(match);
  clearPdLog(match.game);
  runPdCpuTurns(match);
  res.json(publicMatch(match));
});


/** Fetch a match from memory, falling back to Postgres if the server restarted. */
async function getAscendMatch(id: string): Promise<AscendMatch | null> {
  const cached = ascendMatches.get(id);
  if (cached) return cached;
  const fromDb = await loadAscById(id);
  if (fromDb) {
    ascendMatches.set(fromDb.id, fromDb);
    return fromDb;
  }
  return null;
}

/** Persist the current match state to the DB (best effort, logged on failure). */
async function persistAscend(match: AscendMatch): Promise<void> {
  const userId = matchOwners.get(match.id);
  if (!userId) return;  // guest match — not persisted
  try {
    await saveAscActive(userId, match);
  } catch (e) {
    console.error('Persist Ascend match failed:', e);
  }
}

/* ======= Ascend ======= */

app.post('/api/ascend/new', optionalAuth, async (req: AuthedRequest, res: Response) => {
  const difficulty = (req.body?.difficulty ?? 'medium') as Difficulty;
  const mode = (req.body?.mode ?? 'classic') as 'classic' | 'survival';
  const playerCount = Number(req.body?.playerCount ?? 4);
  const rounds = Number(req.body?.rounds ?? (mode === 'survival' ? playerCount - 1 : 5));

  if (!['easy','medium','hard'].includes(difficulty)) {
    return res.status(400).json({ error: 'Invalid difficulty.' });
  }
  if (!['classic','survival'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid mode.' });
  }
  if (!Number.isFinite(playerCount) || playerCount < 2 || playerCount > 17) {
    return res.status(400).json({ error: 'playerCount must be 2..17.' });
  }
  if (mode === 'classic' && playerCount > 4) {
    return res.status(400).json({ error: 'Classic mode supports 2–4 players (use Survival for 5+).' });
  }
  if (!Number.isFinite(rounds) || rounds < 1 || rounds > 30) {
    return res.status(400).json({ error: 'rounds 1..30.' });
  }

  let username = 'You';
  if (req.userId) {
    const u = await userStore.get(req.userId);
    if (u) username = u.username;
  }
  const cpu = await loadCpuData(req.userId);
  const humanTheme = { primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: username.charAt(0).toUpperCase() };

  const cpuNameOverrides: Record<number, string> = {};
  const cpuAvatarOverrides: Record<number, string | undefined> = {};
  if (cpu.names) {
    for (let i = 0; i < Math.min(16, cpu.names.length); i++) {
      cpuNameOverrides[i] = cpu.names[i];
      cpuAvatarOverrides[i] = cpu.avatars[i];
    }
  }

  const match = createAscendMatch({
    config: { mode, difficulty, playerCount, rounds },
    humanName: username,
    humanTheme,
    humanAvatar: cpu.userAvatar,
    cpuNameOverrides,
    cpuAvatarOverrides,
  });

  ascendMatches.set(match.id, match);
  if (req.userId) matchOwners.set(match.id, req.userId);
  clearAscLog(match.game);
  runAscendCpuTurns(match);
  await persistAscend(match);
  res.json(publicAscendMatch(match));
});

/** Load the current signed-in user's active Ascend match, if any. */
app.get('/api/ascend/active', optionalAuth, async (req: AuthedRequest, res: Response) => {
  if (!req.userId) return res.status(204).end();
  try {
    const match = await loadAscActive(req.userId);
    if (!match) return res.status(204).end();
    // Rehydrate into memory so subsequent play/pass calls find it.
    ascendMatches.set(match.id, match);
    matchOwners.set(match.id, req.userId);
    res.json(publicAscendMatch(match));
  } catch (e) {
    console.error('Load active match failed:', e);
    res.status(500).json({ error: 'Failed to load active match.' });
  }
});

/** Discard the signed-in user's active Ascend match. */
app.delete('/api/ascend/active', optionalAuth, async (req: AuthedRequest, res: Response) => {
  if (!req.userId) return res.status(401).json({ error: 'Not signed in.' });
  try {
    // Find the matchId we just discarded so we can remove from memory too.
    const existing = await loadAscActive(req.userId);
    await (await import('./ascend/persistence')).deleteActiveMatch(req.userId);
    if (existing) {
      ascendMatches.delete(existing.id);
      matchOwners.delete(existing.id);
    }
    res.json({ ok: true });
  } catch (e) {
    console.error('Discard match failed:', e);
    res.status(500).json({ error: 'Failed to discard match.' });
  }
});

app.get('/api/ascend/:id', async (req, res) => {
  const match = await getAscendMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  const view = publicAscendMatch(match);
  view.game.actionLog = [];
  res.json(view);
});

app.post('/api/ascend/:id/play', async (req, res) => {
  const match = await getAscendMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  const cardIds: string[] = req.body?.cardIds ?? [];
  const useReversal: boolean = !!req.body?.useReversal;
  if (!Array.isArray(cardIds) || cardIds.length === 0) return res.status(400).json({ error: 'cardIds required.' });
  clearAscLog(match.game);
  try { ascPlay(match.game, 0, cardIds, useReversal); }
  catch (e) {
    if (e instanceof AscendError) return res.status(400).json({ error: e.message, state: publicAscendMatch(match) });
    throw e;
  }
  runAscendCpuTurns(match);
  await persistAscend(match);
  res.json(publicAscendMatch(match));
});

app.post('/api/ascend/:id/pass', async (req, res) => {
  const match = await getAscendMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  clearAscLog(match.game);
  try { ascPass(match.game, 0); }
  catch (e) {
    if (e instanceof AscendError) return res.status(400).json({ error: e.message, state: publicAscendMatch(match) });
    throw e;
  }
  runAscendCpuTurns(match);
  await persistAscend(match);
  res.json(publicAscendMatch(match));
});


/* -------- Auto-play endpoints -------- */
// Run the AI on the human's seat so the server picks the next move.

app.post('/api/match/:id/auto-play', (req, res) => {
  const match = pdMatches.get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (match.game.roundOver) return res.status(400).json({ error: 'Round already over.' });
  if (match.game.currentPlayer !== 0) return res.status(400).json({ error: 'Not your turn.' });

  clearPdLog(match.game);
  const d = pdDecide(match.game);
  try {
    if (d.action === 'play' && d.cards && d.cards.length > 0) {
      pdPlay(match.game, 0, d.cards.map(c => c.id));
    } else if (match.game.currentCombo) {
      pdPass(match.game, 0);
    } else if (match.game.players[0].hand.length > 0) {
      // Must lead — fall back to lowest single.
      const low = [...match.game.players[0].hand].sort((a, b) => a.value - b.value)[0];
      pdPlay(match.game, 0, [low.id]);
    }
  } catch (e) {
    if (e instanceof PlayError) {
      return res.status(400).json({ error: e.message, state: publicMatch(match) });
    }
    throw e;
  }
  runPdCpuTurns(match);
  res.json(publicMatch(match));
});

app.post('/api/ascend/:id/auto-play', async (req, res) => {
  const match = await getAscendMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (match.game.roundOver) return res.status(400).json({ error: 'Round already over.' });

  const humanSeat = match.seatToGlobal.indexOf(0);
  if (humanSeat < 0) return res.status(400).json({ error: 'You are not in this round.' });
  if (match.game.currentPlayer !== humanSeat) {
    return res.status(400).json({ error: 'Not your turn.' });
  }

  clearAscLog(match.game);
  const d = ascDecide(match.game);
  try {
    if (d.action === 'play' && d.cards && d.cards.length > 0) {
      ascPlay(match.game, humanSeat, d.cards.map(c => c.id), !!d.useReversal);
    } else if (match.game.currentCombo) {
      ascPass(match.game, humanSeat);
    } else if (match.game.players[humanSeat].hand.length > 0) {
      const low = [...match.game.players[humanSeat].hand].sort((a, b) => a.value - b.value)[0];
      ascPlay(match.game, humanSeat, [low.id], false);
    }
  } catch (e) {
    if (e instanceof AscendError) {
      return res.status(400).json({ error: e.message, state: publicAscendMatch(match) });
    }
    throw e;
  }
  runAscendCpuTurns(match);
  await persistAscend(match);
  res.json(publicAscendMatch(match));
});

app.post('/api/ascend/:id/next-round', async (req, res) => {
  const match = await getAscendMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (!match.game.roundOver) return res.status(400).json({ error: 'Current round is not over.' });
  if (match.matchOver) return res.status(400).json({ error: 'Match is already over.' });
  startNextAscendRound(match);
  clearAscLog(match.game);
  runAscendCpuTurns(match);
  await persistAscend(match);
  res.json(publicAscendMatch(match));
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
