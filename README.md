# Pusoy Dos + Ascend

A fullstack web implementation of two card-shedding games — the Filipino classic **Pusoy Dos** and a newer **Ascend: Battle of Ranks** (Reversal tokens, penalty scoring). Register, play against three CPU opponents, customize their names + avatars, and track your stats across matches.

## Stack

| Layer    | Tech                                            |
|----------|-------------------------------------------------|
| Frontend | Angular 17 (standalone components, signals)     |
| Backend  | Node.js + Express + TypeScript                  |
| Database | Postgres 16 (users, finished matches, CPU profiles) |
| Auth     | Bcrypt-hashed passwords + JWT bearer tokens     |
| Uploads  | Multer disk storage, served via `/api/uploads`  |
| Dev-ops  | Docker + docker-compose, nginx proxying `/api`  |

## Ports

| Service  | Port  |
|----------|-------|
| Frontend | 4204  |
| Backend  | 8004  |
| Postgres | 5437  |

Named volumes: `pusoy-postgres-data`, `pusoy-uploads`.

## Games

### Pusoy Dos (Filipino classic)
- 4 players, 1 deck, 13 cards each.
- First-out wins each round. Pick "First winner" (ends immediately) or "Keep playing" (continues until 3 are out).
- Points per round: 1st=3, 2nd=2, 3rd=1, last=0. Highest total wins the match.

### Ascend: Battle of Ranks
Based on the Ascend Rulebook v1.2. Two modes are available:

**Classic** — 4 players, 1 deck, 5 rounds:
- First-out wins each round; penalty = cards × rate (1–5=1pt, 6–9=2pt, 10–12=3pt, 13=4pt).
- Lowest cumulative penalty wins the match.

**Survival Royale** — up to 17 players, auto-scaling decks:
- Round continues until only one player has cards — they're eliminated.
- Survivors redeal fresh 13-card hands; Reversal tokens replenish.
- Repeat until one champion remains.
- Deck count scales with the field (ceil(N/4)): 17p=5 decks, 13p=4, 9p=3, 5p=2, 4p=1.
- Round-end summary shows survivors vs. the newly eliminated player.
- Match end shows the elimination order with the champion at the top.

**Shared across both modes:**
- Combos: single, pair, triple, **four-of-a-kind (4 cards)**, and 5-card plays: `straight < flush < full house < four+kicker < straight flush < five of a kind`.
- **Flush allows repeated ranks** (e.g. 3♥ 3♥ 8♥ J♥ A♥).
- **Reversal token** — 1 per player per round. Activate before an opening play; it flips rank direction (3 becomes highest) for the whole sequence. Suits + straight validity unchanged. Normal ranks return when the table clears.
- When multiple decks make all three 3♣ copies land in the reserve, a random leader opens with any legal combo (no 3♣ requirement that round).

**Still deferred** (not yet implemented): Rapid Survival and Knockout Survival formats (eliminate many per round), team battle, chaos mode, 18–20 player rooms.

## Shared rules

- **Rank order (low → high):** 3, 4, 5, …, J, Q, K, A, **2**.
- **Suit order (low → high):** ♣ Clubs < ♠ Spades < ♥ Hearts < **♦** Diamonds.
- **3♣ opens** each round and must be in the opening play.

## Player customization

Signed-in users can personalise every seat at the table — their own avatar and the three CPU opponents (Ichika, Saki, Honami by default). Click **🎨 Customize CPUs** on the home screen.

- **Rename** each CPU (3–20 chars). Your own username is set at sign-up and shown locked.
- **Upload a profile picture** for yourself or any CPU (PNG/JPEG/WebP/GIF, max 2 MB).
- **Interactive circular cropper** — every image upload opens a modal with zoom, rotate, flip, and pan. The output is a 256×256 PNG, saved to `/api/uploads/<userId>/<player|cpu_slot>.png`.
- Changes persist across sessions in Postgres (`users.avatar_path`, `cpu_profiles.avatar_path`) and apply to every future match in both games.

## CPU difficulty

| Level   | Behaviour                                                                  |
|---------|-----------------------------------------------------------------------------|
| Easy    | Minimum legal combos, no strategy.                                         |
| Medium  | Prefers singles leading, saves bombs for high plays.                       |
| Hard    | Reads opponent hand sizes, takes control in endgame, saves 2s.             |

## Run with Docker

```bash
docker compose up --build
```

- Frontend: <http://localhost:4204>
- Backend:  <http://localhost:8004/api/health>

## API (summary)

### Auth
`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`

### Pusoy Dos
`POST /api/match/new  { difficulty, endMode, rounds }`
`GET /api/match/:id`
`POST /api/match/:id/play  { cardIds }`
`POST /api/match/:id/pass`
`POST /api/match/:id/next-round`

### Ascend
`POST /api/ascend/new  { mode, difficulty, rounds }`
`GET /api/ascend/:id`
`POST /api/ascend/:id/play  { cardIds, useReversal }`
`POST /api/ascend/:id/pass`
`POST /api/ascend/:id/next-round`

### Users / CPU profile
`GET /api/users/me/cpus`
`PUT /api/users/me/cpus/:slot  (multipart: name?, avatar?, removeAvatar?)`

### Uploads
`GET /api/uploads/<userId>/<file>`  — static, cached 1h.

## Persistence

Tables created idempotently in `backend/src/db/schema.sql`:
- **users** — id, username, password hash, lifetime stats
- **matches** — finished matches (both games), with a `game_type` column
- **round_results** — per-round results for each stored match
- **cpu_profiles** — one row per user × CPU slot with name + avatar path

In-progress matches stay in memory; restarting the backend loses the active game but accounts, stats, finished matches and CPU customizations all persist.

## Project layout

```
pusoy-dos/
├── backend/
│   ├── src/
│   │   ├── auth/            # JWT + bcrypt user store
│   │   ├── users/           # CPU profile upload routes
│   │   ├── db/              # pg pool + schema.sql
│   │   ├── game/            # Pusoy Dos engine + match
│   │   ├── ai/              # PD AI
│   │   ├── ascend/          # Ascend engine, combos, match, AI
│   │   └── server.ts        # Express app, routes for both games
│   └── Dockerfile
├── frontend/
│   ├── src/app/
│   │   ├── components/
│   │   │   ├── board/ round-end/ match-end/      (Pusoy Dos)
│   │   │   ├── ascend-board/ ascend-round-end/ ascend-match-end/
│   │   │   ├── setup/ login/ cpu-customize/
│   │   │   ├── card/ avatar/ opponent/ play-area/
│   │   │   ├── history/ scoreboard/ floating-cards/
│   │   ├── services/        # auth, game (PD), ascend, profile, combo
│   │   └── models/          # shared types
│   └── Dockerfile
└── docker-compose.yml
```
