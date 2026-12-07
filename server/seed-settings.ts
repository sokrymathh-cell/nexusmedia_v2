import dotenv from 'dotenv';
import { DEFAULT_APP_SETTINGS, ensureDefaultSettings, initDatabase, isUsingMockDb, pool } from './db.js';

dotenv.config({ override: true });

async function seedDefaultSettingsOnDeploy(): Promise<void> {
  try {
    await initDatabase();
    if (isUsingMockDb()) {
      console.warn('[Deploy Settings Seed] PostgreSQL unavailable — skipping DB settings seed.');
      process.exit(0);
    }

    await ensureDefaultSettings();
    console.log(
      `✅ Default settings verified in PostgreSQL: ${Object.keys(DEFAULT_APP_SETTINGS).join(', ')}`
    );
    await pool.end();
    process.exit(0);
  } catch (err: any) {
    console.warn('[Deploy Settings Seed] Warning:', err?.message || err);
    try {
      await pool.end();
    } catch {
      // Ignore pool shutdown errors
    }
    process.exit(0);
  }
}

void seedDefaultSettingsOnDeploy();
