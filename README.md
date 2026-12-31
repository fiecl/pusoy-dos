# Pusoy Dos

A fullstack web implementation of the Filipino card game **Pusoy Dos**. Register an account (or play as guest), run multi-round matches against three CPU opponents (Ichika, Saki, Honami) with selectable difficulty, end-of-round mode, cumulative scoring, and an end-of-match placement trend chart.

## Stack

| Layer    | Tech                                            |
|----------|-------------------------------------------------|
| Frontend | Angular 17 (standalone components, signals)     |
| Backend  | Node.js + Express + TypeScript                  |
| Database | Postgres 16 (users + finished-match history)    |
| Auth     | Bcrypt-hashed passwords + JWT bearer tokens     |
| Dev-ops  | Docker + docker-compose, nginx proxying `/api`  |

## Ports

| Service  | Port  | Notes                             |
|----------|-------|-----------------------------------|
| Frontend | 4204  | Nginx-served SPA                  |
| Backend  | 8004  | Express API                       |
| Postgres | 5437  | Host port; container uses 5432    |

A named volume `pusoy-postgres-data` persists the DB across rebuilds.

## Run with Docker

```bash
docker compose up --build
```

- Frontend: <http://localhost:4204>
- Backend:  <http://localhost:8004/api/health>
- Postgres: `psql postgres://pusoy:pusoy@localhost:5437/pusoy_dos`

### Environment variables

| Name         | Default                                         | Where     |
|--------------|-------------------------------------------------|-----------|
| `DATABASE_URL` | `postgres://pusoy:pusoy@postgres:5432/pusoy_dos` | backend |
| `JWT_SECRET`   | dev placeholder — **override in prod**         | backend |
| `PORT`         | 8004                                           | backend |

You can override `JWT_SECRET` from your shell:
```bash
JWT_SECRET=your-strong-random-secret docker compose up --build
```

## Persisted state

- **Users** (username, bcrypt hash, created_at, lifetime stats) → `users` table
- **Finished matches** (config, final scores, overall winner, player names) → `matches` table
- **Round results per match** (finishers, points) → `round_results` table

In-progress match state stays in memory on the backend — a restart mid-match loses the current game, but accounts, stats and history survive.

### Reset the DB
```bash
docker compose down -v   # removes the pusoy-postgres-data volume
docker compose up --build
```

## Features

- **Accounts** — register / sign in with username + password, or play as guest.
- **Match modes** — "First winner" (ends when one player empties their hand) or "Keep playing" (continues until 3 players are out).
- **Rounds + scoring** — pick 1/3/5/7/10 rounds. Points per place: 1st=3, 2nd=2, 3rd=1, last=0.
- **CPU difficulty** — easy / medium / hard, each with distinctly different behaviour.
- **Match-end screen** — final standings, per-round breakdown, and an inline SVG placement trend chart.
- **Modern UI** — glassmorphism panels, drifting-suit ambient background, gradient-circle character avatars, animated card dealing, per-turn CPU animation.

## House rules

- **Ranks (low → high):** 3, 4, 5, …, J, Q, K, A, **2**.
- **Suits (low → high):** ♣ < ♠ < ♥ < **♦**.
- Player holding **3♣** opens, must include it.
- Valid combos: single, pair, triple, straight (5), flush (5), full house, 4-of-a-kind + 1 ("bomb"), straight flush.

## API

### Auth
| Method | Path                     | Body                    | Description                        |
|--------|--------------------------|-------------------------|------------------------------------|
| POST   | `/api/auth/register`     | `{ username, password }`| Create account, returns user+token |
| POST   | `/api/auth/login`        | `{ username, password }`| Sign in, returns user+token        |
| GET    | `/api/auth/me`           | — (Bearer token)        | Current user                       |

### Match
Pass `Authorization: Bearer <token>` when signed in — the backend credits stats to the account when the match ends. All match endpoints work without a token too (guest play).

| Method | Path                            | Body                     | Description                     |
|--------|---------------------------------|--------------------------|---------------------------------|
| POST   | `/api/match/new`                | `{ difficulty, endMode, rounds }` | Start a new match      |
| GET    | `/api/match/:id`                | —                        | Get match state                 |
| POST   | `/api/match/:id/play`           | `{ cardIds: string[] }`  | Play selected cards             |
| POST   | `/api/match/:id/pass`           | —                        | Pass on the current trick       |
| POST   | `/api/match/:id/next-round`     | —                        | Start the next round            |

## Project layout

```
pusoy-dos/
├── backend/
│   ├── src/
│   │   ├── auth/            # user store (pg-backed), JWT routes
│   │   ├── db/              # pg pool + schema.sql + init
│   │   ├── game/            # types, deck, combos, engine, match
│   │   ├── ai/              # CPU AI (easy / medium / hard)
│   │   └── server.ts        # Express app, DB init on boot
│   ├── Dockerfile
│   └── tsconfig.json
├── frontend/
│   ├── src/app/
│   │   ├── components/      # login, setup, board, round-end, match-end,
│   │   │                    # card, opponent, play-area, avatar, history,
│   │   │                    # scoreboard, floating-cards
│   │   ├── services/        # auth, game, combo identifier
│   │   └── models/          # shared types
│   ├── Dockerfile
│   └── nginx.conf           # proxies /api → backend:8004
└── docker-compose.yml       # postgres + backend + frontend + volume
```
