// server/index.ts
import express from "express";
import cors from "cors";
import dotenv2 from "dotenv";
import path from "path";
import fs from "fs";
import { exec } from "child_process";

// server/db.ts
import pg from "pg";
import dotenv from "dotenv";
dotenv.config();
var { Pool } = pg;
var pool = new Pool({
  host: process.env.PG_HOST || "localhost",
  port: Number(process.env.PG_PORT) || 5432,
  user: process.env.PG_USER || "postgres",
  password: process.env.PG_PASSWORD || "p@StgRe$$",
  database: process.env.PG_DATABASE || "nexusmedia",
  max: 20,
  idleTimeoutMillis: 3e4,
  connectionTimeoutMillis: 5e3
});
pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client", err);
});
async function initDatabase() {
  const client = await pool.connect();
  try {
    console.log("\u{1F517} Connected to PostgreSQL (nexusmedia)... checking & initializing tables...");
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
    await client.query(`CREATE INDEX IF NOT EXISTS idx_photos_model_id ON photos(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_videos_model_id ON videos(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_videos_studio_id ON videos(studio_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_social_links_model_id ON social_links(model_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_models_studio_id ON models(studio_id);`);
    console.log("\u2705 PostgreSQL tables & indexes verified successfully.");
  } finally {
    client.release();
  }
}

