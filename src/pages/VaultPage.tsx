import React, { useState, useMemo, useEffect } from 'react';
import {
  Shield,
  Search,
  ArrowUpDown,
  Lock,
  KeyRound,
  AlertCircle,
  Eye,
  EyeOff,
  Plus,
  ArrowLeft,
  Users,
  Video as VideoIcon,
  Image as ImageIcon,
  Star,
  LayoutGrid,
  Maximize2,
  MoreVertical,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModelCard } from '../components/ModelCard';
import { VideoCard } from '../components/VideoCard';
import { getCountryFlag, resolveMediaUrl } from '../utils/helpers';
import { Photo, Video } from '../types';

type VaultTab = 'all' | 'models' | 'videos' | 'photos';

export const VaultPage: React.FC = () => {
  const {
    models,
    studios,
    navigate,
    vaultUnlocked,
    unlockVault,
    lockVault,
    blurMode,
    openLightbox,
    togglePhotoFavorite,
    togglePhotoVault,
  } = useApp();

  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [unlockError, setUnlockError] = useState(false);

  const [activeTab, setActiveTab] = useState<VaultTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [selectedNationality, setSelectedNationality] = useState('All');
  const [selectedStudio, setSelectedStudio] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'year' | 'rating' | 'photos'>('name');
  const [openMenuPhotoId, setOpenMenuPhotoId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuPhotoId) return;
    const close = () => setOpenMenuPhotoId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuPhotoId]);

  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const handleInPageUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifyingPin) return;
    setIsVerifyingPin(true);
    try {
      const success = await unlockVault(pinInput);
      if (success) {
        setPinInput('');
        setUnlockError(false);
      } else {
        setUnlockError(true);
        setPinInput('');
      }
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const vaultedModels = useMemo(() => {
    return models.filter(
      (m) =>
        Boolean(m.isVaulted) ||
        (m.photos || []).some((p) => Boolean(p.isVaulted)) ||
        (m.videos || []).some((v) => Boolean(v.isVaulted))
    );
  }, [models]);

  const vaultedVideos = useMemo<Video[]>(() => {
    const items: Video[] = [];
    models.forEach((m) => {
      (m.videos || []).forEach((v) => {
        if (Boolean(v.isVaulted)) {
          items.push({
            ...v,
            modelId: v.modelId || m.id,
            modelName: v.modelName || m.name,
            modelAvatar: v.modelAvatar || m.avatarUrl,
          });
        }
      });
    });
    return items;
  }, [models]);

  const vaultedPhotos = useMemo<Photo[]>(() => {
    const items: Photo[] = [];
    models.forEach((m) => {
      (m.photos || []).forEach((p) => {
        if (Boolean(p.isVaulted)) {
          items.push({
            ...p,
            modelId: p.modelId || m.id,
            modelName: p.modelName || m.name,
            modelAvatar: p.modelAvatar || m.avatarUrl,
          });
        }
      });
    });
    return items;
  }, [models]);

  const nationalities = useMemo(() => {
    const set = new Set<string>();
    vaultedModels.forEach((m) => {
      if (m.nationality) set.add(m.nationality);
    });
    return Array.from(set).sort();
  }, [vaultedModels]);

  const filteredVaultModels = useMemo(() => {
    if (!vaultUnlocked) return [];

    return vaultedModels
      .filter((m) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = m.name.toLowerCase().includes(q);
          const matchesNat = m.nationality?.toLowerCase().includes(q);
          const matchesTags = m.tags?.some((t) => t.toLowerCase().includes(q));
          if (!matchesName && !matchesNat && !matchesTags) return false;
        }

        if (selectedRole !== 'All') {
          if (m.role.toLowerCase() !== selectedRole.toLowerCase()) return false;
        }

        if (selectedNationality !== 'All') {
          if (m.nationality !== selectedNationality) return false;
        }

        if (selectedStudio !== 'All') {
          if (m.studioId !== selectedStudio) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'year') return (b.birthYear || 0) - (a.birthYear || 0);
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        if (sortBy === 'photos') return (b.photos?.length || 0) - (a.photos?.length || 0);
        return 0;
      });
  }, [vaultUnlocked, vaultedModels, searchQuery, selectedRole, selectedNationality, selectedStudio, sortBy]);

  const filteredVaultVideos = useMemo(() => {
    if (!vaultUnlocked) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vaultedVideos;
    return vaultedVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.modelName || '').toLowerCase().includes(q) ||
        (v.code || '').toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q)
    );
  }, [vaultUnlocked, vaultedVideos, searchQuery]);

  const filteredVaultPhotos = useMemo(() => {
    if (!vaultUnlocked) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vaultedPhotos;
    return vaultedPhotos.filter(
      (p) =>
        (p.description || '').toLowerCase().includes(q) ||
        (p.modelName || '').toLowerCase().includes(q)
    );
  }, [vaultUnlocked, vaultedPhotos, searchQuery]);

  const totalVaultCount =
    models.filter((m) => Boolean(m.isVaulted)).length + vaultedVideos.length + vaultedPhotos.length;
  const totalFilteredVaultMediaCount = filteredVaultVideos.length + filteredVaultPhotos.length;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedRole('All');
    setSelectedNationality('All');
    setSelectedStudio('All');
  };

  if (!vaultUnlocked) {
    return (
      <div className="py-12 px-4 flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in duration-300">
        <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900/90 border border-emerald-500/30 shadow-2xl flex flex-col items-center text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
            <Shield className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-100">Vault is Locked</h2>
            <p className="text-xs text-zinc-400">
              Enter your secure Vault PIN to access protected models, videos, and private photos.{' '}
              <span className="text-emerald-400 font-mono font-bold">(****)</span>
            </p>
          </div>

          <form onSubmit={handleInPageUnlock} className="w-full space-y-4">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <KeyRound className="w-4 h-4" />
              </span>
              <input
                type={showPin ? 'text' : 'password'}
                maxLength={8}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (unlockError) setUnlockError(false);
                }}
                placeholder="Enter Vault PIN (****)"
                autoFocus
                className="w-full pl-10 pr-10 py-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm font-mono text-center tracking-widest text-zinc-100 focus:border-emerald-500 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 cursor-pointer"
                title={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {unlockError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>Incorrect Vault PIN code.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifyingPin}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-60"
            >
              {isVerifyingPin ? 'Verifying...' : 'Unlock Vault Directory'}
            </button>
          </form>

          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Public Directory</span>
          </button>
        </div>
      </div>
    );
  }

  const renderVaultPhotoCard = (photo: Photo) => {
    const isMenuOpen = openMenuPhotoId === photo.id;
    return (
      <div
        key={photo.id}
        onClick={() => openLightbox(photo, photo.modelId)}
        className={`group relative aspect-[3/4] rounded-2xl bg-zinc-900 border border-emerald-500/50 hover:border-emerald-400 cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/60 ${
          isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
        }`}
      >
        <img
          src={resolveMediaUrl(photo.url)}
          alt={photo.description || photo.modelName || 'Vault Photo'}
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`w-full h-full rounded-2xl object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
            blurMode ? 'blur-active-media' : ''
          }`}
        />
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-zinc-950/90 via-transparent to-zinc-950/30 opacity-80 group-hover:opacity-100 transition-opacity" />

        {/* Three-Dot Action Menu */}
        <div
          className="absolute top-2.5 right-2.5 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuPhotoId((prev) => (prev === photo.id ? null : photo.id));
            }}
            className={`p-1.5 rounded-xl border backdrop-blur-md transition-all shadow-md cursor-pointer ${
              isMenuOpen
                ? 'bg-zinc-800 border-emerald-500/60 text-white'
                : 'bg-zinc-950/85 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
            }`}
            title="Photo actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-9 w-48 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePhotoFavorite(photo.id, photo.modelId);
                  setOpenMenuPhotoId(null);
                }}
                className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <Star className={`w-3.5 h-3.5 ${photo.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-amber-400'}`} />
                <span>{photo.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePhotoVault(photo.id, photo.modelId);
                  setOpenMenuPhotoId(null);
                }}
                className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 fill-emerald-400/20 text-emerald-400" />
                <span>Remove from Vault</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenuPhotoId(null);
                  openLightbox(photo, photo.modelId);
                }}
                className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                <span>View Fullscreen</span>
              </button>

              {photo.modelId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuPhotoId(null);
                    navigate('model-detail', photo.modelId);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>View Performer</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Expand indicator */}
        <div className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-zinc-950/70 border border-zinc-700/70 text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <Maximize2 className="w-3.5 h-3.5" />
        </div>

        {/* Bottom Info */}
        <div className="absolute bottom-0 inset-x-0 p-3 flex flex-col gap-0.5">
          {photo.modelName && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (photo.modelId) navigate('model-detail', photo.modelId);
              }}
              className="text-left text-xs font-bold text-emerald-300 hover:text-emerald-200 truncate transition-colors cursor-pointer"
            >
              {photo.modelName}
            </button>
          )}
          {photo.description && (
            <p className="text-[11px] text-zinc-300 line-clamp-1">{photo.description}</p>
          )}
        </div>
      </div>
    );
  };

  const showModelsSection = activeTab === 'models';
  const showVideosSection = activeTab === 'all' || activeTab === 'videos';
  const showPhotosSection = activeTab === 'all' || activeTab === 'photos';

  const currentTabEmpty =
    (activeTab === 'all' && totalFilteredVaultMediaCount === 0) ||
    (activeTab === 'models' && filteredVaultModels.length === 0) ||
    (activeTab === 'videos' && filteredVaultVideos.length === 0) ||
    (activeTab === 'photos' && filteredVaultPhotos.length === 0);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-md shadow-emerald-500/10">
              <Shield className="w-5 h-5" />
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-zinc-100 flex items-center gap-2">
              <span>Private Vault</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                UNLOCKED
              </span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {totalVaultCount} Vaulted Items
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Protected models, videos, and photos stored inside your private Vault. All vaulted items stay hidden when locked.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={lockVault}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-all cursor-pointer"
            title="Lock Vault Now"
          >
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>Lock Vault</span>
          </button>

          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold border border-zinc-700 transition-all cursor-pointer"
            title="Browse all models to add more to vault"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add More from Directory</span>
          </button>
        </div>
      </div>

      {/* Category Tabs: All | Models | Videos | Photos */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            {
              id: 'all',
              label: 'All',
              count: totalFilteredVaultMediaCount,
              icon: LayoutGrid,
            },
            { id: 'models', label: 'Models', count: filteredVaultModels.length, icon: Users },
            { id: 'videos', label: 'Videos', count: filteredVaultVideos.length, icon: VideoIcon },
            { id: 'photos', label: 'Photos', count: filteredVaultPhotos.length, icon: ImageIcon },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                  : 'bg-zinc-900/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  isActive ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 md:p-5 rounded-2xl bg-zinc-900/50 backdrop-blur-md border border-zinc-800/80 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'models'
                  ? 'Search vaulted models by name, nationality, or keyword...'
                  : 'Search vaulted videos or photos by title, model name, code, or caption...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-sm text-zinc-200 placeholder-zinc-500 focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 outline-none transition-all"
            />
          </div>

          {activeTab === 'models' && (
            <div className="flex items-center gap-1 p-1 bg-zinc-950/80 border border-zinc-800/90 rounded-xl overflow-x-auto">
              {['All', 'Actress', 'Actor', 'Model'].map((role) => (
                <button
                  key={role}
                  onClick={() => setSelectedRole(role)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    selectedRole === role
                      ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm shadow-emerald-500/20'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab === 'models' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-800/60 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400 font-medium">Country:</span>
              <select
                value={selectedNationality}
                onChange={(e) => setSelectedNationality(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
              >
                <option value="All">🌐 All Countries</option>
                {nationalities.map((nat) => {
                  const f = getCountryFlag(nat);
                  return (
                    <option key={nat} value={nat}>
                      {f} {nat}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-zinc-400 font-medium">Studio:</span>
              <select
                value={selectedStudio}
                onChange={(e) => setSelectedStudio(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
              >
                <option value="All">All Studios</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 sm:ml-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
              <span className="text-zinc-400 font-medium">Sort Models:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'year' | 'rating' | 'photos')}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
              >
                <option value="name">Alphabetical (A-Z)</option>
                <option value="year">Birth Year (Youngest)</option>
                <option value="rating">Rating & Popularity</option>
                <option value="photos">Most Media Content</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Content Sections */}
      {!currentTabEmpty ? (
        <div className="space-y-8">
          {/* Vaulted Models */}
          {showModelsSection && filteredVaultModels.length > 0 && (
            <section className="space-y-3.5">
              {activeTab === 'all' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-bold text-zinc-100">
                      Vaulted Models ({filteredVaultModels.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('models')}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    Models Tab →
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {filteredVaultModels.map((model) => (
                  <ModelCard key={model.id} model={model} showVaultMediaCounts />
                ))}
              </div>
            </section>
          )}

          {/* Vaulted Videos */}
          {showVideosSection && filteredVaultVideos.length > 0 && (
            <section className="space-y-3.5">
              {activeTab === 'all' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <VideoIcon className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-bold text-zinc-100">
                      Vaulted Videos ({filteredVaultVideos.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('videos')}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    Videos Tab →
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {filteredVaultVideos.map((video) => (
                  <VideoCard key={video.id} video={video} />
                ))}
              </div>
            </section>
          )}

          {/* Vaulted Photos */}
          {showPhotosSection && filteredVaultPhotos.length > 0 && (
            <section className="space-y-3.5">
              {activeTab === 'all' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-bold text-zinc-100">
                      Vaulted Photos ({filteredVaultPhotos.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('photos')}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    Photos Tab →
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {filteredVaultPhotos.map((photo) => renderVaultPhotoCard(photo))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mx-auto text-emerald-400 border border-emerald-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-zinc-200">
            {activeTab === 'all' && vaultedVideos.length + vaultedPhotos.length === 0
              ? 'No vaulted videos or photos added yet'
              : totalVaultCount === 0
              ? 'No items added to Vault yet'
              : `No vaulted ${activeTab === 'all' ? 'videos or photos' : activeTab} match your filter`}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            {activeTab === 'all' && vaultedVideos.length + vaultedPhotos.length === 0
              ? 'Click the Shield icon on any video or photo to store it here, or switch to the Models tab.'
              : totalVaultCount === 0
              ? 'Click the Shield icon on any model, video, or photo to store it inside your private Vault.'
              : 'Try switching tabs or adjusting your search filters.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {activeTab === 'all' && vaultedModels.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('models')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold border border-zinc-700 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>View Vaulted Models ({vaultedModels.length})</span>
              </button>
            )}
            <button
              onClick={() => {
                if (
                  totalVaultCount === 0 ||
                  (activeTab === 'all' && vaultedVideos.length + vaultedPhotos.length === 0 && !searchQuery.trim())
                ) {
                  navigate('models');
                } else {
                  resetFilters();
                }
              }}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              {totalVaultCount === 0 ||
              (activeTab === 'all' && vaultedVideos.length + vaultedPhotos.length === 0 && !searchQuery.trim())
                ? 'Browse Models Directory'
                : 'Reset Filters'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
