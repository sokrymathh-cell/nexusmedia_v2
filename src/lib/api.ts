import { Model, Photo, Video, SocialLink, Studio, AppSettings } from '../types';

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

class NonJsonApiResponseError extends Error {
  status: number;
  constructor(endpoint: string, status: number, snippet: string) {
    super(`Non-JSON response from ${endpoint} (HTTP ${status}): ${snippet}`);
    this.name = 'NonJsonApiResponseError';
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response, endpoint: string): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text();
  const trimmed = rawText.trimStart();

  const looksLikeHtml =
    trimmed.startsWith('<') ||
    trimmed.toLowerCase().startsWith('<!doctype') ||
    contentType.includes('text/html');

  if (looksLikeHtml) {
    throw new NonJsonApiResponseError(
      endpoint,
      res.status,
      trimmed.slice(0, 60).replace(/\s+/g, ' ')
    );
  }

  let parsed: any = null;
  if (trimmed.length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new NonJsonApiResponseError(
        endpoint,
        res.status,
        trimmed.slice(0, 60).replace(/\s+/g, ' ')
      );
    }
  }

  if (!res.ok) {
    const serverErr = parsed?.error || parsed?.message || res.statusText || `HTTP ${res.status}`;
    const err = new Error(serverErr) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return parsed as T;
}

function shouldRetryApiError(err: unknown): boolean {
  if (err instanceof NonJsonApiResponseError) return true;
  if (err instanceof TypeError) return true; // Network / server cold-start connection error
  const status = (err as any)?.status;
  return status === 502 || status === 503 || status === 504;
}

async function fetchJsonWithRetry<T>(
  endpoint: string,
  options?: RequestInit,
  maxRetries = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(endpoint, {
        ...options,
        headers: {
          Accept: 'application/json',
          ...(options?.headers || {}),
        },
      });
      return await parseJsonResponse<T>(res, endpoint);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && shouldRetryApiError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Health check for PostgreSQL database backend
 */
export async function checkPostgresHealth(): Promise<DbHealthStatus> {
  try {
    return await fetchJsonWithRetry<DbHealthStatus>(`${API_BASE}/health`, undefined, 1);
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
 * Fetch all models with explicit backend status so callers can distinguish
 * an empty database (`ok: true, models: []`) from an unavailable API (`ok: false`).
 */
export async function fetchModelsWithStatus(): Promise<{
  ok: boolean;
  models: Model[];
  error?: string;
}> {
  try {
    const data = await fetchJsonWithRetry<Model[]>(`${API_BASE}/models`, undefined, 2);
    return { ok: true, models: Array.isArray(data) ? data : [] };
  } catch (err: any) {
    if (!(err instanceof NonJsonApiResponseError)) {
      console.warn('Models API unavailable, using cached catalog:', err?.message || err);
    }
    return { ok: false, models: [], error: err?.message || 'API unavailable' };
  }
}

/**
 * Fetch all models joined with nested photos, videos, social links from PostgreSQL
 */
export async function fetchAllModelsFromDb(): Promise<Model[]> {
  const result = await fetchModelsWithStatus();
  return result.models;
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
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(model),
    });

    const result = await parseJsonResponse<{ success: boolean; error?: string; model?: Model }>(
      res,
      `${API_BASE}/models`
    );
    if (!result.success) {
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
      headers: { Accept: 'application/json' },
    });
    const result = await parseJsonResponse<{ success?: boolean }>(
      res,
      `${API_BASE}/models/${modelId}`
    );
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
    const data = await fetchJsonWithRetry<Video[]>(`${API_BASE}/videos`, undefined, 1);
    return Array.isArray(data) ? data : [];
  } catch (err: any) {
    if (!(err instanceof NonJsonApiResponseError)) {
      console.warn('Error fetching videos from PostgreSQL:', err?.message || err);
    }
    return [];
  }
}

/**
 * Fetch all photos directly from PostgreSQL `photos` table
 */
export async function fetchAllPhotosDirectFromDb(): Promise<Photo[]> {
  try {
    const data = await fetchJsonWithRetry<Photo[]>(`${API_BASE}/photos`, undefined, 1);
    return Array.isArray(data) ? data : [];
  } catch (err: any) {
    if (!(err instanceof NonJsonApiResponseError)) {
      console.warn('Error fetching photos from PostgreSQL:', err?.message || err);
    }
    return [];
  }
}

/**
 * Fetch all studios from PostgreSQL `studios` table
 */
export async function fetchAllStudiosFromDb(): Promise<Studio[]> {
  try {
    const data = await fetchJsonWithRetry<Studio[]>(`${API_BASE}/studios`, undefined, 2);
    return Array.isArray(data) ? data : [];
  } catch (err: any) {
    if (!(err instanceof NonJsonApiResponseError)) {
      console.warn('Error fetching studios from PostgreSQL:', err?.message || err);
    }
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
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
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
      headers: { Accept: 'application/json' },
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
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ modelId, links }),
    });
    const data = await parseJsonResponse<{ success?: boolean }>(res, `${API_BASE}/social-links`);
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
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        models: initialModels,
        studios: initialStudios,
      }),
    });

    const data = await parseJsonResponse<{ success: boolean; count?: number; error?: string }>(
      res,
      `${API_BASE}/seed`
    );
    if (!data.success) {
      throw new Error(data.error || 'Seed failed');
    }

    return { success: true, count: data.count || initialModels.length };
  } catch (err: any) {
    return { success: false, count: 0, error: err?.message || String(err) };
  }
}

export interface SettingsApiResponse {
  ok: boolean;
  settings?: AppSettings;
  persistent?: boolean;
  error?: string;
}

export async function fetchSettingsFromDb(): Promise<SettingsApiResponse> {
  try {
    const data = await fetchJsonWithRetry<{
      success: boolean;
      settings: AppSettings;
      persistent: boolean;
    }>(`${API_BASE}/settings`, undefined, 1);
    return {
      ok: true,
      settings: data.settings,
      persistent: data.persistent,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to fetch settings',
    };
  }
}

export async function verifyPinInDb(type: 'app' | 'vault', pin: string): Promise<boolean> {
  try {
    const data = await fetchJsonWithRetry<{ success: boolean; valid: boolean }>(
      `${API_BASE}/settings/verify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, pin }),
      },
      1
    );
    return Boolean(data.success && data.valid);
  } catch (err) {
    console.error('Error verifying PIN from settings table:', err);
    return false;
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
