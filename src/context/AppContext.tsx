import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Model, Studio, Video, Photo, NavRoute } from '../types';
import { INITIAL_MODELS, INITIAL_STUDIOS, getAllVideos, getAllPhotos } from '../data/mockData';
import { 
  pushModelToDatabase, 
  fetchAllModelsFromDb, 
  fetchModelsWithStatus,
  fetchAllVideosDirectFromDb,
  fetchAllPhotosDirectFromDb,
  fetchAllStudiosFromDb,
  pushStudioToDatabase,
  deleteStudioFromDb,
  seedInitialDatabase,
  subscribeToModelsCollection,
  deleteModelFromDb,
  checkPostgresHealth,
  fetchSettingsFromDb,
  verifyPinInDb
} from '../lib/api';
import {
  cleanPathOrUrl,
  isLocalPcPath,
  detectVideoEngine,
  extractProjectUploadRelativePath,
  deleteProjectUploadFile,
  getDbVideoIdFromUrl,
  deleteDbVideoBlob,
} from '../utils/helpers';

export interface ConfirmDeleteRequest {
  title: string;
  message: string;
  itemName?: string;
  confirmLabel?: string;
  fileUrl?: string;
  onConfirm: () => Promise<void> | void;
}

interface AppContextType {
  models: Model[];
  studios: Studio[];
  currentRoute: NavRoute;
  selectedModelId: string | null;
  blurMode: boolean;
  searchModalOpen: boolean;
  activeVideo: Video | null;
  activeLightboxPhoto: Photo | null;
  lightboxModelId: string | null;
  setLightboxModelId: (id: string | null) => void;
  editModelModal: Model | null;
  deleteModelModal: Model | null;
  confirmDeleteModal: ConfirmDeleteRequest | null;
  editingModelId: string | null;
  isDbSaving: boolean;
  isDbLoading: boolean;
  isDbSource: boolean;
  dbSyncStatus: string | null;
  
  // Navigation & Refresh
  navigate: (route: NavRoute, modelId?: string, options?: { vaultOnly?: boolean; favoriteOnly?: boolean }) => void;
  modelDetailVaultOnly: boolean;
  setModelDetailVaultOnly: (val: boolean) => void;
  modelDetailFavoriteOnly: boolean;
  setModelDetailFavoriteOnly: (val: boolean) => void;
  refreshFromDatabase: () => Promise<void>;
  seedDatabaseNow: () => Promise<void>;
  setEditingModelId: (id: string | null) => void;
  toggleBlurMode: () => void;
  setBlurMode: (val: boolean) => void;
  openVideoPlayer: (video: Video) => void;
  closeVideoPlayer: () => void;
  openLightbox: (photo: Photo, modelId?: string) => void;
  closeLightbox: () => void;
  openEditModel: (model: Model) => void;
  closeEditModel: () => void;
  openDeleteModel: (model: Model) => void;
  closeDeleteModel: () => void;
  openConfirmDelete: (request: ConfirmDeleteRequest) => void;
  closeConfirmDelete: () => void;
  openSearchModal: () => void;
  closeSearchModal: () => void;

  // CRUD
  createModel: (modelData: Partial<Model>) => Promise<Model>;
  updateModel: (id: string, updates: Partial<Model>) => Promise<Model | null>;
  deleteModel: (id: string) => Promise<void>;
  addPhotosToModel: (modelId: string, photos: Partial<Photo>[]) => Promise<void>;
  updatePhoto: (photoId: string, currentModelId: string, updates: Partial<Photo>) => Promise<void>;
  deletePhoto: (photoId: string, modelId: string) => Promise<void>;
  addVideosToModel: (modelId: string, videos: Partial<Video>[]) => Promise<void>;
  updateVideo: (videoId: string, currentModelId: string, updates: Partial<Video>) => Promise<void>;
  deleteVideo: (videoId: string, modelId: string) => Promise<void>;
  createStudio: (studioData: Partial<Studio>) => Studio;
  updateStudio: (id: string, updates: Partial<Studio>) => void;
  deleteStudio: (id: string) => void;
  resetToDefaults: () => void;
  syncAllToDatabase: () => Promise<void>;

  // Data helpers
  allVideos: Video[];
  allPhotos: Photo[];
  getModelById: (id: string) => Model | undefined;
  getStudioById: (id: string) => Studio | undefined;

