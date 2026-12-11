import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const { Pool } = pg;

let mockMode = false;

export function isUsingMockDb(): boolean {
  return mockMode;
}

const poolConfig: pg.PoolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    }
  : {
      host: process.env.PG_HOST || 'localhost',
      port: Number(process.env.PG_PORT) || 5432,
      user: process.env.PG_USER || 'postgres',
      password: process.env.PG_PASSWORD || '',
      database: process.env.PG_DATABASE || 'nexusmedia',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.warn('[PostgreSQL] Idle client error (pool will reconnect automatically):', err.message);
});

/**
 * Initialize PostgreSQL tables matching application schema.
 * Falls back gracefully to in-memory catalog store if PostgreSQL is unreachable.
 */
export async function initDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL && !process.env.PG_HOST) {
    mockMode = true;
    console.warn('[AI Studio] PostgreSQL not configured — using in-memory catalog store');
    return;
  }

  let client: pg.PoolClient | undefined;
  try {
    const connectPromise = pool.connect();
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('PostgreSQL connection timeout (sandbox network restriction)')), 15000));
    client = (await Promise.race([connectPromise, timeoutPromise])) as pg.PoolClient;
    
    console.log('🔗 Connected to PostgreSQL (nexusmedia)... checking & initializing tables...');

    // 1. Studios Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS studios (
        id VARCHAR(100) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(100) DEFAULT 'Production House',
        logo_url TEXT,
        description TEXT,
        country VARCHAR(100) DEFAULT 'International',
        founded_year INT DEFAULT 2020,
        models_count INT DEFAULT 0,
        videos_count INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Models Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS models (
        id VARCHAR(100) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'Actress',
        birth_year INT DEFAULT 2000,
        nationality VARCHAR(100) DEFAULT 'Thailand',
        studio_id VARCHAR(100) REFERENCES studios(id) ON DELETE SET NULL,
        bio TEXT,
        avatar_url TEXT,
        banner_url TEXT,
        rating NUMERIC(3, 2) DEFAULT 4.90,
        tags JSONB DEFAULT '[]'::jsonb,
        views_count INT DEFAULT 1000,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Photos Table (foreign key to models)
    await client.query(`
      CREATE TABLE IF NOT EXISTS photos (
        id VARCHAR(100) PRIMARY KEY,
        url TEXT NOT NULL,
        description TEXT,
        model_id VARCHAR(100) NOT NULL REFERENCES models(id) ON DELETE CASCADE,
        aspect_ratio VARCHAR(50) DEFAULT 'portrait',
        likes INT DEFAULT 120,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Videos Table (foreign keys to models and studios)
    await client.query(`
      CREATE TABLE IF NOT EXISTS videos (
        id VARCHAR(100) PRIMARY KEY,
        code VARCHAR(100),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        thumbnail_url TEXT,
        video_type VARCHAR(50) DEFAULT 'IF',
        url TEXT NOT NULL,
        duration VARCHAR(50) DEFAULT '15:00',
        year INT DEFAULT 2025,
        resolution VARCHAR(50) DEFAULT '4K Ultra HD',
        model_id VARCHAR(100) REFERENCES models(id) ON DELETE CASCADE,
        studio_id VARCHAR(100) REFERENCES studios(id) ON DELETE SET NULL,
        views INT DEFAULT 250,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5. Social Links Table (foreign key to models)
    await client.query(`
      CREATE TABLE IF NOT EXISTS social_links (
        id VARCHAR(100) PRIMARY KEY,
        model_id VARCHAR(100) NOT NULL REFERENCES models(id) ON DELETE CASCADE,
        platform VARCHAR(50) NOT NULL DEFAULT 'custom',
        label VARCHAR(100) NOT NULL,
        url TEXT NOT NULL,
        custom_icon TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6. Video Blobs Table (binary video storage + extracted cover thumbnails in PostgreSQL)
    await client.query(`
      CREATE TABLE IF NOT EXISTS video_blobs (
        id VARCHAR(100) PRIMARY KEY,
        file_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(100) NOT NULL DEFAULT 'video/mp4',
        size_bytes INT NOT NULL,
        data BYTEA NOT NULL,
        cover_data TEXT,
        duration VARCHAR(50),
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6b. Photo Blobs Table (binary image storage in PostgreSQL)
    await client.query(`
      CREATE TABLE IF NOT EXISTS photo_blobs (
        id VARCHAR(100) PRIMARY KEY,
        file_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(100) NOT NULL DEFAULT 'image/jpeg',
        size_bytes INT NOT NULL,
        data BYTEA NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7. Project Upload Files Table (persists /uploads/* files across server/container restarts)
    await client.query(`
      CREATE TABLE IF NOT EXISTS project_upload_files (
        relative_path TEXT PRIMARY KEY,
        mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
        size_bytes BIGINT NOT NULL DEFAULT 0,
        data BYTEA NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 8. Settings Table (application & vault PINs and preferences)
    await client.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key VARCHAR(100) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await client.query(`ALTER TABLE settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;`);

    await client.query(`
      INSERT INTO settings (key, value)
      VALUES
        ('app_pin', '1234'),
        ('vault_pin', '5678'),
        ('lock_timeout_minutes', '30')
      ON CONFLICT (key) DO NOTHING;
    `);

    // Add is_vaulted and is_favorite columns to models, photos, and videos if missing
    await client.query(`ALTER TABLE models ADD COLUMN IF NOT EXISTS is_vaulted BOOLEAN DEFAULT false;`);
    await client.query(`ALTER TABLE models ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT false;`);
    await client.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS is_vaulted BOOLEAN DEFAULT false;`);
    await client.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT false;`);
    await client.query(`ALTER TABLE videos ADD COLUMN IF NOT EXISTS is_vaulted BOOLEAN DEFAULT false;`);
    await client.query(`ALTER TABLE videos ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT false;`);

    // Create indexes for fast joins
    await client.query(`CREATE INDEX IF NOT EXISTS idx_photos_model_id ON photos(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_videos_model_id ON videos(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_videos_studio_id ON videos(studio_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_social_links_model_id ON social_links(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_models_studio_id ON models(studio_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_video_blobs_created_at ON video_blobs(created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_photo_blobs_created_at ON photo_blobs(created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_project_upload_files_updated ON project_upload_files(updated_at DESC);`);

    console.log('✅ PostgreSQL tables & indexes verified successfully.');
  } catch (err: any) {
    mockMode = true;
    console.warn(`[AI Studio] PostgreSQL unavailable (${err?.message || 'connection failed'}) — using in-memory catalog store`);
  } finally {
    client?.release();
  }
}
