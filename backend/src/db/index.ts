import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set. Cannot start without a database.');
  process.exit(1);
}

export const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
});

pool.on('error', (err) => {
  // Pool-level errors on idle clients — log and continue; the pool self-heals.
  console.error('Postgres pool error:', err.message);
});

/** Wait for Postgres to be reachable, then apply the schema. */
export async function initDatabase(): Promise<void> {
  const startedAt = Date.now();
  const maxWaitMs = 60_000;
  let lastErr: unknown;

  while (Date.now() - startedAt < maxWaitMs) {
    try {
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
      } finally {
        client.release();
      }
      break;
    } catch (e) {
      lastErr = e;
      await sleep(1500);
    }
  }
  if (Date.now() - startedAt >= maxWaitMs) {
    console.error('Database never became reachable:', lastErr);
    throw new Error('DB unreachable');
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schema);
  console.log('Database schema ensured.');
}

function sleep(ms: number): Promise<void> {
  return new Promise(res => setTimeout(res, ms));
}
