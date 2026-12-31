import express, { Request, Response } from 'express';
import cors from 'cors';
import {
  clearActionLog, createGame, passTurn, playCards, publicState, PlayError,
} from './game/engine';
import { Difficulty, GameState } from './game/types';
import { decide } from './ai/ai';

const app = express();
app.use(cors());
app.use(express.json());

const games = new Map<string, GameState>();

function runCpuTurns(state: GameState): void {
  let safety = 0;
  while (
    state.winner === null &&
    state.currentPlayer !== 0 &&
    safety < 60
  ) {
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
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'pusoy-dos' });
});

app.post('/api/game/new', (req: Request, res: Response) => {
  const difficulty = (req.body?.difficulty ?? 'medium') as Difficulty;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return res.status(400).json({ error: 'Invalid difficulty.' });
  }
  const state = createGame(difficulty);
  games.set(state.id, state);
  clearActionLog(state);
  runCpuTurns(state);
  res.json(publicState(state));
});

app.get('/api/game/:id', (req: Request, res: Response) => {
  const state = games.get(req.params.id);
  if (!state) return res.status(404).json({ error: 'Game not found.' });
  // Snapshot reads omit the action log (client already consumed it).
  res.json({ ...publicState(state), actionLog: [] });
});

app.post('/api/game/:id/play', (req: Request, res: Response) => {
  const state = games.get(req.params.id);
  if (!state) return res.status(404).json({ error: 'Game not found.' });

  const cardIds: string[] = req.body?.cardIds ?? [];
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    return res.status(400).json({ error: 'cardIds required.' });
  }
  clearActionLog(state);
  try {
    playCards(state, 0, cardIds);
  } catch (e) {
    if (e instanceof PlayError) {
      return res.status(400).json({ error: e.message, state: publicState(state) });
    }
    throw e;
  }
  runCpuTurns(state);
  res.json(publicState(state));
});

app.post('/api/game/:id/pass', (req: Request, res: Response) => {
  const state = games.get(req.params.id);
  if (!state) return res.status(404).json({ error: 'Game not found.' });
  clearActionLog(state);
  try {
    passTurn(state, 0);
  } catch (e) {
    if (e instanceof PlayError) {
      return res.status(400).json({ error: e.message, state: publicState(state) });
    }
    throw e;
  }
  runCpuTurns(state);
  res.json(publicState(state));
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Pusoy Dos backend listening on :${PORT}`);
});