// server/orm.ts
var StudioRepository = class {
  static async findAll() {
    const res = await pool.query(`
      SELECT 
        s.id,
        s.name,
        s.role,
        s.logo_url as "logoUrl",
        s.description,
        s.country,
        s.founded_year as "foundedYear",
        (SELECT COUNT(*)::int FROM models m WHERE m.studio_id = s.id) as "modelsCount",
        (SELECT COUNT(*)::int FROM videos v WHERE v.studio_id = s.id) as "videosCount",
        s.created_at as "createdAt"
      FROM studios s
      ORDER BY s.name ASC
    `);
    return res.rows;
  }
  static async findById(id) {
    const res = await pool.query(
      `SELECT 
        id, name, role, logo_url as "logoUrl", description, country, 
        founded_year as "foundedYear", models_count as "modelsCount", 
        videos_count as "videosCount", created_at as "createdAt" 
      FROM studios WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }
  static async upsert(studio) {
    const query = `
      INSERT INTO studios (id, name, role, logo_url, description, country, founded_year, models_count, videos_count, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        logo_url = EXCLUDED.logo_url,
        description = EXCLUDED.description,
        country = EXCLUDED.country,
        founded_year = EXCLUDED.founded_year,
        models_count = EXCLUDED.models_count,
        videos_count = EXCLUDED.videos_count,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;
    const values = [
      studio.id,
      studio.name,
      studio.role || "Production House",
      studio.logoUrl || studio.logo_url || "",
      studio.description || "",
      studio.country || "International",
      studio.foundedYear || studio.founded_year || 2020,
      studio.modelsCount || 0,
      studio.videosCount || 0
    ];
    const res = await pool.query(query, values);
    return res.rows[0];
  }
  static async delete(id) {
    const res = await pool.query("DELETE FROM studios WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }
};
var PhotoRepository = class {
  static async findAll() {
    const res = await pool.query(`
      SELECT 
        p.id,
        p.url,
        p.description,
        p.model_id as "modelId",
        m.name as "modelName",
        m.avatar_url as "modelAvatar",
        p.aspect_ratio as "aspectRatio",
        p.likes,
        p.created_at as "createdAt"
      FROM photos p
      LEFT JOIN models m ON p.model_id = m.id
      ORDER BY p.created_at DESC
    `);
    return res.rows;
  }
  static async replaceForModel(modelId, photos, client) {
    const runner = client || pool;
    await runner.query("DELETE FROM photos WHERE model_id = $1", [modelId]);
    if (!photos || photos.length === 0) return;
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (!p.url) continue;
      const photoId = p.id && !p.id.startsWith("temp-") ? p.id : `photo-${modelId}-${i}-${Date.now()}`;
      await runner.query(
        `INSERT INTO photos (id, url, description, model_id, aspect_ratio, likes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
        [
          photoId,
          p.url,
          p.description || "",
          modelId,
          p.aspectRatio || "portrait",
          p.likes || p.likesCount || 120
        ]
      );
    }
  }
};
var VideoRepository = class {
  static async findAll() {
    const res = await pool.query(`
      SELECT 
        v.id,
        v.code,
        v.title,
        v.description,
        v.thumbnail_url as "thumbnailUrl",
        v.video_type as "videoType",
        v.url,
        v.duration,
        v.year,
        v.resolution,
        v.model_id as "modelId",
        v.studio_id as "studioId",
        m.name as "modelName",
        m.avatar_url as "modelAvatar",
        v.views,
        v.created_at as "createdAt"
      FROM videos v
      LEFT JOIN models m ON v.model_id = m.id
      ORDER BY v.created_at DESC
    `);
    return res.rows;
  }
  static async replaceForModel(modelId, studioId, videos, client) {
    const runner = client || pool;
    await runner.query("DELETE FROM videos WHERE model_id = $1", [modelId]);
    if (!videos || videos.length === 0) return;
    for (let i = 0; i < videos.length; i++) {
      const v = videos[i];
      if (!v.url && !v.title) continue;
      const videoId = v.id && !v.id.startsWith("temp-") ? v.id : `vid-${modelId}-${i}-${Date.now()}`;
      let cleanUrl = (v.url || "").trim().replace(/^["']+|["']+$/g, "").trim();
      if (/^[a-zA-Z][\\/][^:]/.test(cleanUrl)) {
        cleanUrl = cleanUrl[0] + ":\\" + cleanUrl.slice(2);
      }
      const isLocal = /^[a-zA-Z]:[\\/]/.test(cleanUrl) || cleanUrl.includes("\\") || cleanUrl.startsWith("/api/video") || cleanUrl.startsWith("/uploads/");
      const videoType = v.videoType || v.video_type || (isLocal ? "Local PC" : "IF");
      await runner.query(
        `INSERT INTO videos (id, code, title, description, thumbnail_url, video_type, url, duration, year, resolution, model_id, studio_id, views, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)`,
        [
          videoId,
          v.code || `VID-${100 + i}`,
          v.title || "Untitled Video",
          v.description || "",
          v.thumbnailUrl || v.thumbnail_url || v.profileUrl || "",
          videoType,
          cleanUrl,
          typeof v.duration === "number" ? `${v.duration}:00` : v.duration || "15:00",
          Number(v.year) || (/* @__PURE__ */ new Date()).getFullYear(),
          v.resolution || "4K Ultra HD",
          modelId,
          studioId || v.studioId || null,
          v.views || v.viewsCount || 250
        ]
      );
    }
  }
};
var SocialLinkRepository = class {
  static async replaceForModel(modelId, links, client) {
    const runner = client || pool;
    await runner.query("DELETE FROM social_links WHERE model_id = $1", [modelId]);
    if (!links || links.length === 0) return;
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      if (!l.url) continue;
      const linkId = l.id && !l.id.startsWith("temp-") ? l.id : `soc-${modelId}-${i}-${Date.now()}`;
      await runner.query(
        `INSERT INTO social_links (id, model_id, platform, label, url, custom_icon, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
        [
          linkId,
          modelId,
          l.platform || "custom",
          l.label || "Link",
          l.url,
          l.customIcon || l.custom_icon || ""
        ]
      );
    }
  }
};
var ModelRepository = class {
  /**
   * Fetch all models joined with their child photos, videos, social links, and studio
   */
  static async findAll() {
    const modelsRes = await pool.query(`
      SELECT 
        m.id,
        m.name,
        m.role,
        m.birth_year as "birthYear",
        m.nationality,
        m.studio_id as "studioId",
        m.bio,
        m.avatar_url as "avatarUrl",
        m.banner_url as "bannerUrl",
        m.rating::float as "rating",
        m.tags,
        m.views_count as "viewsCount",
        m.created_at as "createdAt",
        m.updated_at as "updatedAt",
        s.name as "studioName"
      FROM models m
      LEFT JOIN studios s ON m.studio_id = s.id
      ORDER BY m.updated_at DESC
    `);
    if (modelsRes.rows.length === 0) return [];
    const [photosRes, videosRes, socialsRes] = await Promise.all([
      pool.query(`SELECT id, url, description, model_id as "modelId", aspect_ratio as "aspectRatio", likes, created_at as "createdAt" FROM photos ORDER BY created_at ASC`),
      pool.query(`SELECT id, code, title, description, thumbnail_url as "thumbnailUrl", video_type as "videoType", url, duration, year, resolution, model_id as "modelId", studio_id as "studioId", views, created_at as "createdAt" FROM videos ORDER BY created_at ASC`),
      pool.query(`SELECT id, model_id as "modelId", platform, label, url, custom_icon as "customIcon", created_at as "createdAt" FROM social_links ORDER BY created_at ASC`)
    ]);
    const photosByModel = {};
    photosRes.rows.forEach((p) => {
      if (!photosByModel[p.modelId]) photosByModel[p.modelId] = [];
      photosByModel[p.modelId].push(p);
    });
    const videosByModel = {};
    videosRes.rows.forEach((v) => {
      if (!videosByModel[v.modelId]) videosByModel[v.modelId] = [];
      videosByModel[v.modelId].push(v);
    });
    const socialsByModel = {};
    socialsRes.rows.forEach((s) => {
      if (!socialsByModel[s.modelId]) socialsByModel[s.modelId] = [];
      socialsByModel[s.modelId].push(s);
    });
    return modelsRes.rows.map((m) => {
      const modelPhotos = photosByModel[m.id] || [];
      const modelVideos = videosByModel[m.id] || [];
      const modelSocials = socialsByModel[m.id] || [];
      modelPhotos.forEach((p) => {
        p.modelName = m.name;
        p.modelAvatar = m.avatarUrl;
      });
      modelVideos.forEach((v) => {
        v.modelName = m.name;
        v.modelAvatar = m.avatarUrl;
      });
      return {
        ...m,
        tags: Array.isArray(m.tags) ? m.tags : typeof m.tags === "string" ? JSON.parse(m.tags) : [m.nationality || "Model", m.role || "Actress"],
        photos: modelPhotos,
        videos: modelVideos,
        socialLinks: modelSocials
      };
    });
  }
  /**
   * Find single model by ID
   */
  static async findById(id) {
    const modelRes = await pool.query(
      `SELECT 
        m.id, m.name, m.role, m.birth_year as "birthYear", m.nationality, 
        m.studio_id as "studioId", m.bio, m.avatar_url as "avatarUrl", 
        m.banner_url as "bannerUrl", m.rating::float as "rating", m.tags, 
        m.views_count as "viewsCount", m.created_at as "createdAt", m.updated_at as "updatedAt"
      FROM models m WHERE m.id = $1`,
      [id]
    );
    if (modelRes.rows.length === 0) return null;
    const m = modelRes.rows[0];
    const [photosRes, videosRes, socialsRes] = await Promise.all([
      pool.query(`SELECT id, url, description, model_id as "modelId", aspect_ratio as "aspectRatio", likes, created_at as "createdAt" FROM photos WHERE model_id = $1`, [id]),
      pool.query(`SELECT id, code, title, description, thumbnail_url as "thumbnailUrl", video_type as "videoType", url, duration, year, resolution, model_id as "modelId", studio_id as "studioId", views, created_at as "createdAt" FROM videos WHERE model_id = $1`, [id]),
      pool.query(`SELECT id, model_id as "modelId", platform, label, url, custom_icon as "customIcon", created_at as "createdAt" FROM social_links WHERE model_id = $1`, [id])
    ]);
    return {
      ...m,
      tags: Array.isArray(m.tags) ? m.tags : typeof m.tags === "string" ? JSON.parse(m.tags) : [],
      photos: photosRes.rows.map((p) => ({ ...p, modelName: m.name, modelAvatar: m.avatarUrl })),
      videos: videosRes.rows.map((v) => ({ ...v, modelName: m.name, modelAvatar: m.avatarUrl })),
      socialLinks: socialsRes.rows
    };
  }
  /**
   * Atomic transactional save/update of model and its associated tables
   */
  static async saveOrUpdate(modelData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const modelId = modelData.id || `model-${Date.now()}`;
      const name = modelData.name || "New Performer";
      const role = modelData.role || "Actress";
      const birthYear = modelData.birthYear ? Number(modelData.birthYear) : 2e3;
      const nationality = modelData.nationality || "Thailand";
      const studioId = modelData.studioId || null;
      const bio = modelData.bio || modelData.description || "";
      const avatarUrl = modelData.avatarUrl || modelData.ActorsProfile || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80";
      const bannerUrl = modelData.bannerUrl || "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80";
      const rating = Number(modelData.rating) || 4.9;
      const tags = JSON.stringify(modelData.tags || [nationality, role]);
      const viewsCount = Number(modelData.viewsCount) || 1e3;
      await client.query(
        `INSERT INTO models (id, name, role, birth_year, nationality, studio_id, bio, avatar_url, banner_url, rating, tags, views_count, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           birth_year = EXCLUDED.birth_year,
           nationality = EXCLUDED.nationality,
           studio_id = EXCLUDED.studio_id,
           bio = EXCLUDED.bio,
           avatar_url = EXCLUDED.avatar_url,
           banner_url = EXCLUDED.banner_url,
           rating = EXCLUDED.rating,
           tags = EXCLUDED.tags,
           views_count = EXCLUDED.views_count,
           updated_at = CURRENT_TIMESTAMP;`,
        [modelId, name, role, birthYear, nationality, studioId, bio, avatarUrl, bannerUrl, rating, tags, viewsCount]
      );
      if (modelData.photos) {
        await PhotoRepository.replaceForModel(modelId, modelData.photos, client);
      }
      if (modelData.videos) {
        await VideoRepository.replaceForModel(modelId, studioId, modelData.videos, client);
      }
      if (modelData.socialLinks) {
        await SocialLinkRepository.replaceForModel(modelId, modelData.socialLinks, client);
      }
      await client.query("COMMIT");
      const saved = await this.findById(modelId);
      return saved;
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error saving model to PostgreSQL:", err);
      throw err;
    } finally {
      client.release();
    }
  }
  /**
   * Delete model and all related rows
   */
  static async delete(id) {
    const res = await pool.query("DELETE FROM models WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }
};

// src/data/mockData.ts
var INITIAL_STUDIOS = [
  {
    id: "studio-1",
    name: "Universal Studios",
    role: "Production House",
    description: "Famous for its global theme parks, iconic franchises, and top-tier cinematic productions.",
    logoUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&auto=format&fit=crop&q=80",
    country: "United States",
    foundedYear: 1912,
    modelsCount: 8,
    videosCount: 24,
    createdAt: "2023-01-15"
  },
  {
    id: "studio-2",
    name: "Warner Bros.",
    role: "Entertainment Studio",
    description: "A global entertainment powerhouse in the film industry, television, and digital streaming.",
    logoUrl: "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400&auto=format&fit=crop&q=80",
    country: "United States",
    foundedYear: 1923,
    modelsCount: 6,
    videosCount: 18,
    createdAt: "2023-02-10"
  },
  {
    id: "studio-3",
    name: "Paramount Pictures",
    role: "Film Distributor & Studio",
    description: "Known for its iconic mountain logo, historic releases, and award-winning international talent.",
    logoUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&auto=format&fit=crop&q=80",
    country: "United States",
    foundedYear: 1912,
    modelsCount: 5,
    videosCount: 14,
    createdAt: "2023-03-01"
  },
  {
    id: "studio-4",
    name: "Pixar Animation Studios",
    role: "Creative Studio",
    description: "Renowned for computer-animated feature films, heart-warming stories, and visual innovations.",
    logoUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400&auto=format&fit=crop&q=80",
    country: "United States",
    foundedYear: 1986,
    modelsCount: 4,
    videosCount: 12,
    createdAt: "2023-03-20"
  },
  {
    id: "studio-5",
    name: "Marvel Studios",
    role: "Cinematic Universe",
    description: "Specializes in superhero action films, blockbuster productions, and high-budget visual effects.",
    logoUrl: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=400&auto=format&fit=crop&q=80",
    country: "United States",
    foundedYear: 1993,
    modelsCount: 7,
    videosCount: 28,
    createdAt: "2023-04-05"
  },
  {
    id: "studio-6",
    name: "Tokyo Vision Arts",
    role: "Talent & Media Agency",
    description: "Premier East Asian digital studio specializing in fashion modeling, pop culture, and cinematography.",
    logoUrl: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=400&auto=format&fit=crop&q=80",
    country: "Japan",
    foundedYear: 2015,
    modelsCount: 9,
    videosCount: 32,
    createdAt: "2023-05-12"
  }
];
var INITIAL_MODELS = [
  {
    id: "model-1",
    name: "Muaymyb",
    role: "Actress",
    birthYear: 1990,
    nationality: "British",
    studioId: "studio-1",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80",
    bio: "Renowned British actress with over a decade of experience in cinematic features, brand ambassadorship, and theatrical performances.",
    rating: 4.9,
    tags: ["Cinematic", "Fashion", "Drama", "Commercial"],
    viewsCount: 48200,
    photos: [
      {
        id: "photo-101",
        url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
        description: "Portrait studio shoot with soft ambient lighting",
        modelId: "model-1",
        aspectRatio: "portrait",
        likes: 1240,
        createdAt: "2024-01-10"
      },
      {
        id: "photo-102",
        url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80",
        description: "Outdoor fashion session in central London",
        modelId: "model-1",
        aspectRatio: "portrait",
        likes: 890,
        createdAt: "2024-02-14"
      },
      {
        id: "photo-103",
        url: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80",
        description: "Golden hour sunset rooftop capture",
        modelId: "model-1",
        aspectRatio: "portrait",
        likes: 1540,
        createdAt: "2024-03-02"
      },
      {
        id: "photo-104",
        url: "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80",
        description: "Studio vintage noir collection",
        modelId: "model-1",
        aspectRatio: "portrait",
        likes: 920,
        createdAt: "2024-04-18"
      }
    ],
    videos: [
      {
        id: "vid-101",
        title: "Yukii199 \u2022 Episode 1 Special Feature",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&auto=format&fit=crop&q=80",
        duration: "15:20",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-1",
        modelName: "Muaymyb",
        modelAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
        views: 32e3,
        createdAt: "2024-05-10"
      },
      {
        id: "vid-102",
        title: "Yukii199 \u2022 Behind the Scenes Vol. 2",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&auto=format&fit=crop&q=80",
        duration: "22:45",
        year: 2023,
        resolution: "1080p",
        modelId: "model-1",
        modelName: "Muaymyb",
        modelAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
        views: 18400,
        createdAt: "2023-11-20"
      }
    ]
  },
  {
    id: "model-2",
    name: "Melanie Marie",
    role: "Actress",
    birthYear: 2e3,
    nationality: "American",
    studioId: "studio-2",
    avatarUrl: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200&auto=format&fit=crop&q=80",
    bio: "Rising star based in Los Angeles specializing in modern drama, commercial media campaigns, and web series.",
    rating: 4.8,
    tags: ["Drama", "Modeling", "Los Angeles"],
    viewsCount: 65100,
    photos: [
      {
        id: "photo-201",
        url: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80",
        description: "Vibrant studio portrait series",
        modelId: "model-2",
        aspectRatio: "portrait",
        likes: 2100,
        createdAt: "2024-02-18"
      },
      {
        id: "photo-202",
        url: "https://images.unsplash.com/photo-1503185912284-5271ff81b9a8?w=800&auto=format&fit=crop&q=80",
        description: "Urban street aesthetic shoot",
        modelId: "model-2",
        aspectRatio: "portrait",
        likes: 1830,
        createdAt: "2024-03-22"
      }
    ],
    videos: [
      {
        id: "vid-201",
        title: "Peter Rabbit's Helping Heroes: A Story of Friendship and Kindness",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?w=800&auto=format&fit=crop&q=80",
        duration: "16:09",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-2",
        modelName: "Melanie Marie",
        modelAvatar: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=200&auto=format&fit=crop&q=80",
        views: 89e3,
        createdAt: "2024-04-12"
      }
    ]
  },
  {
    id: "model-3",
    name: "Maeylin Lin",
    role: "Actor",
    birthYear: 1985,
    nationality: "Thailand",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1200&auto=format&fit=crop&q=80",
    bio: "Experienced Bangkok-based character actor and martial arts performer featured in numerous regional films and television dramas.",
    rating: 4.7,
    tags: ["Action", "Martial Arts", "Drama"],
    viewsCount: 34100,
    photos: [
      {
        id: "photo-301",
        url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
        description: "Editorial male fashion shoot in Bangkok",
        modelId: "model-3",
        aspectRatio: "portrait",
        likes: 950,
        createdAt: "2024-01-05"
      },
      {
        id: "photo-302",
        url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80",
        description: "Cinematic lighting studio portfolio",
        modelId: "model-3",
        aspectRatio: "portrait",
        likes: 1200,
        createdAt: "2024-02-12"
      }
    ],
    videos: [
      {
        id: "vid-301",
        title: "Exploring Space & High Horizons \u2022 Full Feature",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80",
        duration: "28:15",
        year: 2023,
        resolution: "4K Ultra HD",
        modelId: "model-3",
        modelName: "Maeylin Lin",
        modelAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
        views: 45e3,
        createdAt: "2023-12-05"
      }
    ]
  },
  {
    id: "model-4",
    name: "Ai Xi",
    role: "Actress",
    birthYear: 2e3,
    nationality: "China",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=1200&auto=format&fit=crop&q=80",
    bio: "Beijing Academy graduate known for expressive acting, traditional costume dramas, and international fashion galas.",
    rating: 4.95,
    tags: ["Fashion", "East Asia", "High Glamour"],
    viewsCount: 92400,
    photos: [
      {
        id: "photo-401",
        url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80",
        description: "Elegance series in Shanghai",
        modelId: "model-4",
        aspectRatio: "portrait",
        likes: 3100,
        createdAt: "2024-03-01"
      },
      {
        id: "photo-402",
        url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80",
        description: "Vogue runway showcase",
        modelId: "model-4",
        aspectRatio: "portrait",
        likes: 2700,
        createdAt: "2024-04-09"
      }
    ],
    videos: [
      {
        id: "vid-401",
        title: "Bewtifull Moments: Season One Exclusive Showcase",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&auto=format&fit=crop&q=80",
        duration: "19:40",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-4",
        modelName: "Ai Xi",
        modelAvatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80",
        views: 78e3,
        createdAt: "2024-05-18"
      }
    ]
  },
  {
    id: "model-5",
    name: "Nao Satsuki",
    role: "Actress",
    birthYear: 2002,
    nationality: "Japan",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop&q=80",
    bio: "Tokyo-based actress and gravure fashion model with prominent appearances across major Japanese magazines and web media.",
    rating: 4.9,
    tags: ["Tokyo", "Gravure", "Media Star"],
    viewsCount: 88500,
    photos: [
      {
        id: "photo-501",
        url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80",
        description: "Spring cherry blossom portrait shoot",
        modelId: "model-5",
        aspectRatio: "portrait",
        likes: 2400,
        createdAt: "2024-03-25"
      },
      {
        id: "photo-502",
        url: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80",
        description: "Shibuya neon aesthetic session",
        modelId: "model-5",
        aspectRatio: "portrait",
        likes: 1980,
        createdAt: "2024-04-02"
      }
    ],
    videos: [
      {
        id: "vid-501",
        title: "CocoPie Memories \u2022 Summer Vacation in Okinawa",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80",
        duration: "24:10",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-5",
        modelName: "Nao Satsuki",
        modelAvatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80",
        views: 64e3,
        createdAt: "2024-06-01"
      }
    ]
  },
  {
    id: "model-6",
    name: "Julia Cookie",
    role: "Actor",
    birthYear: 2e3,
    nationality: "Japan",
    studioId: "studio-3",
    avatarUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&auto=format&fit=crop&q=80",
    bio: "Dynamic live streamer, gaming personality, and film actor renowned for quirky humor, cosplay productions, and voice-acting roles.",
    rating: 4.65,
    tags: ["Gaming", "Cosplay", "Actor"],
    viewsCount: 42100,
    photos: [
      {
        id: "photo-601",
        url: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80",
        description: "Gaming studio creator portrait",
        modelId: "model-6",
        aspectRatio: "portrait",
        likes: 1450,
        createdAt: "2024-02-11"
      }
    ],
    videos: [
      {
        id: "vid-601",
        title: "Space Odyssey: Exploring the Unknown Cosmos",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80",
        duration: "12:15",
        year: 2023,
        resolution: "1080p",
        modelId: "model-6",
        modelName: "Julia Cookie",
        modelAvatar: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=200&auto=format&fit=crop&q=80",
        views: 29e3,
        createdAt: "2023-10-15"
      }
    ]
  },
  {
    id: "model-7",
    name: "Miho Ichik",
    role: "Actor",
    birthYear: 1985,
    nationality: "American",
    studioId: "studio-1",
    avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1200&auto=format&fit=crop&q=80",
    bio: "Seasoned actor with extensive theatrical training, independent cinema credits, and voice performance achievements.",
    rating: 4.82,
    tags: ["Method Acting", "Indie Cinema", "Drama"],
    viewsCount: 39e3,
    photos: [
      {
        id: "photo-701",
        url: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80",
        description: "Classic Broadway character portrait",
        modelId: "model-7",
        aspectRatio: "portrait",
        likes: 1100,
        createdAt: "2024-01-28"
      }
    ],
    videos: [
      {
        id: "vid-701",
        title: "The Silent Stage \u2022 Award Winning Short Film",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop&q=80",
        duration: "18:02",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-7",
        modelName: "Miho Ichik",
        modelAvatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=200&auto=format&fit=crop&q=80",
        views: 21500,
        createdAt: "2024-04-05"
      }
    ]
  },
  {
    id: "model-8",
    name: "Alecia Fox",
    role: "Actor",
    birthYear: 1998,
    nationality: "Russia",
    studioId: "studio-5",
    avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1200&auto=format&fit=crop&q=80",
    bio: "Stunt performer and action star with high endurance martial arts training and blockbuster movie appearances.",
    rating: 4.88,
    tags: ["Action", "Stunts", "Combat"],
    viewsCount: 54e3,
    photos: [
      {
        id: "photo-801",
        url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80",
        description: "Action scene photo shoot",
        modelId: "model-8",
        aspectRatio: "portrait",
        likes: 1600,
        createdAt: "2024-03-14"
      }
    ],
    videos: []
  },
  {
    id: "model-9",
    name: "Xin Yuri",
    role: "Actress",
    birthYear: 2001,
    nationality: "China",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&auto=format&fit=crop&q=80",
    bio: "Charming talent recognized across Asian fashion runways, drama serials, and lifestyle documentaries.",
    rating: 4.91,
    tags: ["Fashion", "Runway", "Drama"],
    viewsCount: 71e3,
    photos: [
      {
        id: "photo-901",
        url: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80",
        description: "Silk and chiffon studio composition",
        modelId: "model-9",
        aspectRatio: "portrait",
        likes: 2800,
        createdAt: "2024-02-20"
      }
    ],
    videos: []
  },
  {
    id: "model-10",
    name: "Sakura Soh",
    role: "Actress",
    birthYear: 2e3,
    nationality: "Japan",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=1200&auto=format&fit=crop&q=80",
    bio: "Iconic model and music video actress with a massive social following across East Asia and North America.",
    rating: 4.97,
    tags: ["Music Videos", "Glamour", "Influencer"],
    viewsCount: 11e4,
    photos: [
      {
        id: "photo-1001",
        url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
        description: "Kyoto traditional modern fusion portrait",
        modelId: "model-10",
        aspectRatio: "portrait",
        likes: 4200,
        createdAt: "2024-04-10"
      }
    ],
    videos: []
  },
  {
    id: "model-11",
    name: "Saizneko",
    role: "Actor",
    birthYear: 2e3,
    nationality: "China",
    studioId: "studio-2",
    avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80",
    bio: "Contemporary film actor with deep focus on dramatic cinema and international co-productions.",
    rating: 4.75,
    tags: ["Cinema", "Dramatic Arts"],
    viewsCount: 31e3,
    photos: [],
    videos: []
  },
  {
    id: "model-12",
    name: "Shinaryen",
    role: "Actor",
    birthYear: 2002,
    nationality: "Spanish",
    studioId: "studio-4",
    avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1200&auto=format&fit=crop&q=80",
    bio: "Madrid-born actor and voice artist with charismatic presence in contemporary European film and streaming titles.",
    rating: 4.83,
    tags: ["Spanish Cinema", "Voice Acting"],
    viewsCount: 46e3,
    photos: [],
    videos: []
  },
  {
    id: "model-13",
    name: "Elina Lizz",
    role: "Actor",
    birthYear: 2002,
    nationality: "Russia",
    studioId: "studio-5",
    avatarUrl: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=1200&auto=format&fit=crop&q=80",
    bio: "High-fashion model turned cinema actress with striking stage charisma and editorial excellence.",
    rating: 4.89,
    tags: ["Runway", "Cinema", "International"],
    viewsCount: 52e3,
    photos: [],
    videos: []
  },
  {
    id: "model-14",
    name: "CocoPie",
    role: "Actress",
    birthYear: 2e3,
    nationality: "Korean",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200&auto=format&fit=crop&q=80",
    bio: "Seoul-based digital entertainer, K-drama star, and brand ambassador for luxury Asian skincare and apparel brands.",
    rating: 4.96,
    tags: ["K-Drama", "Luxury", "Seoul"],
    viewsCount: 135e3,
    photos: [],
    videos: []
  },
  {
    id: "model-15",
    name: "highsstn",
    role: "Actor",
    birthYear: 1985,
    nationality: "Thailand",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80",
    bio: "Senior Thai dramatic actor recognized for critically acclaimed indie cinema and regional theatrical triumphs.",
    rating: 4.78,
    tags: ["Indie Drama", "Bangkok"],
    viewsCount: 28e3,
    photos: [],
    videos: []
  },
  {
    id: "model-16",
    name: "Shawty Lanna",
    role: "Actor",
    birthYear: 2002,
    nationality: "Spanish",
    studioId: "studio-3",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&auto=format&fit=crop&q=80",
    bio: "Up-and-coming Barcelona theatrical artist and screen actor with distinctive presence in youth dramas.",
    rating: 4.81,
    tags: ["Theatrical", "Youth Drama"],
    viewsCount: 39500,
    photos: [],
    videos: []
  },
  {
    id: "model-17",
    name: "PDsexlover",
    role: "Actress",
    birthYear: 2e3,
    nationality: "Thailand",
    studioId: "studio-6",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80",
    bio: "Celebrated content creator and digital model with exclusive photo sets, video series, and international fan community.",
    rating: 4.98,
    tags: ["Exclusive Sets", "Digital Model", "Creator"],
    viewsCount: 18e4,
    photos: [
      {
        id: "photo-1701",
        url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
        description: "Chic bedroom mirror aesthetic series",
        modelId: "model-17",
        aspectRatio: "portrait",
        likes: 6400,
        createdAt: "2024-05-12"
      },
      {
        id: "photo-1702",
        url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80",
        description: "Sunlight morning balcony set",
        modelId: "model-17",
        aspectRatio: "portrait",
        likes: 5800,
        createdAt: "2024-05-18"
      },
      {
        id: "photo-1703",
        url: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80",
        description: "Glamour studio night showcase",
        modelId: "model-17",
        aspectRatio: "portrait",
        likes: 7100,
        createdAt: "2024-05-25"
      }
    ],
    videos: [
      {
        id: "vid-1701",
        title: "Exclusive Bangkok Diaries \u2022 Episode 1",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
        duration: "18:45",
        year: 2024,
        resolution: "4K Ultra HD",
        modelId: "model-17",
        modelName: "PDsexlover",
        modelAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
        views: 12e4,
        createdAt: "2024-05-20"
      }
    ]
  }
];

// server/index.ts
dotenv2.config();
var getPort = () => {
  const portArg = process.argv.find((arg) => arg.startsWith("--port="));
  if (portArg) return Number(portArg.split("=")[1]);
  const portIndex = process.argv.indexOf("--port");
  if (portIndex !== -1 && process.argv[portIndex + 1]) return Number(process.argv[portIndex + 1]);
  return Number(process.env.PORT) || 3001;
};
var PORT = getPort();
var app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
var uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/uploads", express.static(uploadsDir));
function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".m3u8":
      return "application/vnd.apple.mpegurl";
    case ".m3u":
      return "application/x-mpegURL";
    case ".mp4":
    case ".m4v":
      return "video/mp4";
    case ".webm":
      return "video/webm";
    case ".ogg":
    case ".ogv":
      return "video/ogg";
    case ".mov":
      return "video/quicktime";
    case ".mkv":
      return "video/x-matroska";
    case ".avi":
      return "video/x-msvideo";
    case ".ts":
      return "video/mp2t";
    case ".flv":
      return "video/x-flv";
    case ".wmv":
      return "video/x-ms-wmv";
    case ".3gp":
      return "video/3gpp";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".svg":
      return "image/svg+xml";
    default:
      return "video/mp4";
  }
}
function normalizeFileName(s) {
  return s.normalize("NFC").replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D-]/g, "-").replace(/["'“”‘’]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findFuzzyMatch(filePath) {
  try {
    const dir = path.dirname(filePath);
    const base = path.basename(filePath);
    if (!fs.existsSync(dir)) return null;
    const targetNorm = normalizeFileName(base);
    const files = fs.readdirSync(dir);
    for (const f of files) {
      if (normalizeFileName(f) === targetNorm) {
        return path.join(dir, f);
      }
    }
  } catch {
  }
  return null;
}
function resolveLocalPath(inputPath) {
  if (!inputPath) return null;
  let cleaned = inputPath.trim().replace(/^["']+|["']+$/g, "").trim();
  if (cleaned.startsWith("file:///")) {
    cleaned = cleaned.slice(8);
  } else if (cleaned.startsWith("file://")) {
    cleaned = cleaned.slice(7);
  }
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
  }
  cleaned = cleaned.replace(/^["']+|["']+$/g, "").trim();
  if (/^[a-zA-Z][\\/][^:]/.test(cleaned)) {
    cleaned = cleaned[0] + ":\\" + cleaned.slice(2);
  }
  if (/^\/[a-zA-Z]:/.test(cleaned)) {
    cleaned = cleaned.slice(1);
  }
  cleaned = path.normalize(cleaned);
  if (fs.existsSync(cleaned)) {
    return cleaned;
  }
  const fuzzy = findFuzzyMatch(cleaned);
  if (fuzzy && fs.existsSync(fuzzy)) {
    return fuzzy;
  }
  const resolved = path.resolve(cleaned);
  if (fs.existsSync(resolved)) {
    return resolved;
  }
  const fuzzyResolved = findFuzzyMatch(resolved);
  if (fuzzyResolved && fs.existsSync(fuzzyResolved)) {
    return fuzzyResolved;
  }
  const cwdResolved = path.resolve(process.cwd(), cleaned);
  if (fs.existsSync(cwdResolved)) {
    return cwdResolved;
  }
  const uploadResolved = path.resolve(uploadsDir, path.basename(cleaned));
  if (fs.existsSync(uploadResolved)) {
    return uploadResolved;
  }
  return cleaned;
}
var handleVideoStreaming = (req, res) => {
  try {
    const rawPath = req.query.path || req.query.videoPath || req.query.file || req.query.url;
    if (!rawPath) {
      return res.status(400).json({ error: "Path parameter is required" });
    }
    const resolvedPath = resolveLocalPath(rawPath);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      console.warn(`[Local Video] File not found at path: ${resolvedPath || rawPath}`);
      return res.status(404).json({
        error: "Video not found",
        path: resolvedPath || rawPath,
        message: "The video file was not found on the local PC disk."
      });
    }
    const stat = fs.statSync(resolvedPath);
    if (stat.isDirectory()) {
      return res.status(400).json({ error: "Specified path is a directory, not a file" });
    }
    if (resolvedPath.endsWith(".m3u8") || resolvedPath.endsWith(".m3u")) {
      const playlistDir = path.dirname(resolvedPath);
      const playlistText = fs.readFileSync(resolvedPath, "utf8");
      const lines = playlistText.split(/\r?\n/);
      const rewrittenLines = lines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
          return line;
        }
        const targetPath = path.join(playlistDir, trimmed);
        return `/api/video?path=${encodeURIComponent(targetPath)}`;
      });
      const body = Buffer.from(rewrittenLines.join("\n"), "utf8");
      res.writeHead(200, {
        "Content-Length": body.length,
        "Content-Type": "application/vnd.apple.mpegurl",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Origin, X-Requested-With, Content-Type, Accept, Range",
        "Cache-Control": "no-cache"
      });
      return res.end(body);
    }
    const fileSize = stat.size;
    const mimeType = getMimeType(resolvedPath);
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start2 = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (start2 >= fileSize || end >= fileSize || start2 > end) {
        res.writeHead(416, {
          "Content-Range": `bytes */${fileSize}`,
          "Access-Control-Allow-Origin": "*"
        });
        return res.end();
      }
      const chunkSize = end - start2 + 1;
      const fileStream = fs.createReadStream(resolvedPath, { start: start2, end });
      res.writeHead(206, {
        "Content-Range": `bytes ${start2}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": mimeType,
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Origin, X-Requested-With, Content-Type, Accept, Range",
        "Cache-Control": "no-cache"
      });
      fileStream.pipe(res);
    } else {
      res.writeHead(200, {
        "Content-Length": fileSize,
        "Content-Type": mimeType,
        "Accept-Ranges": "bytes",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Origin, X-Requested-With, Content-Type, Accept, Range",
        "Cache-Control": "no-cache"
      });
      fs.createReadStream(resolvedPath).pipe(res);
    }
  } catch (err) {
    console.error("[Local Video Streaming Error]", err);
    if (!res.headersSent) {
      return res.status(500).json({ error: err?.message || "Error streaming local file" });
    }
  }
};
app.get("/api/video", handleVideoStreaming);
app.get("/api/media", handleVideoStreaming);
var handleHlsPlaylist = (req, res) => {
  try {
    const rawPath = req.query.path || req.query.videoPath || req.query.file || req.query.url;
    if (!rawPath) {
      return res.status(400).send("#EXTM3U\n#EXT-X-ERROR: Path parameter required");
    }
    const resolvedPath = resolveLocalPath(rawPath);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      return res.status(404).send("#EXTM3U\n#EXT-X-ERROR: File not found");
    }
    const stat = fs.statSync(resolvedPath);
    const targetDuration = 10800;
    const streamUrl = `/api/video?path=${encodeURIComponent(resolvedPath)}`;
    const playlist = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      `#EXT-X-TARGETDURATION:${targetDuration}`,
      "#EXT-X-MEDIA-SEQUENCE:0",
      "#EXT-X-PLAYLIST-TYPE:VOD",
      `#EXTINF:${targetDuration}.0,`,
      streamUrl,
      "#EXT-X-ENDLIST",
      ""
    ].join("\n");
    res.writeHead(200, {
      "Content-Type": "application/vnd.apple.mpegurl",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache"
    });
    return res.end(playlist);
  } catch (err) {
    return res.status(500).send("#EXTM3U\n#EXT-X-ERROR: " + (err?.message || "Internal error"));
  }
};
app.get("/api/video/hls.m3u8", handleHlsPlaylist);
app.get("/api/video/playlist.m3u8", handleHlsPlaylist);
app.get("/api/video/check", (req, res) => {
  try {
    const rawPath = req.query.path || req.query.videoPath;
    if (!rawPath) {
      return res.status(400).json({ exists: false, error: "Path parameter is required" });
    }
    const resolved = resolveLocalPath(rawPath);
    if (!resolved || !fs.existsSync(resolved)) {
      return res.json({ exists: false, path: resolved || rawPath });
    }
    const stat = fs.statSync(resolved);
    const mimeType = getMimeType(resolved);
    const sizeInMB = (stat.size / (1024 * 1024)).toFixed(2);
    return res.json({
      exists: true,
      path: resolved,
      fileName: path.basename(resolved),
      sizeBytes: stat.size,
      sizeFormatted: `${sizeInMB} MB`,
      mimeType,
      isFile: stat.isFile()
    });
  } catch (err) {
    return res.status(500).json({ exists: false, error: err?.message });
  }
});
function pickFileNativeWindows(options) {
  return new Promise((resolve) => {
    let filterStr = "Video Files (*.mp4;*.mkv;*.webm;*.mov;*.avi;*.ts;*.m4v;*.flv;*.wmv)|*.mp4;*.mkv;*.webm;*.mov;*.avi;*.ts;*.m4v;*.flv;*.wmv|All Files (*.*)|*.*";
    if (options.type === "image") {
      filterStr = "Image Files (*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp)|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp|All Files (*.*)|*.*";
    } else if (options.filter) {
      filterStr = options.filter;
    }
    const title = (options.title || "Select Video File from Local PC").replace(/"/g, '`"');
    let initDir = (options.initialDir || "").trim().replace(/^["']+|["']+$/g, "");
    if (initDir && fs.existsSync(initDir)) {
      try {
        const stat = fs.statSync(initDir);
        if (stat.isFile()) {
          initDir = path.dirname(initDir);
        }
      } catch {
      }
    } else {
      initDir = "";
    }
    const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$f = New-Object System.Windows.Forms.OpenFileDialog
$f.Filter = "${filterStr.replace(/"/g, '`"')}"
$f.Title = "${title}"
$init = "${initDir.replace(/\\/g, "\\\\")}"
if ($init -ne "" -and (Test-Path $init)) {
    $f.InitialDirectory = $init
}
$f.ShowHelp = $false
$f.Multiselect = $false
$f.RestoreDirectory = $true
$result = $f.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $f.FileName
}
`;
    const buffer = Buffer.from(psScript, "utf16le");
    const encoded = buffer.toString("base64");
    exec(`powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encoded}`, { encoding: "utf8" }, (err, stdout) => {
      if (err) {
        console.warn("Native file picker error:", err);
        return resolve(null);
      }
      const filePath = stdout.trim();
      resolve(filePath || null);
    });
  });
}
app.all(["/api/video/pick-file", "/api/media/pick-file"], async (req, res) => {
  try {
    const initialDir = req.body?.initialDir || req.query.initialDir || "";
    const title = req.body?.title || req.query.title || "Select Video File from Local PC";
    const type = req.body?.type || req.query.type || "video";
    const selectedPath = await pickFileNativeWindows({ initialDir, title, type });
    if (!selectedPath) {
      return res.json({ success: false, cancelled: true });
    }
    const resolved = resolveLocalPath(selectedPath) || selectedPath;
    let sizeFormatted = "0 MB";
    let sizeBytes = 0;
    let mimeType = getMimeType(resolved);
    if (fs.existsSync(resolved)) {
      const stat = fs.statSync(resolved);
      sizeBytes = stat.size;
      sizeFormatted = `${(stat.size / (1024 * 1024)).toFixed(2)} MB`;
    }
    return res.json({
      success: true,
      filePath: resolved,
      fileName: path.basename(resolved),
      directory: path.dirname(resolved),
      sizeBytes,
      sizeFormatted,
      mimeType
    });
  } catch (err) {
    console.error("Error opening native file picker:", err);
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/video/locate", (req, res) => {
  try {
    const fileName = req.query.name || req.query.fileName;
    const hintDir = req.query.dir || req.query.hintDir || req.query.path;
    if (!fileName) {
      return res.status(400).json({ exists: false, error: "fileName is required" });
    }
    if (hintDir) {
      const cleanDir = hintDir.trim().replace(/^["']+|["']+$/g, "");
      const testPath = path.join(cleanDir, fileName);
      if (fs.existsSync(testPath)) {
        const stat = fs.statSync(testPath);
        return res.json({
          exists: true,
          fullPath: testPath,
          sizeBytes: stat.size,
          sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`
        });
      }
    }
    const uploadPath = path.join(uploadsDir, fileName);
    if (fs.existsSync(uploadPath)) {
      const stat = fs.statSync(uploadPath);
      return res.json({
        exists: true,
        fullPath: uploadPath,
        sizeBytes: stat.size,
        sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`
      });
    }
    return res.json({ exists: false });
  } catch (err) {
    return res.status(500).json({ exists: false, error: err?.message });
  }
});
app.post("/api/upload", (req, res) => {
  try {
    const { fileName, dataUrl, base64 } = req.body;
    if (!fileName || !dataUrl && !base64) {
      return res.status(400).json({ success: false, error: "fileName and file data are required" });
    }
    const rawData = (dataUrl || base64).replace(/^data:[^;]+;base64,/, "");
    const buffer = Buffer.from(rawData, "base64");
    const cleanBase = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const safeName = `${Date.now()}-${cleanBase}`;
    const filePath = path.join(uploadsDir, safeName);
    fs.writeFileSync(filePath, buffer);
    const isVideo = getMimeType(safeName).startsWith("video/");
    return res.json({
      success: true,
      url: isVideo ? `/api/video?path=${encodeURIComponent(filePath)}` : `/uploads/${safeName}`,
      filePath,
      fileName: safeName,
      sizeBytes: buffer.length,
      mimeType: getMimeType(safeName)
    });
  } catch (err) {
    console.error("File upload error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to upload file" });
  }
});
async function seedIfEmpty() {
  try {
    const modelsCountRes = await pool.query("SELECT COUNT(*)::int as count FROM models");
    if (modelsCountRes.rows[0].count === 0) {
      console.log("\u{1F331} Database is empty. Seeding initial catalog from sample data to PostgreSQL...");
      for (const studio of INITIAL_STUDIOS) {
        await StudioRepository.upsert(studio);
      }
      for (const model of INITIAL_MODELS) {
        await ModelRepository.saveOrUpdate(model);
      }
      console.log(`\u2705 Database auto-seeded with ${INITIAL_MODELS.length} models and ${INITIAL_STUDIOS.length} studios.`);
    }
  } catch (err) {
    console.error("Error during initial seed check:", err);
  }
}
app.get("/api/health", async (req, res) => {
  try {
    const [modelsCnt, photosCnt, videosCnt, studiosCnt, socialsCnt] = await Promise.all([
      pool.query("SELECT COUNT(*)::int as count FROM models"),
      pool.query("SELECT COUNT(*)::int as count FROM photos"),
      pool.query("SELECT COUNT(*)::int as count FROM videos"),
      pool.query("SELECT COUNT(*)::int as count FROM studios"),
      pool.query("SELECT COUNT(*)::int as count FROM social_links")
    ]);
    res.json({
      status: "ok",
      engine: "PostgreSQL",
      database: process.env.PG_DATABASE || "nexusmedia",
      host: `${process.env.PG_HOST || "localhost"}:${process.env.PG_PORT || 5432}`,
      stats: {
        models: modelsCnt.rows[0].count,
        photos: photosCnt.rows[0].count,
        videos: videosCnt.rows[0].count,
        studios: studiosCnt.rows[0].count,
        socialLinks: socialsCnt.rows[0].count
      }
    });
  } catch (err) {
    res.status(500).json({ status: "error", message: err?.message || "Database connection error" });
  }
});
app.get("/api/models", async (req, res) => {
  try {
    const models = await ModelRepository.findAll();
    res.json(models);
  } catch (err) {
    console.error("Failed to fetch models:", err);
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/models/:id", async (req, res) => {
  try {
    const model = await ModelRepository.findById(req.params.id);
    if (!model) {
      return res.status(404).json({ error: "Model not found" });
    }
    res.json(model);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/models", async (req, res) => {
  try {
    const saved = await ModelRepository.saveOrUpdate(req.body);
    res.status(201).json({ success: true, model: saved });
  } catch (err) {
    console.error("Failed to create/update model:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});
app.put("/api/models/:id", async (req, res) => {
  try {
    const saved = await ModelRepository.saveOrUpdate({ ...req.body, id: req.params.id });
    res.json({ success: true, model: saved });
  } catch (err) {
    console.error("Failed to update model:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/models/:id", async (req, res) => {
  try {
    const success = await ModelRepository.delete(req.params.id);
    res.json({ success });
  } catch (err) {
    console.error("Failed to delete model:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/videos", async (req, res) => {
  try {
    const videos = await VideoRepository.findAll();
    res.json(videos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/photos", async (req, res) => {
  try {
    const photos = await PhotoRepository.findAll();
    res.json(photos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/studios", async (req, res) => {
  try {
    const studios = await StudioRepository.findAll();
    res.json(studios);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/studios", async (req, res) => {
  try {
    const saved = await StudioRepository.upsert(req.body);
    res.json({ success: true, studio: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/studios/:id", async (req, res) => {
  try {
    const success = await StudioRepository.delete(req.params.id);
    res.json({ success });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/social-links", async (req, res) => {
  try {
    const { modelId, links } = req.body;
    if (!modelId) {
      return res.status(400).json({ error: "modelId is required" });
    }
    await SocialLinkRepository.replaceForModel(modelId, links || []);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/seed", async (req, res) => {
  try {
    const modelsToSeed = req.body?.models || INITIAL_MODELS;
    const studiosToSeed = req.body?.studios || INITIAL_STUDIOS;
    for (const studio of studiosToSeed) {
      await StudioRepository.upsert(studio);
    }
    for (const model of modelsToSeed) {
      await ModelRepository.saveOrUpdate(model);
    }
    res.json({
      success: true,
      message: `Database synchronized with ${modelsToSeed.length} models and ${studiosToSeed.length} studios.`,
      count: modelsToSeed.length
    });
  } catch (err) {
    console.error("Error during manual seed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});
var distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      return next();
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}
async function start() {
  try {
    await initDatabase();
    await seedIfEmpty();
    app.listen(PORT, () => {
      console.log(`\u{1F680} NexusMedia Unified Server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}
start();
