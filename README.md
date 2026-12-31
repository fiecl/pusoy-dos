# Pusoy Dos

A fullstack web implementation of the Filipino card game **Pusoy Dos** — play
against three CPU opponents with selectable difficulty.

## Stack

| Layer    | Tech                                   |
|----------|----------------------------------------|
| Frontend | Angular 17 (standalone components)     |
| Backend  | Node.js + Express + TypeScript         |
| Dev-ops  | Docker + docker-compose, nginx reverse-proxy to the API |

The game engine (deck, combo validation, turn logic) and the three-tier CPU AI
live in the backend. The frontend is a thin UI that posts actions and renders
the game state.

## House rules

- **Ranks (low → high):** 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, **2**.
- **Suits (low → high):** ♣ Clubs < ♠ Spades < ♥ Hearts < ♦ **Diamonds**.
- The holder of the **3 of Clubs** opens the game and must include it in their first play.
- Valid combos: single, pair, triple, straight (5), flush (5), full house, 4-of-a-kind + 1 card ("bomb"), straight flush.
- Follow with the same number of cards and beat the current combo, or pass.
- Straights do not wrap (A–2–3–4–5 is not a straight).

## CPU difficulty

| Level   | Behaviour                                                                      |
|---------|---------------------------------------------------------------------------------|
| Easy    | Plays the minimum legal combo; never passes while anything beats the table.    |
| Medium  | Prefers singles when leading, saves bombs for high plays, passes to conserve.  |
| Hard    | Watches opponent hand sizes, takes control in endgame, hoards 2s and bombs until they matter. |

## Run with Docker

```bash
# from the pusoy-dos/ folder
docker compose up --build
```

- Frontend: <http://localhost:4204>
- Backend:  <http://localhost:3000/api/health>

## Run locally (no Docker)

### Backend
```bash
cd backend
npm install
npm run dev     # http://localhost:3000
```

### Frontend
```bash
cd frontend
npm install
npm start       # http://localhost:4204
```

When running without Docker, make sure the Angular dev server proxies `/api`
to `localhost:3000`, or set the backend's CORS to allow `localhost:4204`
(already configured via the `cors` middleware).

## API

| Method | Path                      | Body                       | Description                     |
|--------|---------------------------|----------------------------|---------------------------------|
| GET    | `/api/health`             | —                          | Health check                    |
| POST   | `/api/game/new`           | `{ difficulty }`           | Start a new game (4 players)    |
| GET    | `/api/game/:id`           | —                          | Get the current (public) state  |
| POST   | `/api/game/:id/play`      | `{ cardIds: string[] }`    | Play selected cards             |
| POST   | `/api/game/:id/pass`      | —                          | Pass on the current trick       |

After every human action the backend automatically advances any CPU turns up to
the human's next turn (or end of game) before responding.

## Project layout

```
pusoy-dos/
├── backend/
│   ├── src/
│   │   ├── game/            # types, deck, combo validator, engine
│   │   ├── ai/              # CPU AI (easy / medium / hard)
│   │   └── server.ts        # Express routes
│   ├── Dockerfile
│   └── tsconfig.json
├── frontend/
│   ├── src/app/
│   │   ├── components/      # board, card, opponent, play-area, difficulty
│   │   ├── services/        # HTTP + client-side combo identifier
│   │   └── models/          # shared types mirroring the backend
│   ├── Dockerfile
│   └── nginx.conf
└── docker-compose.yml
```

## Credits

Pusoy Dos is widely played at Filipino gatherings. House rules vary — this build
uses the ranking you specified (clubs lowest, diamonds highest).
