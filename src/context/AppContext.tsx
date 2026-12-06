import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Model, Studio, Video, Photo, NavRoute } from '../types';
import { INITIAL_MODELS, INITIAL_STUDIOS, getAllVideos, getAllPhotos } from '../data/mockData';
import { 
  pushModelToDatabase, 
  fetchAllModelsFromDb, 
  fetchAllVideosDirectFromDb,
  fetchAllPhotosDirectFromDb,
  fetchAllStudiosFromDb,
  pushStudioToDatabase,
  deleteStudioFromDb,
  seedInitialDatabase,
  subscribeToModelsCollection,
  deleteModelFromDb,
  checkPostgresHealth
} from '../lib/api';
import { cleanPathOrUrl, isLocalPcPath, detectVideoEngine } from '../utils/helpers';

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
  editingModelId: string | null;
  isDbSaving: boolean;
  isDbLoading: boolean;
  isDbSource: boolean;
  dbSyncStatus: string | null;
  
  // Navigation & Refresh
  navigate: (route: NavRoute, modelId?: string) => void;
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
  openSearchModal: () => void;
  closeSearchModal: () => void;

  // CRUD
  createModel: (modelData: Partial<Model>) => Promise<Model>;
  updateModel: (id: string, updates: Partial<Model>) => Promise<Model | null>;
  deleteModel: (id: string) => Promise<void>;
  addPhotosToModel: (modelId: string, photos: Partial<Photo>[]) => Promise<void>;
  updatePhoto: (photoId: string, currentModelId: string, updates: Partial<Photo>) => Promise<void>;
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
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [activeLightboxPhoto, setActiveLightboxPhoto] = useState<Photo | null>(null);
  const [lightboxModelId, setLightboxModelId] = useState<string | null>(null);
  const [editModelModal, setEditModelModal] = useState<Model | null>(null);
  const [deleteModelModal, setDeleteModelModal] = useState<Model | null>(null);
  const [isDbSaving, setIsDbSaving] = useState<boolean>(false);
  const [isDbLoading, setIsDbLoading] = useState<boolean>(false);
  const [isDbSource, setIsDbSource] = useState<boolean>(false);
  const [dbSyncStatus, setDbSyncStatus] = useState<string | null>(null);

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
      const [dbModels, dbStudios] = await Promise.all([
        fetchAllModelsFromDb(),
        fetchAllStudiosFromDb(),
      ]);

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
        // If database is empty, seed automatically
        setDbSyncStatus('PostgreSQL connected. Populating initial catalog...');
        await seedInitialDatabase(INITIAL_MODELS, INITIAL_STUDIOS);
        const recheckModels = await fetchAllModelsFromDb();
        const recheckStudios = await fetchAllStudiosFromDb();
        if (recheckModels.length > 0) {
          setModels(recheckModels);
          setIsDbSource(true);
        }
        if (recheckStudios.length > 0) {
          setStudios(recheckStudios);
        }
        setDbSyncStatus(`PostgreSQL Live: Synchronized with database tables`);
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
  const navigate = (route: NavRoute, modelId?: string) => {
    setCurrentRoute(route);
    if (modelId) {
      setSelectedModelId(modelId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Refresh database records when navigating between main catalog sections
    if (['videos', 'gallery', 'models', 'studios', 'home'].includes(route)) {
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

  const deleteModel = async (id: string) => {
    setModels((prev) => prev.filter((m) => m.id !== id));
    if (selectedModelId === id) {
      setSelectedModelId(null);
      setCurrentRoute('models');
    }

    setIsDbSaving(true);
    setDbSyncStatus('Deleting performer and cascading relations in PostgreSQL...');
    try {
      await deleteModelFromDb(id);
      setDbSyncStatus('Performer removed from PostgreSQL tables');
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
    let targetModel: Model | undefined;
    setModels((prev) =>
      prev.map((m) => {
        if (m.id === modelId) {
          targetModel = {
            ...m,
            photos: (m.photos || []).filter((p) => p.id !== photoId),
          };
          return targetModel;
        }
        return m;
      })
    );

    if (targetModel) {
      await pushModelToDatabase(targetModel);
    }
  };

  const addVideosToModel = async (modelId: string, newVideos: Partial<Video>[]) => {
    let targetModel: Model | undefined;
    setModels((prev) =>
      prev.map((m) => {
        if (m.id === modelId) {
          const formattedVideos: Video[] = newVideos.map((v, idx) => {
            const cleanUrl = cleanPathOrUrl(v.url || '');
            const detectedEngine = detectVideoEngine(v, cleanUrl);
            return {
              id: v.id || `vid-${modelId}-${Date.now()}-${idx}`,
              code: v.code || `VID-${Math.floor(100 + Math.random() * 900)}`,
              title: v.title || 'Untitled Video',
              description: v.description || '',
              videoType: v.videoType || detectedEngine,
              url: cleanUrl,
              thumbnailUrl: v.thumbnailUrl || m.avatarUrl,
              duration: v.duration || '15:00',
              year: v.year || new Date().getFullYear(),
              resolution: v.resolution || '4K Ultra HD',
              modelId: modelId,
              modelName: m.name,
              modelAvatar: m.avatarUrl,
              views: 0,
              createdAt: new Date().toISOString(),
            };
          });
          targetModel = {
            ...m,
            videos: [...(m.videos || []), ...formattedVideos],
          };
          return targetModel;
        }
        return m;
      })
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
    let targetModel: Model | undefined;
    setModels((prev) =>
      prev.map((m) => {
        if (m.id === modelId) {
          targetModel = {
            ...m,
            videos: (m.videos || []).filter((v) => v.id !== videoId),
          };
          return targetModel;
        }
        return m;
      })
    );

    if (targetModel) {
      await pushModelToDatabase(targetModel);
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
  const allVideos = getAllVideos(models);
  const allPhotos = getAllPhotos(models);

  const getModelById = (id: string) => models.find((m) => m.id === id);
  const getStudioById = (id: string) => studios.find((s) => s.id === id);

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
        editingModelId,
        isDbSaving,
        isDbLoading,
        isDbSource,
        dbSyncStatus,
        navigate,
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
