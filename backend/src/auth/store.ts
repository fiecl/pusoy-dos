import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { pool } from '../db';
import { PublicUser, UserRecord, UserStats } from './types';

const BCRYPT_ROUNDS = 10;

export class AuthError extends Error {
  constructor(msg: string) { super(msg); }
}

function rowToUser(row: any): UserRecord {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    createdAt: row.created_at.toISOString(),
    stats: {
      matchesPlayed: row.matches_played,
      matchesWon: row.matches_won,
      roundsPlayed: row.rounds_played,
      roundsWon: row.rounds_won,
      totalPoints: row.total_points,
    },
  };
}

function toPublic(u: UserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    createdAt: u.createdAt,
    stats: { ...u.stats },
  };
}

class UserStore {
  async register(username: string, password: string): Promise<PublicUser> {
    username = username.trim();
    if (username.length < 3 || username.length > 20) {
      throw new AuthError('Username must be 3–20 characters.');
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      throw new AuthError('Username can only contain letters, numbers, and underscores.');
    }
    if (password.length < 4) {
      throw new AuthError('Password must be at least 4 characters.');
    }
    const usernameLower = username.toLowerCase();
    const existing = await pool.query(
      'SELECT 1 FROM users WHERE username_lower = $1',
      [usernameLower],
    );
    if (existing.rowCount && existing.rowCount > 0) {
      throw new AuthError('That username is already taken.');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const id = uuid();
    const inserted = await pool.query(
      `INSERT INTO users (id, username, username_lower, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, username, usernameLower, passwordHash],
    );
    return toPublic(rowToUser(inserted.rows[0]));
  }

  async verify(username: string, password: string): Promise<PublicUser> {
    const row = await pool.query(
      'SELECT * FROM users WHERE username_lower = $1',
      [username.trim().toLowerCase()],
    );
    if (!row.rowCount || row.rowCount === 0) {
      throw new AuthError('Invalid username or password.');
    }
    const user = rowToUser(row.rows[0]);
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new AuthError('Invalid username or password.');
    return toPublic(user);
  }

  async get(id: string): Promise<PublicUser | null> {
    const row = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (!row.rowCount || row.rowCount === 0) return null;
    return toPublic(rowToUser(row.rows[0]));
  }

  /** Called at end of match — increments the account's stats. */
  async recordMatchResult(
    userId: string,
    finalPlace: number,     // 1..4
    roundsPlayedCount: number,
    roundsWonCount: number,
    totalPoints: number,
  ): Promise<PublicUser | null> {
    const wonMatch = finalPlace === 1 ? 1 : 0;
    const r = await pool.query(
      `UPDATE users SET
         matches_played = matches_played + 1,
         matches_won    = matches_won + $2,
         rounds_played  = rounds_played + $3,
         rounds_won     = rounds_won + $4,
         total_points   = total_points + $5
       WHERE id = $1
       RETURNING *`,
      [userId, wonMatch, roundsPlayedCount, roundsWonCount, totalPoints],
    );
    if (!r.rowCount || r.rowCount === 0) return null;
    return toPublic(rowToUser(r.rows[0]));
  }
}

export const userStore = new UserStore();

/* -------------------- Match history -------------------- */

export interface StoredMatchInput {
  matchId: string;
  userId: string | null;
  difficulty: string;
  endMode: string;
  rounds: number;
  finalScores: number[];
  overallWinner: number | null;
  playerNames: string[];
  roundResults: {
    round: number;
    finishers: number[];
    pointsThisRound: number[];
  }[];
}

export async function recordMatchHistory(input: StoredMatchInput): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO matches
         (id, user_id, difficulty, end_mode, rounds, final_scores,
          overall_winner, player_names)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO NOTHING`,
      [
        input.matchId, input.userId, input.difficulty, input.endMode,
        input.rounds, input.finalScores, input.overallWinner, input.playerNames,
      ],
    );
    for (const r of input.roundResults) {
      await client.query(
        `INSERT INTO round_results
           (match_id, round_num, finishers, points_this_round)
         VALUES ($1,$2,$3,$4)`,
        [input.matchId, r.round, r.finishers, r.pointsThisRound],
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/** Recent finished matches for a user (for a future history view). */
export async function getUserMatches(userId: string, limit = 20) {
  const res = await pool.query(
    `SELECT m.*,
            COALESCE(
              json_agg(
                json_build_object(
                  'round', r.round_num,
                  'finishers', r.finishers,
                  'pointsThisRound', r.points_this_round
                ) ORDER BY r.round_num
              ) FILTER (WHERE r.id IS NOT NULL),
              '[]'
            ) AS round_results
     FROM matches m
     LEFT JOIN round_results r ON r.match_id = m.id
     WHERE m.user_id = $1
     GROUP BY m.id
     ORDER BY m.finished_at DESC
     LIMIT $2`,
    [userId, limit],
  );
  return res.rows;
}
