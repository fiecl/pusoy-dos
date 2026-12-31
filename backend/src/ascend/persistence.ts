import { pool } from '../db';
import { AscendMatch } from './types';

/**
 * Save an in-progress Ascend match for `userId`. Overwrites any previously
 * saved match for the same user — each user can only have one match active.
 */
export async function saveActiveMatch(userId: string, match: AscendMatch): Promise<void> {
  await pool.query(
    `INSERT INTO active_ascend_matches (user_id, match_id, state, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       match_id   = EXCLUDED.match_id,
       state      = EXCLUDED.state,
       updated_at = NOW()`,
    [userId, match.id, JSON.stringify(match)],
  );
}

/** Load the user's active Ascend match, if any. */
export async function loadActiveMatch(userId: string): Promise<AscendMatch | null> {
  const r = await pool.query(
    'SELECT state FROM active_ascend_matches WHERE user_id = $1',
    [userId],
  );
  if (r.rows.length === 0) return null;
  return r.rows[0].state as AscendMatch;
}

/** Load an Ascend match by its id — used to restore a match after server restart. */
export async function loadMatchById(matchId: string): Promise<AscendMatch | null> {
  const r = await pool.query(
    'SELECT state FROM active_ascend_matches WHERE match_id = $1',
    [matchId],
  );
  if (r.rows.length === 0) return null;
  return r.rows[0].state as AscendMatch;
}

/** Remove the user's active match (called on match end or when they discard). */
export async function deleteActiveMatch(userId: string): Promise<void> {
  await pool.query('DELETE FROM active_ascend_matches WHERE user_id = $1', [userId]);
}

/** Remove a saved match by id (used after a finished match is recorded). */
export async function deleteActiveMatchById(matchId: string): Promise<void> {
  await pool.query('DELETE FROM active_ascend_matches WHERE match_id = $1', [matchId]);
}