  // Lock & Vault
  isLocked: boolean;
  unlockApp: (pin: string) => Promise<boolean>;
  lockApp: () => void;
  vaultUnlocked: boolean;
  unlockVault: (pin: string) => Promise<boolean>;
  lockVault: () => void;
  toggleModelVault: (modelId: string) => Promise<void>;
  toggleModelFavorite: (modelId: string) => Promise<void>;
  togglePhotoVault: (photoId: string, modelId?: string) => Promise<void>;
  togglePhotoFavorite: (photoId: string, modelId?: string) => Promise<void>;
  toggleVideoVault: (videoId: string, modelId?: string) => Promise<void>;
  toggleVideoFavorite: (videoId: string, modelId?: string) => Promise<void>;
  vaultModalOpen: boolean;
  openVaultModal: () => void;
  closeVaultModal: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY_MODELS = 'nexus_media_models_v4';
const STORAGE_KEY_STUDIOS = 'nexus_media_studios_v4';
const STORAGE_KEY_BLUR = 'nexus_media_blur_v4';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [models, setModels] = useState<Model[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MODELS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed reading models from localStorage', e);
    }
    return INITIAL_MODELS;
  });

  const [studios, setStudios] = useState<Studio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STUDIOS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed reading studios from localStorage', e);
    }
    return INITIAL_STUDIOS;
  });

  const [blurMode, setBlurModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BLUR);
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  const [currentRoute, setCurrentRoute] = useState<NavRoute>('home');
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [modelDetailVaultOnly, setModelDetailVaultOnly] = useState<boolean>(false);
  const [modelDetailFavoriteOnly, setModelDetailFavoriteOnly] = useState<boolean>(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [activeLightboxPhoto, setActiveLightboxPhoto] = useState<Photo | null>(null);
  const [lightboxModelId, setLightboxModelId] = useState<string | null>(null);
  const [editModelModal, setEditModelModal] = useState<Model | null>(null);
  const [deleteModelModal, setDeleteModelModal] = useState<Model | null>(null);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState<ConfirmDeleteRequest | null>(null);
  const [isDbSaving, setIsDbSaving] = useState<boolean>(false);
  const [isDbLoading, setIsDbLoading] = useState<boolean>(false);
  const [isDbSource, setIsDbSource] = useState<boolean>(false);
  const [dbSyncStatus, setDbSyncStatus] = useState<string | null>(null);

  // Lock Screen & Secure Vault State (PINs verified directly against database `settings` table)
  const [isLocked, setIsLocked] = useState<boolean>(true); // Locked on start
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(false); // Auto disable vault on start
  const [lockTimeoutMinutes, setLockTimeoutMinutes] = useState<number>(30);
  const [vaultModalOpen, setVaultModalOpen] = useState<boolean>(false);

  // Inactivity auto-lock timer (30 minutes default)
  useEffect(() => {
    if (isLocked) return;
    const timeoutMs = Math.max(1, lockTimeoutMinutes) * 60 * 1000;
    let timer: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsLocked(true);
        setVaultUnlocked(false);
      }, timeoutMs);
    };

    resetTimer();

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];
    const handleActivity = () => resetTimer();

    events.forEach((evt) => window.addEventListener(evt, handleActivity));

    return () => {
      clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
    };
  }, [isLocked, lockTimeoutMinutes]);

  // Sync to localStorage as local cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MODELS, JSON.stringify(models));
    } catch {}
  }, [models]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDIOS, JSON.stringify(studios));
    } catch {}
  }, [studios]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BLUR, JSON.stringify(blurMode));
    } catch {}
  }, [blurMode]);

  // Comprehensive Refresh from PostgreSQL Database tables (`models`, `photos`, `videos`, `social_links`, `studios`)
  const refreshFromDatabase = useCallback(async () => {
    setIsDbLoading(true);
    try {
      setDbSyncStatus('Connecting to PostgreSQL (localhost:5432/nexusmedia)...');
      const [modelsResult, dbStudios, settingsResult] = await Promise.all([
        fetchModelsWithStatus(),
        fetchAllStudiosFromDb(),
        fetchSettingsFromDb(),
      ]);

      if (settingsResult.ok && settingsResult.settings?.lockTimeoutMinutes) {
        setLockTimeoutMinutes(settingsResult.settings.lockTimeoutMinutes);
      }

      if (!modelsResult.ok) {
        setDbSyncStatus('PostgreSQL active (Offline cache ready)');
        return;
      }

      const dbModels = modelsResult.models;

      if (dbStudios && dbStudios.length > 0) {
        setStudios(dbStudios);
      }

      if (dbModels && dbModels.length > 0) {
        setModels(dbModels);
        setIsDbSource(true);
        const totalVids = dbModels.reduce((acc, m) => acc + (m.videos?.length || 0), 0);
        const totalPics = dbModels.reduce((acc, m) => acc + (m.photos?.length || 0), 0);
        setDbSyncStatus(`PostgreSQL Live: ${dbModels.length} models, ${totalVids} videos, ${totalPics} photos, ${dbStudios?.length || studios.length} studios`);
      } else {
        // Only seed when the API responded cleanly with an empty list
        setDbSyncStatus('PostgreSQL connected. Populating initial catalog...');
        const seedRes = await seedInitialDatabase(INITIAL_MODELS, INITIAL_STUDIOS);
        if (seedRes.success) {
          const [recheckRes, recheckStudios] = await Promise.all([
            fetchModelsWithStatus(),
            fetchAllStudiosFromDb(),
          ]);
          if (recheckRes.ok && recheckRes.models.length > 0) {
            setModels(recheckRes.models);
            setIsDbSource(true);
          }
          if (recheckStudios.length > 0) {
            setStudios(recheckStudios);
          }
          setDbSyncStatus('PostgreSQL Live: Synchronized with database tables');
        } else {
          setDbSyncStatus('PostgreSQL active (Offline cache ready)');
        }
      }
    } catch {
      setDbSyncStatus('PostgreSQL active (Offline cache ready)');
    } finally {
      setIsDbLoading(false);
    }
  }, [studios.length]);

  // Seed database button action
  const seedDatabaseNow = useCallback(async () => {
    setIsDbSaving(true);
    setDbSyncStatus('Writing catalog records to PostgreSQL tables...');
    try {
      await seedInitialDatabase(models.length > 0 ? models : INITIAL_MODELS, studios.length > 0 ? studios : INITIAL_STUDIOS);
      await refreshFromDatabase();
      setDbSyncStatus('PostgreSQL successfully synchronized!');
    } catch {
      setDbSyncStatus('Failed to sync to PostgreSQL database');
    } finally {
      setIsDbSaving(false);
    }
  }, [models, studios, refreshFromDatabase]);

  // Initial Load from Database and Background Sync
  useEffect(() => {
    let isMounted = true;
    const initDb = async () => {
      if (isMounted) {
        await refreshFromDatabase();
      }
    };
    initDb();

    // Subscribe to periodic updates
    const unsubscribe = subscribeToModelsCollection(() => {
      if (isMounted) {
        fetchAllModelsFromDb().then((fresh) => {
          if (fresh && fresh.length > 0 && isMounted) {
            setModels(fresh);
            setIsDbSource(true);
          }
        }).catch(() => {});
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [refreshFromDatabase]);

  // Handle keyboard shortcut for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Navigation Handlers
  const navigate = (route: NavRoute, modelId?: string, options?: { vaultOnly?: boolean; favoriteOnly?: boolean }) => {
    setCurrentRoute(route);
    if (modelId) {
      setSelectedModelId(modelId);
    }
    if (route === 'model-detail') {
      setModelDetailVaultOnly(Boolean(options?.vaultOnly));
      setModelDetailFavoriteOnly(Boolean(options?.favoriteOnly));
    } else {
      setModelDetailVaultOnly(false);
      setModelDetailFavoriteOnly(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Refresh database records when navigating between main catalog sections
    if (['videos', 'gallery', 'models', 'studios', 'home', 'favorites'].includes(route)) {
      refreshFromDatabase();
    }
  };

  const toggleBlurMode = () => setBlurModeState((prev) => !prev);
  const setBlurMode = (val: boolean) => setBlurModeState(val);

  const openVideoPlayer = (video: Video) => setActiveVideo(video);
  const closeVideoPlayer = () => setActiveVideo(null);

  const openLightbox = (photo: Photo, modelId?: string) => {
    setActiveLightboxPhoto(photo);
    if (modelId) setLightboxModelId(modelId);
  };
  const closeLightbox = () => {
    setActiveLightboxPhoto(null);
    setLightboxModelId(null);
  };

  const openEditModel = (model: Model) => setEditModelModal(model);
  const closeEditModel = () => setEditModelModal(null);

  const openDeleteModel = (model: Model) => setDeleteModelModal(model);
  const closeDeleteModel = () => setDeleteModelModal(null);

  const openConfirmDelete = (request: ConfirmDeleteRequest) => setConfirmDeleteModal(request);
  const closeConfirmDelete = () => setConfirmDeleteModal(null);

  const openSearchModal = () => setSearchModalOpen(true);
  const closeSearchModal = () => setSearchModalOpen(false);

  // Model CRUD with direct PostgreSQL synchronization via ORM
  const createModel = async (modelData: Partial<Model>): Promise<Model> => {
    const newId = `model-${Date.now()}`;
    const newModel: Model = {
      id: newId,
      name: modelData.name || 'New Performer',
      role: modelData.role || 'Actress',
      birthYear: modelData.birthYear || 2000,
      nationality: modelData.nationality || 'Thailand',
      studioId: modelData.studioId || null,
      bio: modelData.bio || '',
      avatarUrl: modelData.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80',
      bannerUrl: modelData.bannerUrl || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80',
      rating: modelData.rating || 4.9,
      tags: modelData.tags || ['Featured', 'Model'],
      viewsCount: 1,
      isVaulted: Boolean(modelData.isVaulted),
      isFavorite: Boolean(modelData.isFavorite),
      photos: modelData.photos || [],
      videos: modelData.videos || [],
      socialLinks: modelData.socialLinks || [],
    };

    setModels((prev) => [newModel, ...prev]);

    // Push to PostgreSQL tables (models, photos, videos, social_links) via ORM API
    setIsDbSaving(true);
    setDbSyncStatus('Saving new performer to PostgreSQL database...');
    try {
      const res = await pushModelToDatabase(newModel);
      if (res.model) {
        setModels((prev) => prev.map((m) => (m.id === newId ? res.model! : m)));
      }
      setDbSyncStatus('Performer saved to PostgreSQL (models, photos, videos tables)');
    } catch (e) {
      console.error('Error saving model to PostgreSQL:', e);
    } finally {
      setIsDbSaving(false);
    }

    return newModel;
  };

  const updateModel = async (id: string, updates: Partial<Model>): Promise<Model | null> => {
    const currentModel = models.find((m) => m.id === id);
    const updatedModel: Model = currentModel
      ? { ...currentModel, ...updates }
      : ({ id, ...updates } as Model);

    setModels((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );

    setIsDbSaving(true);
    setDbSyncStatus('Updating performer in PostgreSQL database...');
    try {
      const res = await pushModelToDatabase(updatedModel);
      if (res.model) {
        setModels((prev) => prev.map((m) => (m.id === id ? res.model! : m)));
      }
      setDbSyncStatus('Performer updated in PostgreSQL tables');
    } catch (e) {
      console.error('Error updating model in PostgreSQL:', e);
    } finally {
      setIsDbSaving(false);
    }

    return updatedModel;
  };

  const isMediaUrlReferencedInModels = (candidateUrl: string | undefined | null, modelList: Model[]): boolean => {
    const rel = extractProjectUploadRelativePath(candidateUrl);
    const dbId = getDbVideoIdFromUrl(candidateUrl);
    if (!rel && !dbId) return false;

    for (const m of modelList) {
      if (rel) {
        if (extractProjectUploadRelativePath(m.avatarUrl) === rel) return true;
        if (extractProjectUploadRelativePath(m.bannerUrl) === rel) return true;
      }
      for (const p of m.photos || []) {
        if (rel && extractProjectUploadRelativePath(p.url) === rel) return true;
      }
      for (const v of m.videos || []) {
        if (rel) {
          if (extractProjectUploadRelativePath(v.url) === rel) return true;
          if (extractProjectUploadRelativePath(v.thumbnailUrl) === rel) return true;
        }
        if (dbId && getDbVideoIdFromUrl(v.url) === dbId) return true;
      }
    }
    return false;
  };

  const cleanupUnusedMediaFiles = async (urls: Array<string | undefined | null>, remainingModels: Model[]) => {
    const seenUploads = new Set<string>();
    const seenDbIds = new Set<string>();

    for (const url of urls) {
      if (!url) continue;
      const rel = extractProjectUploadRelativePath(url);
      if (rel && !seenUploads.has(rel)) {
        seenUploads.add(rel);
        if (!isMediaUrlReferencedInModels(rel, remainingModels)) {
          await deleteProjectUploadFile(rel);
        }
      }
      const dbId = getDbVideoIdFromUrl(url);
      if (dbId && !seenDbIds.has(dbId)) {
        seenDbIds.add(dbId);
        if (!isMediaUrlReferencedInModels(url, remainingModels)) {
          await deleteDbVideoBlob(url);
        }
      }
    }
  };

  const deleteModel = async (id: string) => {
    const modelToDelete = models.find((m) => m.id === id);
    const nextModels = models.filter((m) => m.id !== id);
    setModels(nextModels);
    if (selectedModelId === id) {
      setSelectedModelId(null);
      setCurrentRoute('models');
    }

    setIsDbSaving(true);
    setDbSyncStatus('Deleting performer and cascading relations in PostgreSQL...');
    try {
      await deleteModelFromDb(id);
      if (modelToDelete) {
        const urlsToClean: Array<string | undefined | null> = [
          modelToDelete.avatarUrl,
          modelToDelete.bannerUrl,
          ...(modelToDelete.photos || []).map((p) => p.url),
          ...(modelToDelete.videos || []).flatMap((v) => [v.url, v.thumbnailUrl]),
        ];
        await cleanupUnusedMediaFiles(urlsToClean, nextModels);
      }
      setDbSyncStatus('Performer and project media files removed');
    } catch (e) {
      console.error('Error deleting model from PostgreSQL:', e);
    } finally {
      setIsDbSaving(false);
    }
  };

  const addPhotosToModel = async (modelId: string, newPhotos: Partial<Photo>[]) => {
    const currentModel = models.find((m) => m.id === modelId);
    const formattedPhotos: Photo[] = newPhotos.map((p, idx) => ({
      id: p.id || `photo-${modelId}-${Date.now()}-${idx}`,
      url: p.url || '',
      description: p.description || '',
      aspectRatio: p.aspectRatio || 'portrait',
      modelId: modelId,
      modelName: currentModel?.name || 'Performer',
      modelAvatar: currentModel?.avatarUrl || '',
      likes: 0,
      createdAt: new Date().toISOString(),
    }));

    const targetModel: Model | undefined = currentModel
      ? { ...currentModel, photos: [...(currentModel.photos || []), ...formattedPhotos] }
      : undefined;

    setModels((prev) =>
      prev.map((m) => {
        if (m.id === modelId) {
          return {
            ...m,
            photos: [...(m.photos || []), ...formattedPhotos],
          };
        }
        return m;
      })
    );

    if (targetModel) {
      await pushModelToDatabase(targetModel);
    }
  };

  const updatePhoto = async (photoId: string, currentModelId: string, updates: Partial<Photo>) => {
    let affectedModels: Model[] = [];

    setModels((prev) => {
      // Handle reassignment to a new model if modelId changed
      if (updates.modelId && updates.modelId !== currentModelId) {
        let photoToMove: Photo | undefined;

        const step1 = prev.map((m) => {
          if (m.id === currentModelId) {
            const existing = (m.photos || []).find((p) => p.id === photoId);
            if (existing) {
              photoToMove = { ...existing, ...updates };
            }
            const updatedOldModel = {
              ...m,
              photos: (m.photos || []).filter((p) => p.id !== photoId),
            };
            affectedModels.push(updatedOldModel);
            return updatedOldModel;
          }
          return m;
        });

        if (photoToMove) {
          const targetModel = step1.find((m) => m.id === updates.modelId);
          if (targetModel) {
            photoToMove.modelId = targetModel.id;
            photoToMove.modelName = targetModel.name;
            photoToMove.modelAvatar = targetModel.avatarUrl;

            const updatedTargetModel = {
              ...targetModel,
              photos: [...(targetModel.photos || []), photoToMove],
            };
            affectedModels.push(updatedTargetModel);
            return step1.map((m) => (m.id === targetModel.id ? updatedTargetModel : m));
          }
        }
        return step1;
      }

      // Update within same model
      return prev.map((m) => {
        if (m.id === currentModelId) {
          const updatedPhotos = (m.photos || []).map((p) => {
            if (p.id === photoId) {
              return { ...p, ...updates };
            }
            return p;
          });
          const updatedModel = { ...m, photos: updatedPhotos };
          affectedModels.push(updatedModel);
          return updatedModel;
        }
        return m;
      });
    });

    for (const m of affectedModels) {
      await pushModelToDatabase(m);
    }
  };

  const deletePhoto = async (photoId: string, modelId: string) => {
    const currentModel = models.find((m) => m.id === modelId);
    const photoToDelete = currentModel?.photos?.find((p) => p.id === photoId);
    const updatedModel: Model | undefined = currentModel
      ? {
          ...currentModel,
          photos: (currentModel.photos || []).filter((p) => p.id !== photoId),
        }
      : undefined;

    const nextModels = models.map((m) => (m.id === modelId && updatedModel ? updatedModel : m));
    setModels(nextModels);

    if (activeLightboxPhoto?.id === photoId) {
      closeLightbox();
    }

    if (updatedModel) {
      await pushModelToDatabase(updatedModel);
    }
    if (photoToDelete?.url) {
      await cleanupUnusedMediaFiles([photoToDelete.url], nextModels);
    }
  };

  const addVideosToModel = async (modelId: string, newVideos: Partial<Video>[]) => {
    const currentModel = models.find((m) => m.id === modelId);
    const formattedVideos: Video[] = currentModel
      ? newVideos.map((v, idx) => {
          const cleanUrl = cleanPathOrUrl(v.url || '');
          const detectedEngine = detectVideoEngine(v, cleanUrl);
          return {
            id: v.id || `vid-${modelId}-${Date.now()}-${idx}`,
            code: v.code || `VID-${Math.floor(100 + Math.random() * 900)}`,
            title: v.title || 'Untitled Video',
            description: v.description || '',
            videoType: v.videoType || detectedEngine,
            url: cleanUrl,
            thumbnailUrl: v.thumbnailUrl || currentModel.avatarUrl,
            duration: v.duration || '15:00',
            year: v.year || new Date().getFullYear(),
            resolution: v.resolution || '4K Ultra HD',
            modelId: modelId,
            modelName: currentModel.name,
            modelAvatar: currentModel.avatarUrl,
            views: 0,
            createdAt: new Date().toISOString(),
          };
        })
      : [];

    const targetModel: Model | undefined = currentModel
      ? {
          ...currentModel,
          videos: [...(currentModel.videos || []), ...formattedVideos],
        }
      : undefined;

    setModels((prev) =>
      prev.map((m) => (m.id === modelId && targetModel ? targetModel : m))
    );

    if (targetModel) {
      await pushModelToDatabase(targetModel);
    }
  };

  const updateVideo = async (videoId: string, currentModelId: string, updates: Partial<Video>) => {
    let affectedModels: Model[] = [];

    // Sanitize url and engine if url is provided in updates
    const sanitizedUpdates = { ...updates };
    if (sanitizedUpdates.url !== undefined) {
      sanitizedUpdates.url = cleanPathOrUrl(sanitizedUpdates.url);
      if (!sanitizedUpdates.videoType) {
        sanitizedUpdates.videoType = detectVideoEngine(null, sanitizedUpdates.url);
      }
    }

    setModels((prev) => {
      // Handle reassignment to a new model if modelId changed
      if (sanitizedUpdates.modelId && sanitizedUpdates.modelId !== currentModelId) {
        let videoToMove: Video | undefined;

        const step1 = prev.map((m) => {
          if (m.id === currentModelId) {
            const existing = (m.videos || []).find((v) => v.id === videoId);
            if (existing) {
              videoToMove = { ...existing, ...sanitizedUpdates };
            }
            const updatedOldModel = {
              ...m,
              videos: (m.videos || []).filter((v) => v.id !== videoId),
            };
            affectedModels.push(updatedOldModel);
            return updatedOldModel;
          }
          return m;
        });

        if (videoToMove) {
          const targetModel = step1.find((m) => m.id === sanitizedUpdates.modelId);
          if (targetModel) {
            videoToMove.modelId = targetModel.id;
            videoToMove.modelName = targetModel.name;
            videoToMove.modelAvatar = targetModel.avatarUrl;

            const updatedTargetModel = {
              ...targetModel,
              videos: [...(targetModel.videos || []), videoToMove],
            };
            affectedModels.push(updatedTargetModel);
            return step1.map((m) => (m.id === targetModel.id ? updatedTargetModel : m));
          }
        }
        return step1;
      }

      // Update within same model
      return prev.map((m) => {
        if (m.id === currentModelId) {
          const updatedVideos = (m.videos || []).map((v) => {
            if (v.id === videoId) {
              return { ...v, ...sanitizedUpdates };
            }
            return v;
          });
          const updatedModel = { ...m, videos: updatedVideos };
          affectedModels.push(updatedModel);
          return updatedModel;
        }
        return m;
      });
    });

    for (const m of affectedModels) {
      await pushModelToDatabase(m);
    }
  };

  const deleteVideo = async (videoId: string, modelId: string) => {
    const currentModel = models.find((m) => m.id === modelId);
    const videoToDelete = currentModel?.videos?.find((v) => v.id === videoId);
    const updatedModel: Model | undefined = currentModel
      ? {
          ...currentModel,
          videos: (currentModel.videos || []).filter((v) => v.id !== videoId),
        }
      : undefined;

    const nextModels = models.map((m) => (m.id === modelId && updatedModel ? updatedModel : m));
    setModels(nextModels);

    if (activeVideo?.id === videoId) {
      closeVideoPlayer();
    }

    if (updatedModel) {
      await pushModelToDatabase(updatedModel);
    }
    if (videoToDelete) {
      await cleanupUnusedMediaFiles(
        [videoToDelete.url, videoToDelete.thumbnailUrl],
        nextModels
      );
    }
  };

  // Studio Operations
  const createStudio = (studioData: Partial<Studio>): Studio => {
    const newStudio: Studio = {
      id: `studio-${Date.now()}`,
      name: studioData.name || 'New Studio',
      role: studioData.role || 'Production House',
      description: studioData.description || 'Creative entertainment studio and distribution network.',
      logoUrl: studioData.logoUrl || 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&auto=format&fit=crop&q=80',
      country: studioData.country || 'International',
      foundedYear: studioData.foundedYear || 2020,
      modelsCount: 0,
      videosCount: 0,
      createdAt: new Date().toISOString(),
    };
    setStudios((prev) => [newStudio, ...prev]);
    pushStudioToDatabase(newStudio).catch(() => {});
    return newStudio;
  };

  const updateStudio = (id: string, updates: Partial<Studio>) => {
    setStudios((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...updates } : s));
      const target = next.find((s) => s.id === id);
      if (target) pushStudioToDatabase(target).catch(() => {});
      return next;
    });
  };

  const deleteStudio = (id: string) => {
    setStudios((prev) => prev.filter((s) => s.id !== id));
    setModels((prev) =>
      prev.map((m) => (m.studioId === id ? { ...m, studioId: null } : m))
    );
    deleteStudioFromDb(id).catch(() => {});
  };

  const syncAllToDatabase = async () => {
    setIsDbSaving(true);
    setDbSyncStatus('Syncing all models, photos, videos, and social links to PostgreSQL...');
    try {
      await seedInitialDatabase(models, studios);
      setDbSyncStatus(`All ${models.length} performers and studios synced live to PostgreSQL!`);
      setIsDbSource(true);
    } catch (err) {
      console.error('Error in PostgreSQL batch sync:', err);
      setDbSyncStatus('PostgreSQL sync encountered an error.');
    } finally {
      setIsDbSaving(false);
    }
  };

  const resetToDefaults = () => {
    setModels(INITIAL_MODELS);
    setStudios(INITIAL_STUDIOS);
    setBlurModeState(false);
    try {
      localStorage.removeItem(STORAGE_KEY_MODELS);
      localStorage.removeItem(STORAGE_KEY_STUDIOS);
      localStorage.removeItem(STORAGE_KEY_BLUR);
    } catch {}
  };

  // Sourced directly from all loaded models & database entities
  // When vault is locked, hide vaulted models and individual vaulted photos/videos from general views
  const visibleModels = vaultUnlocked ? models : models.filter((m) => !m.isVaulted);
  const rawAllVideos = getAllVideos(visibleModels);
  const rawAllPhotos = getAllPhotos(visibleModels);
  const allVideos = vaultUnlocked ? rawAllVideos : rawAllVideos.filter((v) => !v.isVaulted);
  const allPhotos = vaultUnlocked ? rawAllPhotos : rawAllPhotos.filter((p) => !p.isVaulted);

  const getModelById = (id: string) => models.find((m) => m.id === id);
  const getStudioById = (id: string) => studios.find((s) => s.id === id);

  const unlockApp = async (pin: string): Promise<boolean> => {
    const valid = await verifyPinInDb('app', pin.trim());
    if (valid) {
      setIsLocked(false);
      return true;
    }
    return false;
  };

  const lockApp = () => {
    setIsLocked(true);
    setVaultUnlocked(false);
    setModelDetailVaultOnly(false);
  };

  const unlockVault = async (pin: string): Promise<boolean> => {
    const valid = await verifyPinInDb('vault', pin.trim());
    if (valid) {
      setVaultUnlocked(true);
      return true;
    }
    return false;
  };

  const lockVault = () => {
    setVaultUnlocked(false);
    setModelDetailVaultOnly(false);
  };

  const toggleModelVault = async (modelId: string) => {
    if (!vaultUnlocked) {
      setVaultModalOpen(true);
      return;
    }
    const target = models.find((m) => m.id === modelId);
    if (!target) return;
    const updatedModel = { ...target, isVaulted: !target.isVaulted };
    setModels((prev) => prev.map((m) => (m.id === modelId ? updatedModel : m)));
    await pushModelToDatabase(updatedModel);
  };

  const toggleModelFavorite = async (modelId: string) => {
    const target = models.find((m) => m.id === modelId);
    if (!target) return;
    const updatedModel = { ...target, isFavorite: !target.isFavorite };
    setModels((prev) => prev.map((m) => (m.id === modelId ? updatedModel : m)));
    await pushModelToDatabase(updatedModel);
  };

  const togglePhotoVault = async (photoId: string, modelId?: string) => {
    if (!vaultUnlocked) {
      setVaultModalOpen(true);
      return;
    }
    const targetModel =
      (modelId ? models.find((m) => m.id === modelId) : undefined) ||
      models.find((m) => (m.photos || []).some((p) => p.id === photoId));
    if (!targetModel) return;
    let toggledPhoto: Photo | null = null;
    const updatedModel: Model = {
      ...targetModel,
      photos: (targetModel.photos || []).map((p) => {
        if (p.id === photoId) {
          toggledPhoto = { ...p, isVaulted: !p.isVaulted };
          return toggledPhoto;
        }
        return p;
      }),
    };
    setModels((prev) => prev.map((m) => (m.id === targetModel.id ? updatedModel : m)));
    if (toggledPhoto && activeLightboxPhoto?.id === photoId) {
      setActiveLightboxPhoto((prev) => (prev ? { ...prev, isVaulted: toggledPhoto!.isVaulted } : prev));
    }
    await pushModelToDatabase(updatedModel);
  };

  const togglePhotoFavorite = async (photoId: string, modelId?: string) => {
    const targetModel =
      (modelId ? models.find((m) => m.id === modelId) : undefined) ||
      models.find((m) => (m.photos || []).some((p) => p.id === photoId));
    if (!targetModel) return;
    let toggledPhoto: Photo | null = null;
    const updatedModel: Model = {
      ...targetModel,
      photos: (targetModel.photos || []).map((p) => {
        if (p.id === photoId) {
          toggledPhoto = { ...p, isFavorite: !p.isFavorite };
          return toggledPhoto;
        }
        return p;
      }),
    };
    setModels((prev) => prev.map((m) => (m.id === targetModel.id ? updatedModel : m)));
    if (toggledPhoto && activeLightboxPhoto?.id === photoId) {
      setActiveLightboxPhoto((prev) => (prev ? { ...prev, isFavorite: toggledPhoto!.isFavorite } : prev));
    }
    await pushModelToDatabase(updatedModel);
  };

  const toggleVideoVault = async (videoId: string, modelId?: string) => {
    if (!vaultUnlocked) {
      setVaultModalOpen(true);
      return;
    }
    const targetModel =
      (modelId ? models.find((m) => m.id === modelId) : undefined) ||
      models.find((m) => (m.videos || []).some((v) => v.id === videoId));
    if (!targetModel) return;
    let toggledVideo: Video | null = null;
    const updatedModel: Model = {
      ...targetModel,
      videos: (targetModel.videos || []).map((v) => {
        if (v.id === videoId) {
          toggledVideo = { ...v, isVaulted: !v.isVaulted };
          return toggledVideo;
        }
        return v;
      }),
    };
    setModels((prev) => prev.map((m) => (m.id === targetModel.id ? updatedModel : m)));
    if (toggledVideo && activeVideo?.id === videoId) {
      setActiveVideo((prev) => (prev ? { ...prev, isVaulted: toggledVideo!.isVaulted } : prev));
    }
    await pushModelToDatabase(updatedModel);
  };

  const toggleVideoFavorite = async (videoId: string, modelId?: string) => {
    const targetModel =
      (modelId ? models.find((m) => m.id === modelId) : undefined) ||
      models.find((m) => (m.videos || []).some((v) => v.id === videoId));
    if (!targetModel) return;
    let toggledVideo: Video | null = null;
    const updatedModel: Model = {
      ...targetModel,
      videos: (targetModel.videos || []).map((v) => {
        if (v.id === videoId) {
          toggledVideo = { ...v, isFavorite: !v.isFavorite };
          return toggledVideo;
        }
        return v;
      }),
    };
    setModels((prev) => prev.map((m) => (m.id === targetModel.id ? updatedModel : m)));
    if (toggledVideo && activeVideo?.id === videoId) {
      setActiveVideo((prev) => (prev ? { ...prev, isFavorite: toggledVideo!.isFavorite } : prev));
    }
    await pushModelToDatabase(updatedModel);
  };

  const openVaultModal = () => setVaultModalOpen(true);
  const closeVaultModal = () => setVaultModalOpen(false);

  return (
    <AppContext.Provider
      value={{
        models,
        studios,
        currentRoute,
        selectedModelId,
        blurMode,
        searchModalOpen,
        activeVideo,
        activeLightboxPhoto,
        lightboxModelId,
        setLightboxModelId,
        editModelModal,
        deleteModelModal,
        confirmDeleteModal,
        editingModelId,
        isDbSaving,
        isDbLoading,
        isDbSource,
        dbSyncStatus,
        navigate,
        modelDetailVaultOnly,
        setModelDetailVaultOnly,
        modelDetailFavoriteOnly,
        setModelDetailFavoriteOnly,
        refreshFromDatabase,
        seedDatabaseNow,
        setEditingModelId,
        toggleBlurMode,
        setBlurMode,
        openVideoPlayer,
        closeVideoPlayer,
        openLightbox,
        closeLightbox,
        openEditModel,
        closeEditModel,
        openDeleteModel,
        closeDeleteModel,
        openConfirmDelete,
        closeConfirmDelete,
        openSearchModal,
        closeSearchModal,
        createModel,
        updateModel,
        deleteModel,
        addPhotosToModel,
        updatePhoto,
        deletePhoto,
        addVideosToModel,
        updateVideo,
        deleteVideo,
        createStudio,
        updateStudio,
        deleteStudio,
        resetToDefaults,
        syncAllToDatabase,
        allVideos,
        allPhotos,
        getModelById,
        getStudioById,
        isLocked,
        unlockApp,
        lockApp,
        vaultUnlocked,
        unlockVault,
        lockVault,
        toggleModelVault,
        toggleModelFavorite,
        togglePhotoVault,
        togglePhotoFavorite,
        toggleVideoVault,
        toggleVideoFavorite,
        vaultModalOpen,
        openVaultModal,
        closeVaultModal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
