import { pool } from '../db';

export interface CpuProfile {
  slot: number;         // 1..3
  name: string | null;
  avatarPath: string | null;  // path on disk, relative to uploads dir
  avatarUrl?: string | null;  // derived URL for the frontend
}

export async function getUserCpuProfiles(userId: string): Promise<CpuProfile[]> {
  const r = await pool.query(
    'SELECT slot, name, avatar_path FROM cpu_profiles WHERE user_id = $1 ORDER BY slot',
    [userId],
  );
  return r.rows.map(row => ({
    slot: row.slot,
    name: row.name,
    avatarPath: row.avatar_path,
  }));
}

/**
 * Returns the full set of 3 slots merged with defaults for any that
 * the user hasn't customized.
 */
export async function getUserCpuProfilesComplete(
  userId: string,
  defaults: { name: string }[],
): Promise<CpuProfile[]> {
  const existing = await getUserCpuProfiles(userId);
  const byslot = new Map(existing.map(p => [p.slot, p]));
  return [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16].map(slot => {
    const row = byslot.get(slot);
    const def = defaults[slot - 1];
    return {
      slot,
      name: row?.name ?? def?.name ?? null,
      avatarPath: row?.avatarPath ?? null,
    };
  });
}

export async function upsertCpuProfile(
  userId: string,
  slot: number,
  patch: { name?: string | null; avatarPath?: string | null },
): Promise<CpuProfile> {
  if (slot < 1 || slot > 16) throw new Error('slot must be 1..16');

  // Build a COALESCE-based update so missing fields keep prior value.
  const existing = await pool.query(
    'SELECT name, avatar_path FROM cpu_profiles WHERE user_id = $1 AND slot = $2',
    [userId, slot],
  );
  const current = existing.rows[0] ?? { name: null, avatar_path: null };

  const newName = patch.name !== undefined ? patch.name : current.name;
  const newAvatarPath = patch.avatarPath !== undefined ? patch.avatarPath : current.avatar_path;

  const r = await pool.query(
    `INSERT INTO cpu_profiles (user_id, slot, name, avatar_path)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, slot) DO UPDATE SET
       name = EXCLUDED.name,
       avatar_path = EXCLUDED.avatar_path,
       updated_at = NOW()
     RETURNING slot, name, avatar_path`,
    [userId, slot, newName, newAvatarPath],
  );
  const row = r.rows[0];
  return { slot: row.slot, name: row.name, avatarPath: row.avatar_path };
}
