import { Model, Photo, Video, SocialLink, Studio } from '../types';

const API_BASE = '/api';

export interface DbHealthStatus {
  status: 'ok' | 'error';
  engine: string;
  database: string;
  host: string;
  stats?: {
    models: number;
    photos: number;
    videos: number;
    studios: number;
    socialLinks: number;
  };
  message?: string;
}

/**
 * Health check for PostgreSQL database backend
 */
export async function checkPostgresHealth(): Promise<DbHealthStatus> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err: any) {
    return {
      status: 'error',
      engine: 'PostgreSQL',
      database: 'nexusmedia',
      host: 'localhost:5432',
      message: err?.message || 'Cannot reach PostgreSQL backend',
    };
  }
}

/**
 * Fetch all models joined with nested photos, videos, social links from PostgreSQL
 */
export async function fetchAllModelsFromDb(): Promise<Model[]> {
  try {
    const res = await fetch(`${API_BASE}/models`);
    if (!res.ok) {
      throw new Error(`Failed to fetch models: ${res.statusText}`);
    }
    const data: Model[] = await res.json();
    return data;
  } catch (err) {
    console.error('Error fetching models from PostgreSQL:', err);
    return [];
  }
}

/**
 * Save or Update Model in PostgreSQL database tables (`models`, `photos`, `videos`, `social_links`) using ORM
 */
export async function pushModelToDatabase(
  model: Model
): Promise<{ success: boolean; modelId: string; error?: string; model?: Model }> {
  try {
    const res = await fetch(`${API_BASE}/models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(model),
    });

    const result = await res.json();
    if (!res.ok || !result.success) {
      throw new Error(result.error || 'Failed to save model to PostgreSQL');
    }

    return {
      success: true,
      modelId: result.model?.id || model.id,
      model: result.model,
    };
  } catch (err: any) {
    console.error('PostgreSQL model write error:', err);
    return {
      success: false,
      modelId: model.id,
      error: err?.message || 'PostgreSQL database write error',
    };
  }
}

/**
 * Delete a model and its cascaded records from PostgreSQL
 */
export async function deleteModelFromDb(modelId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/models/${modelId}`, {
      method: 'DELETE',
    });
    const result = await res.json();
    return result.success ?? res.ok;
  } catch (err) {
    console.error('Error deleting model from PostgreSQL:', err);
    return false;
  }
}

/**
 * Fetch all videos directly from PostgreSQL `videos` table
 */
export async function fetchAllVideosDirectFromDb(): Promise<Video[]> {
  try {
    const res = await fetch(`${API_BASE}/videos`);
    if (!res.ok) throw new Error('Failed to fetch videos');
    return await res.json();
  } catch (err) {
    console.error('Error fetching videos from PostgreSQL:', err);
    return [];
  }
}

/**
 * Fetch all photos directly from PostgreSQL `photos` table
 */
export async function fetchAllPhotosDirectFromDb(): Promise<Photo[]> {
  try {
    const res = await fetch(`${API_BASE}/photos`);
    if (!res.ok) throw new Error('Failed to fetch photos');
    return await res.json();
  } catch (err) {
    console.error('Error fetching photos from PostgreSQL:', err);
    return [];
  }
}

/**
 * Fetch all studios from PostgreSQL `studios` table
 */
export async function fetchAllStudiosFromDb(): Promise<Studio[]> {
  try {
    const res = await fetch(`${API_BASE}/studios`);
    if (!res.ok) throw new Error('Failed to fetch studios');
    return await res.json();
  } catch (err) {
    console.error('Error fetching studios from PostgreSQL:', err);
    return [];
  }
}

/**
 * Push or update single studio to PostgreSQL `studios` table
 */
export async function pushStudioToDatabase(studio: Studio): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/studios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studio),
    });
    return res.ok;
  } catch (err) {
    console.error('Error saving studio to PostgreSQL:', err);
    return false;
  }
}

/**
 * Delete studio from PostgreSQL
 */
export async function deleteStudioFromDb(studioId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/studios/${studioId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Error deleting studio from PostgreSQL:', err);
    return false;
  }
}

/**
 * Save social links for a specific model directly into PostgreSQL `social_links` table
 */
export async function saveModelSocialLinksToDb(modelId: string, links: SocialLink[]): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/social-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId, links }),
    });
    const data = await res.json();
    return data.success ?? res.ok;
  } catch (err) {
    console.error('Error updating social links in PostgreSQL:', err);
    return false;
  }
}

/**
 * Seed sample catalog directly into PostgreSQL database tables
 */
export async function seedInitialDatabase(
  initialModels: Model[],
  initialStudios: Studio[]
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/seed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        models: initialModels,
        studios: initialStudios,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Seed failed');
    }

    return { success: true, count: data.count || initialModels.length };
  } catch (err: any) {
    return { success: false, count: 0, error: err?.message || String(err) };
  }
}

/**
 * Change listener for models (polling / fallback)
 */
export function subscribeToModelsCollection(
  onUpdate: () => void,
  _onError?: (err: any) => void
): () => void {
  const interval = setInterval(() => {
    onUpdate();
  }, 25000); // 25s background polling

  return () => clearInterval(interval);
}
