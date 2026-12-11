import { pool, isUsingMockDb } from './db.js';
import pg from 'pg';

export interface StudioRecord {
  id: string;
  name: string;
  role?: string;
  logo_url?: string;
  description?: string;
  country?: string;
  founded_year?: number;
  models_count?: number;
  videos_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ModelRecord {
  id: string;
  name: string;
  role: string;
  birth_year?: number | null;
  nationality?: string;
  studio_id?: string | null;
  bio?: string;
  avatar_url?: string;
  banner_url?: string;
  rating?: number;
  tags?: string[] | any;
  views_count?: number;
  is_vaulted?: boolean;
  is_favorite?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PhotoRecord {
  id: string;
  url: string;
  description?: string | null;
  model_id: string;
  aspect_ratio?: string;
  likes?: number;
  is_vaulted?: boolean;
  is_favorite?: boolean;
  created_at?: string;
}

export interface VideoRecord {
  id: string;
  code?: string;
  title: string;
  description?: string;
  thumbnail_url?: string;
  video_type?: string;
  url: string;
  duration?: string;
  year?: number;
  resolution?: string;
  model_id: string;
  studio_id?: string | null;
  views?: number;
  is_vaulted?: boolean;
  is_favorite?: boolean;
  created_at?: string;
}

export interface SocialLinkRecord {
  id: string;
  model_id: string;
  platform: string;
  label: string;
  url: string;
  custom_icon?: string;
  created_at?: string;
}

// Full Composite Model with relations for frontend
export interface ModelWithRelations {
  id: string;
  name: string;
  role: string;
  birthYear?: number | null;
  nationality?: string;
  studioId?: string | null;
  studio?: any;
  studioName?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  bio?: string;
  rating?: number;
  tags?: string[];
  viewsCount?: number;
  isVaulted?: boolean;
  isFavorite?: boolean;
  createdAt?: string;
  updatedAt?: string;
  photos: any[];
  videos: any[];
  socialLinks?: any[];
}

// In-memory store used automatically when PostgreSQL is offline/unconfigured
const mockStudios = new Map<string, any>();
const mockModels = new Map<string, ModelWithRelations>();

/**
 * ORM Repositories for PostgreSQL (with automatic in-memory fallback)
 */

export class StudioRepository {
  static async findAll(): Promise<any[]> {
    if (isUsingMockDb()) {
      const models = Array.from(mockModels.values());
      return Array.from(mockStudios.values())
        .map((s) => ({
          ...s,
          modelsCount: models.filter((m) => m.studioId === s.id).length || s.modelsCount || 0,
          videosCount:
            models.reduce(
              (acc, m) => acc + (m.videos || []).filter((v) => v.studioId === s.id || m.studioId === s.id).length,
              0
            ) ||
            s.videosCount ||
            0,
        }))
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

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

  static async findById(id: string): Promise<any | null> {
    if (isUsingMockDb()) {
      return mockStudios.get(id) || null;
    }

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

  static async upsert(studio: any): Promise<any> {
    if (isUsingMockDb()) {
      const record = {
        id: studio.id,
        name: studio.name,
        role: studio.role || 'Production House',
        logoUrl: studio.logoUrl || studio.logo_url || '',
        description: studio.description || '',
        country: studio.country || 'International',
        foundedYear: studio.foundedYear || studio.founded_year || 2020,
        modelsCount: studio.modelsCount || 0,
        videosCount: studio.videosCount || 0,
        createdAt: studio.createdAt || new Date().toISOString(),
      };
      mockStudios.set(record.id, record);
      return record;
    }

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
      studio.role || 'Production House',
      studio.logoUrl || studio.logo_url || '',
      studio.description || '',
      studio.country || 'International',
      studio.foundedYear || studio.founded_year || 2020,
      studio.modelsCount || 0,
      studio.videosCount || 0,
    ];
    const res = await pool.query(query, values);
    return res.rows[0];
  }

  static async delete(id: string): Promise<boolean> {
    if (isUsingMockDb()) {
      const existed = mockStudios.delete(id);
      for (const m of mockModels.values()) {
        if (m.studioId === id) {
          m.studioId = null;
          m.studioName = undefined;
        }
      }
      return existed;
    }

    const res = await pool.query('DELETE FROM studios WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }
}

export class PhotoRepository {
  static async findAll(): Promise<any[]> {
    if (isUsingMockDb()) {
      const all: any[] = [];
      for (const m of mockModels.values()) {
        for (const p of m.photos || []) {
          all.push({
            ...p,
            modelId: m.id,
            modelName: m.name,
            modelAvatar: m.avatarUrl,
          });
        }
      }
      return all;
    }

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
        p.is_vaulted as "isVaulted",
        p.is_favorite as "isFavorite",
        p.created_at as "createdAt"
      FROM photos p
      LEFT JOIN models m ON p.model_id = m.id
      ORDER BY p.created_at DESC
    `);
    return res.rows;
  }

  static async replaceForModel(modelId: string, photos: any[], client?: pg.PoolClient): Promise<void> {
    const runner = client || pool;
    // Delete existing photos for model
    await runner.query('DELETE FROM photos WHERE model_id = $1', [modelId]);

    if (!photos || photos.length === 0) return;

    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (!p.url) continue;
      const photoId = p.id && !p.id.startsWith('temp-') ? p.id : `photo-${modelId}-${i}-${Date.now()}`;
      await runner.query(
        `INSERT INTO photos (id, url, description, model_id, aspect_ratio, likes, is_vaulted, is_favorite, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)`,
        [
          photoId,
          p.url,
          p.description || '',
          modelId,
          p.aspectRatio || 'portrait',
          p.likes || p.likesCount || 120,
          Boolean(p.isVaulted),
          Boolean(p.isFavorite),
        ]
      );
    }
  }
}

export class VideoRepository {
  static async findAll(): Promise<any[]> {
    if (isUsingMockDb()) {
      const all: any[] = [];
      for (const m of mockModels.values()) {
        for (const v of m.videos || []) {
          all.push({
            ...v,
            modelId: m.id,
            modelName: m.name,
            modelAvatar: m.avatarUrl,
          });
        }
      }
      return all;
    }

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
        v.is_vaulted as "isVaulted",
        v.is_favorite as "isFavorite",
        v.created_at as "createdAt"
      FROM videos v
      LEFT JOIN models m ON v.model_id = m.id
      ORDER BY v.created_at DESC
    `);
    return res.rows;
  }

  static async replaceForModel(modelId: string, studioId: string | null | undefined, videos: any[], client?: pg.PoolClient): Promise<void> {
    const runner = client || pool;
    // Delete existing videos for model
    await runner.query('DELETE FROM videos WHERE model_id = $1', [modelId]);

    if (!videos || videos.length === 0) return;

    for (let i = 0; i < videos.length; i++) {
      const v = videos[i];
      if (!v.url && !v.title) continue;
      const videoId = v.id && !v.id.startsWith('temp-') ? v.id : `vid-${modelId}-${i}-${Date.now()}`;
      let cleanUrl = (v.url || '').trim().replace(/^["']+|["']+$/g, '').trim();
      
      // Fix missing drive letter colon if applicable
      if (/^[a-zA-Z][\\/][^:]/.test(cleanUrl)) {
        cleanUrl = cleanUrl[0] + ':\\' + cleanUrl.slice(2);
      }

      const isDbVideo = cleanUrl.startsWith('/api/db-videos');
      const isLocal = !isDbVideo && (/^[a-zA-Z]:[\\/]/.test(cleanUrl) || cleanUrl.includes('\\') || cleanUrl.startsWith('/api/video') || cleanUrl.startsWith('/uploads/'));
      const videoType = v.videoType || v.video_type || (isDbVideo ? 'Database' : (isLocal ? 'Local PC' : 'IF'));

      await runner.query(
        `INSERT INTO videos (id, code, title, description, thumbnail_url, video_type, url, duration, year, resolution, model_id, studio_id, views, is_vaulted, is_favorite, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, CURRENT_TIMESTAMP)`,
        [
          videoId,
          v.code || `VID-${100 + i}`,
          v.title || 'Untitled Video',
          v.description || '',
          v.thumbnailUrl || v.thumbnail_url || v.profileUrl || '',
          videoType,
          cleanUrl,
          typeof v.duration === 'number' ? `${v.duration}:00` : v.duration || '15:00',
          Number(v.year) || new Date().getFullYear(),
          v.resolution || '4K Ultra HD',
          modelId,
          studioId || v.studioId || null,
          v.views || v.viewsCount || 250,
          Boolean(v.isVaulted),
          Boolean(v.isFavorite),
        ]
      );
    }
  }
}

export class SocialLinkRepository {
  static async replaceForModel(modelId: string, links: any[], client?: pg.PoolClient): Promise<void> {
    if (isUsingMockDb()) {
      const model = mockModels.get(modelId);
      if (model) {
        model.socialLinks = (links || [])
          .filter((l) => l.url)
          .map((l, i) => ({
            id: l.id && !l.id.startsWith('temp-') ? l.id : `soc-${modelId}-${i}-${Date.now()}`,
            modelId,
            platform: l.platform || 'custom',
            label: l.label || 'Link',
            url: l.url,
            customIcon: l.customIcon || l.custom_icon || '',
            createdAt: l.createdAt || new Date().toISOString(),
          }));
      }
      return;
    }

    const runner = client || pool;
    await runner.query('DELETE FROM social_links WHERE model_id = $1', [modelId]);

    if (!links || links.length === 0) return;

    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      if (!l.url) continue;
      const linkId = l.id && !l.id.startsWith('temp-') ? l.id : `soc-${modelId}-${i}-${Date.now()}`;
      await runner.query(
        `INSERT INTO social_links (id, model_id, platform, label, url, custom_icon, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
        [
          linkId,
          modelId,
          l.platform || 'custom',
          l.label || 'Link',
          l.url,
          l.customIcon || l.custom_icon || '',
        ]
      );
    }
  }
}

export class ModelRepository {
  /**
   * Fetch all models joined with their child photos, videos, social links, and studio
   */
  static async findAll(): Promise<ModelWithRelations[]> {
    if (isUsingMockDb()) {
      return Array.from(mockModels.values()).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
    }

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
        m.is_vaulted as "isVaulted",
        m.is_favorite as "isFavorite",
        m.created_at as "createdAt",
        m.updated_at as "updatedAt",
        s.name as "studioName"
      FROM models m
      LEFT JOIN studios s ON m.studio_id = s.id
      ORDER BY m.updated_at DESC
    `);

    if (modelsRes.rows.length === 0) return [];

    const [photosRes, videosRes, socialsRes] = await Promise.all([
      pool.query(`SELECT id, url, description, model_id as "modelId", aspect_ratio as "aspectRatio", likes, is_vaulted as "isVaulted", is_favorite as "isFavorite", created_at as "createdAt" FROM photos ORDER BY created_at ASC`),
      pool.query(`SELECT id, code, title, description, thumbnail_url as "thumbnailUrl", video_type as "videoType", url, duration, year, resolution, model_id as "modelId", studio_id as "studioId", views, is_vaulted as "isVaulted", is_favorite as "isFavorite", created_at as "createdAt" FROM videos ORDER BY created_at ASC`),
      pool.query(`SELECT id, model_id as "modelId", platform, label, url, custom_icon as "customIcon", created_at as "createdAt" FROM social_links ORDER BY created_at ASC`),
    ]);

    const photosByModel: { [modelId: string]: any[] } = {};
    photosRes.rows.forEach((p) => {
      if (!photosByModel[p.modelId]) photosByModel[p.modelId] = [];
      photosByModel[p.modelId].push(p);
    });

    const videosByModel: { [modelId: string]: any[] } = {};
    videosRes.rows.forEach((v) => {
      if (!videosByModel[v.modelId]) videosByModel[v.modelId] = [];
      videosByModel[v.modelId].push(v);
    });

    const socialsByModel: { [modelId: string]: any[] } = {};
    socialsRes.rows.forEach((s) => {
      if (!socialsByModel[s.modelId]) socialsByModel[s.modelId] = [];
      socialsByModel[s.modelId].push(s);
    });

    return modelsRes.rows.map((m) => {
      const modelPhotos = photosByModel[m.id] || [];
      const modelVideos = videosByModel[m.id] || [];
      const modelSocials = socialsByModel[m.id] || [];

      // Decorate child photos & videos with model header info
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
        tags: Array.isArray(m.tags) ? m.tags : (typeof m.tags === 'string' ? JSON.parse(m.tags) : [m.nationality || 'Model', m.role || 'Actress']),
        photos: modelPhotos,
        videos: modelVideos,
        socialLinks: modelSocials,
      };
    });
  }

  /**
   * Find single model by ID
   */
  static async findById(id: string): Promise<ModelWithRelations | null> {
    if (isUsingMockDb()) {
      return mockModels.get(id) || null;
    }

    const modelRes = await pool.query(
      `SELECT 
        m.id, m.name, m.role, m.birth_year as "birthYear", m.nationality, 
        m.studio_id as "studioId", m.bio, m.avatar_url as "avatarUrl", 
        m.banner_url as "bannerUrl", m.rating::float as "rating", m.tags, 
        m.views_count as "viewsCount", m.is_vaulted as "isVaulted", m.is_favorite as "isFavorite", m.created_at as "createdAt", m.updated_at as "updatedAt"
      FROM models m WHERE m.id = $1`,
      [id]
    );

    if (modelRes.rows.length === 0) return null;
    const m = modelRes.rows[0];

    const [photosRes, videosRes, socialsRes] = await Promise.all([
      pool.query(`SELECT id, url, description, model_id as "modelId", aspect_ratio as "aspectRatio", likes, is_vaulted as "isVaulted", is_favorite as "isFavorite", created_at as "createdAt" FROM photos WHERE model_id = $1`, [id]),
      pool.query(`SELECT id, code, title, description, thumbnail_url as "thumbnailUrl", video_type as "videoType", url, duration, year, resolution, model_id as "modelId", studio_id as "studioId", views, is_vaulted as "isVaulted", is_favorite as "isFavorite", created_at as "createdAt" FROM videos WHERE model_id = $1`, [id]),
      pool.query(`SELECT id, model_id as "modelId", platform, label, url, custom_icon as "customIcon", created_at as "createdAt" FROM social_links WHERE model_id = $1`, [id]),
    ]);

    return {
      ...m,
      tags: Array.isArray(m.tags) ? m.tags : (typeof m.tags === 'string' ? JSON.parse(m.tags) : []),
      photos: photosRes.rows.map(p => ({ ...p, modelName: m.name, modelAvatar: m.avatarUrl })),
      videos: videosRes.rows.map(v => ({ ...v, modelName: m.name, modelAvatar: m.avatarUrl })),
      socialLinks: socialsRes.rows,
    };
  }

  /**
   * Atomic transactional save/update of model and its associated tables
   */
  static async saveOrUpdate(modelData: any): Promise<ModelWithRelations> {
    if (isUsingMockDb()) {
      const modelId = modelData.id || `model-${Date.now()}`;
      const existing = mockModels.get(modelId);
      const name = modelData.name || existing?.name || 'New Performer';
      const role = modelData.role || existing?.role || 'Actress';
      const birthYear = modelData.birthYear ? Number(modelData.birthYear) : (existing?.birthYear ?? 2000);
      const nationality = modelData.nationality || existing?.nationality || 'Thailand';
      const studioId = modelData.studioId !== undefined ? modelData.studioId : (existing?.studioId ?? null);
      const bio = modelData.bio || modelData.description || existing?.bio || '';
      const avatarUrl =
        modelData.avatarUrl ||
        modelData.ActorsProfile ||
        existing?.avatarUrl ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80';
      const bannerUrl =
        modelData.bannerUrl ||
        existing?.bannerUrl ||
        'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80';
      const rating = Number(modelData.rating) || existing?.rating || 4.9;
      const tags = Array.isArray(modelData.tags) ? modelData.tags : (existing?.tags || [nationality, role]);
      const viewsCount = Number(modelData.viewsCount) || existing?.viewsCount || 1000;
      const isVaulted = modelData.isVaulted !== undefined ? Boolean(modelData.isVaulted) : (existing?.isVaulted ?? false);
      const isFavorite = modelData.isFavorite !== undefined ? Boolean(modelData.isFavorite) : (existing?.isFavorite ?? false);
      const now = new Date().toISOString();

      const photos = (modelData.photos ?? existing?.photos ?? [])
        .filter((p: any) => p.url)
        .map((p: any, i: number) => ({
          id: p.id && !p.id.startsWith('temp-') ? p.id : `photo-${modelId}-${i}-${Date.now()}`,
          url: p.url,
          description: p.description || '',
          modelId,
          modelName: name,
          modelAvatar: avatarUrl,
          aspectRatio: p.aspectRatio || 'portrait',
          likes: p.likes || p.likesCount || 120,
          isVaulted: Boolean(p.isVaulted),
          isFavorite: Boolean(p.isFavorite),
          createdAt: p.createdAt || now,
        }));

      const videos = (modelData.videos ?? existing?.videos ?? [])
        .filter((v: any) => v.url || v.title)
        .map((v: any, i: number) => {
          let cleanUrl = (v.url || '').trim().replace(/^["']+|["']+$/g, '').trim();
          if (/^[a-zA-Z][\\/][^:]/.test(cleanUrl)) {
            cleanUrl = cleanUrl[0] + ':\\' + cleanUrl.slice(2);
          }
          const isDbVideo = cleanUrl.startsWith('/api/db-videos');
          const isLocal =
            !isDbVideo &&
            (/^[a-zA-Z]:[\\/]/.test(cleanUrl) ||
              cleanUrl.includes('\\') ||
              cleanUrl.startsWith('/api/video') ||
              cleanUrl.startsWith('/uploads/'));
          const videoType = v.videoType || v.video_type || (isDbVideo ? 'Database' : (isLocal ? 'Local PC' : 'IF'));
          return {
            id: v.id && !v.id.startsWith('temp-') ? v.id : `vid-${modelId}-${i}-${Date.now()}`,
            code: v.code || `VID-${100 + i}`,
            title: v.title || 'Untitled Video',
            description: v.description || '',
            thumbnailUrl: v.thumbnailUrl || v.thumbnail_url || v.profileUrl || '',
            videoType,
            url: cleanUrl,
            duration: typeof v.duration === 'number' ? `${v.duration}:00` : v.duration || '15:00',
            year: Number(v.year) || new Date().getFullYear(),
            resolution: v.resolution || '4K Ultra HD',
            modelId,
            modelName: name,
            modelAvatar: avatarUrl,
            studioId: studioId || v.studioId || null,
            views: v.views || v.viewsCount || 250,
            isVaulted: Boolean(v.isVaulted),
            isFavorite: Boolean(v.isFavorite),
            createdAt: v.createdAt || now,
          };
        });

      const socialLinks = (modelData.socialLinks ?? existing?.socialLinks ?? [])
        .filter((l: any) => l.url)
        .map((l: any, i: number) => ({
          id: l.id && !l.id.startsWith('temp-') ? l.id : `soc-${modelId}-${i}-${Date.now()}`,
          modelId,
          platform: l.platform || 'custom',
          label: l.label || 'Link',
          url: l.url,
          customIcon: l.customIcon || l.custom_icon || '',
          createdAt: l.createdAt || now,
        }));

      const studio = studioId ? mockStudios.get(studioId) : null;
      const saved: ModelWithRelations = {
        id: modelId,
        name,
        role,
        birthYear,
        nationality,
        studioId,
        studioName: studio?.name,
        bio,
        avatarUrl,
        bannerUrl,
        rating,
        tags,
        viewsCount,
        isVaulted,
        isFavorite,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        photos,
        videos,
        socialLinks,
      };
      mockModels.set(modelId, saved);
      return saved;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const modelId = modelData.id || `model-${Date.now()}`;
      const name = modelData.name || 'New Performer';
      const role = modelData.role || 'Actress';
      const birthYear = modelData.birthYear ? Number(modelData.birthYear) : 2000;
      const nationality = modelData.nationality || 'Thailand';
      const studioId = modelData.studioId || null;
      const bio = modelData.bio || modelData.description || '';
      const avatarUrl = modelData.avatarUrl || modelData.ActorsProfile || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80';
      const bannerUrl = modelData.bannerUrl || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80';
      const rating = Number(modelData.rating) || 4.90;
      const tags = JSON.stringify(modelData.tags || [nationality, role]);
      const viewsCount = Number(modelData.viewsCount) || 1000;
      const isVaulted = Boolean(modelData.isVaulted);
      const isFavorite = Boolean(modelData.isFavorite);

      // 1. Upsert Model into `models` table
      await client.query(
        `INSERT INTO models (id, name, role, birth_year, nationality, studio_id, bio, avatar_url, banner_url, rating, tags, views_count, is_vaulted, is_favorite, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, CURRENT_TIMESTAMP)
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
           is_vaulted = EXCLUDED.is_vaulted,
           is_favorite = EXCLUDED.is_favorite,
           updated_at = CURRENT_TIMESTAMP;`,
        [modelId, name, role, birthYear, nationality, studioId, bio, avatarUrl, bannerUrl, rating, tags, viewsCount, isVaulted, isFavorite]
      );

      // 2. Replace Photos in `photos` table
      if (modelData.photos) {
        await PhotoRepository.replaceForModel(modelId, modelData.photos, client);
      }

      // 3. Replace Videos in `videos` table
      if (modelData.videos) {
        await VideoRepository.replaceForModel(modelId, studioId, modelData.videos, client);
      }

      // 4. Replace Social Links in `social_links` table (if provided)
      if (modelData.socialLinks) {
        await SocialLinkRepository.replaceForModel(modelId, modelData.socialLinks, client);
      }

      await client.query('COMMIT');

      const saved = await this.findById(modelId);
      return saved!;
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error saving model to PostgreSQL:', err);
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Delete model and all related rows
   */
  static async delete(id: string): Promise<boolean> {
    if (isUsingMockDb()) {
      return mockModels.delete(id);
    }

    const res = await pool.query('DELETE FROM models WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }
}

export interface SettingRowRecord {
  key: string;
  value: string;
  label: string;
  description: string;
  updatedAt: string;
}

export interface AppSettingsPayload {
  appPin: string;
  vaultPin: string;
  lockTimeoutMinutes: number;
}

const DEFAULT_SETTING_ROWS: SettingRowRecord[] = [
  {
    key: 'app_pin',
    value: '1234',
    label: 'App Lock PIN',
    description: 'PIN code required to unlock the application lock screen',
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'vault_pin',
    value: '5678',
    label: 'Vault PIN',
    description: 'PIN code required to unlock the secure Vault and view vaulted items',
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'lock_timeout_minutes',
    value: '30',
    label: 'Auto-Lock Timeout (Minutes)',
    description: 'Minutes of inactivity before the application automatically locks',
    updatedAt: new Date().toISOString(),
  },
];

const mockSettings = new Map<string, SettingRowRecord>(
  DEFAULT_SETTING_ROWS.map((row) => [row.key, { ...row }])
);
let mockSettingsCustomized = false;

const SETTING_META: Record<string, { label: string; description: string }> = {
  app_pin: {
    label: 'App Lock PIN',
    description: 'PIN code required to unlock the application lock screen',
  },
  vault_pin: {
    label: 'Vault PIN',
    description: 'PIN code required to unlock the secure Vault and view vaulted items',
  },
  lock_timeout_minutes: {
    label: 'Auto-Lock Timeout (Minutes)',
    description: 'Minutes of inactivity before the application automatically locks',
  },
};

export class SettingsRepository {
  static async ensureDefaults(): Promise<void> {
    if (isUsingMockDb()) {
      for (const row of DEFAULT_SETTING_ROWS) {
        if (!mockSettings.has(row.key)) {
          mockSettings.set(row.key, { ...row });
        }
      }
      return;
    }

    await pool.query(`
      INSERT INTO settings (key, value)
      VALUES
        ('app_pin', '1234'),
        ('vault_pin', '5678'),
        ('lock_timeout_minutes', '30')
      ON CONFLICT (key) DO NOTHING;
    `);
  }

  static async findAll(): Promise<{
    settings: AppSettingsPayload;
    rows: SettingRowRecord[];
    persistent: boolean;
    customized: boolean;
  }> {
    await this.ensureDefaults();

    if (isUsingMockDb()) {
      const rows = Array.from(mockSettings.values());
      const byKey = new Map(rows.map((r) => [r.key, r.value]));
      return {
        settings: {
          appPin: byKey.get('app_pin') || '1234',
          vaultPin: byKey.get('vault_pin') || '5678',
          lockTimeoutMinutes: Math.max(1, Number(byKey.get('lock_timeout_minutes')) || 30),
        },
        rows,
        persistent: false,
        customized: mockSettingsCustomized,
      };
    }

    const res = await pool.query(`
      SELECT
        key,
        value,
        updated_at as "updatedAt"
      FROM settings
      ORDER BY CASE key
        WHEN 'app_pin' THEN 1
        WHEN 'vault_pin' THEN 2
        WHEN 'lock_timeout_minutes' THEN 3
        ELSE 4
      END, key ASC
    `);

    const rows: SettingRowRecord[] = res.rows.map((r) => {
      const meta = SETTING_META[r.key];
      return {
        key: r.key,
        value: String(r.value ?? ''),
        label: meta?.label || r.key,
        description: meta?.description || '',
        updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : new Date().toISOString(),
      };
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));

    return {
      settings: {
        appPin: byKey.get('app_pin') || '1234',
        vaultPin: byKey.get('vault_pin') || '5678',
        lockTimeoutMinutes: Math.max(1, Number(byKey.get('lock_timeout_minutes')) || 30),
      },
      rows,
      persistent: true,
      customized: true,
    };
  }

  static async updateSettings(updates: {
    appPin?: string;
    vaultPin?: string;
    lockTimeoutMinutes?: number;
  }): Promise<{
    settings: AppSettingsPayload;
    rows: SettingRowRecord[];
    persistent: boolean;
    customized: boolean;
  }> {
    await this.ensureDefaults();

    const entries: Array<{ key: string; value: string; label: string; description: string }> = [];

    if (updates.appPin !== undefined) {
      entries.push({
        key: 'app_pin',
        value: String(updates.appPin).trim(),
        label: 'App Lock PIN',
        description: 'PIN code required to unlock the application lock screen',
      });
    }
    if (updates.vaultPin !== undefined) {
      entries.push({
        key: 'vault_pin',
        value: String(updates.vaultPin).trim(),
        label: 'Vault PIN',
        description: 'PIN code required to unlock the secure Vault and view vaulted items',
      });
    }
    if (updates.lockTimeoutMinutes !== undefined) {
      const clamped = Math.min(1440, Math.max(1, Math.round(Number(updates.lockTimeoutMinutes) || 30)));
      entries.push({
        key: 'lock_timeout_minutes',
        value: String(clamped),
        label: 'Auto-Lock Timeout (Minutes)',
        description: 'Minutes of inactivity before the application automatically locks',
      });
    }

    if (isUsingMockDb()) {
      const now = new Date().toISOString();
      for (const item of entries) {
        mockSettings.set(item.key, {
          key: item.key,
          value: item.value,
          label: item.label,
          description: item.description,
          updatedAt: now,
        });
      }
      if (entries.length > 0) {
        mockSettingsCustomized = true;
      }
      return this.findAll();
    }

    for (const item of entries) {
      await pool.query(
        `INSERT INTO settings (key, value, updated_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (key) DO UPDATE SET
           value = EXCLUDED.value,
           updated_at = CURRENT_TIMESTAMP`,
        [item.key, item.value]
      );
    }

    return this.findAll();
  }

  static async verifyPin(type: 'app' | 'vault', pin: string): Promise<boolean> {
    const cleanPin = String(pin || '').trim();
    if (!cleanPin) return false;

    const key = type === 'vault' ? 'vault_pin' : 'app_pin';

    if (isUsingMockDb()) {
      await this.ensureDefaults();
      const stored = mockSettings.get(key)?.value;
      return Boolean(stored && cleanPin === stored.trim());
    }

    let res = await pool.query('SELECT value FROM settings WHERE key = $1 LIMIT 1', [key]);
    if (res.rows.length === 0) {
      await this.ensureDefaults();
      res = await pool.query('SELECT value FROM settings WHERE key = $1 LIMIT 1', [key]);
    }
    const stored = res.rows[0]?.value;
    return typeof stored === 'string' && cleanPin === stored.trim();
  }
}

