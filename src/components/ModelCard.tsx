import React, { useState, useEffect } from 'react';
import { Calendar, Film, Image as ImageIcon, Edit3, Shield, Star, MoreVertical, Eye, Trash2 } from 'lucide-react';
import { Model } from '../types';
import { useApp } from '../context/AppContext';
import { calculateAge, resolveMediaUrl } from '../utils/helpers';
import { CountryFlag } from './CountryFlag';

interface ModelCardProps {
  model: Model;
  showVaultMediaCounts?: boolean;
  showFavoriteMediaCounts?: boolean;
}

export const ModelCard: React.FC<ModelCardProps> = ({
  model,
  showVaultMediaCounts = false,
  showFavoriteMediaCounts = false,
}) => {
  const { navigate, openEditModel, openDeleteModel, blurMode, toggleModelVault, toggleModelFavorite, vaultUnlocked, openVaultModal } = useApp();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleWindowClick = () => setIsMenuOpen(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    const handleOtherMenuOpen = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== model.id) setIsMenuOpen(false);
    };
    window.addEventListener('click', handleWindowClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('nexus-open-model-menu', handleOtherMenuOpen);
    return () => {
      window.removeEventListener('click', handleWindowClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('nexus-open-model-menu', handleOtherMenuOpen);
    };
  }, [isMenuOpen, model.id]);

  const age = calculateAge(model.birthYear);
  const vaultedPhotoCount = (model.photos || []).filter((p) => Boolean(p.isVaulted)).length;
  const vaultedVideoCount = (model.videos || []).filter((v) => Boolean(v.isVaulted)).length;
  const hasVaultedMedia = vaultedPhotoCount > 0 || vaultedVideoCount > 0;
  const favoritePhotoCount = (model.photos || []).filter(
    (p) => Boolean(p.isFavorite) && (vaultUnlocked || !p.isVaulted)
  ).length;
  const favoriteVideoCount = (model.videos || []).filter(
    (v) => Boolean(v.isFavorite) && (vaultUnlocked || !v.isVaulted)
  ).length;
  const hasFavoriteMedia = favoritePhotoCount > 0 || favoriteVideoCount > 0;

  const isHighlightedVault = Boolean(model.isVaulted) || (showVaultMediaCounts && hasVaultedMedia);
  const isHighlightedFavorite = showFavoriteMediaCounts && (Boolean(model.isFavorite) || hasFavoriteMedia);

  const displayPhotoCount =
    showVaultMediaCounts && !model.isVaulted
      ? vaultedPhotoCount
      : showFavoriteMediaCounts && !model.isFavorite
      ? favoritePhotoCount
      : vaultUnlocked
      ? model.photos?.length || 0
      : (model.photos || []).filter((p) => !p.isVaulted).length;
  const displayVideoCount =
    showVaultMediaCounts && !model.isVaulted
      ? vaultedVideoCount
      : showFavoriteMediaCounts && !model.isFavorite
      ? favoriteVideoCount
      : vaultUnlocked
      ? model.videos?.length || 0
      : (model.videos || []).filter((v) => !v.isVaulted).length;

  const openProfile = () => {
    navigate(
      'model-detail',
      model.id,
      showVaultMediaCounts
        ? { vaultOnly: true }
        : showFavoriteMediaCounts
        ? { favoriteOnly: true }
        : undefined
    );
  };

  return (
    <div
      onClick={openProfile}
      className={`group relative flex flex-col items-center text-center min-w-0 w-full p-3.5 sm:p-4 md:p-5 rounded-3xl bg-zinc-900/50 hover:bg-zinc-900/95 border backdrop-blur-md transition-all duration-300 cursor-pointer hover:shadow-2xl hover:-translate-y-1.5 ${
        isMenuOpen ? 'z-30' : ''
      } ${
        isHighlightedFavorite && !model.isVaulted
          ? 'border-amber-500/50 hover:border-amber-400 hover:shadow-amber-500/20'
          : isHighlightedVault
          ? 'border-emerald-500/50 hover:border-emerald-400 hover:shadow-emerald-500/20'
          : 'border-zinc-800/80 hover:border-emerald-500/50 hover:shadow-emerald-500/15'
      }`}
    >
      {/* Top-Left Passive Status Badges */}
      {(model.isVaulted || (showVaultMediaCounts && hasVaultedMedia) || model.isFavorite || (showFavoriteMediaCounts && hasFavoriteMedia)) && (
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 flex items-center gap-1 z-10 pointer-events-none flex-wrap max-w-[calc(100%-3.75rem)]">
          {(model.isFavorite || (showFavoriteMediaCounts && hasFavoriteMedia)) && (
            <span className="px-1.5 py-1 rounded-lg bg-amber-950/90 border border-amber-500/60 text-amber-400 text-[10px] font-bold shadow-md flex items-center gap-1">
              <Star className={`w-3 h-3 ${model.isFavorite ? 'fill-amber-400 text-amber-400' : 'fill-amber-400/20 text-amber-300'}`} />
              {showFavoriteMediaCounts && !model.isFavorite && hasFavoriteMedia && (
                <span className="hidden sm:inline">Star Media</span>
              )}
            </span>
          )}

          {(model.isVaulted || (showVaultMediaCounts && hasVaultedMedia)) && (
            <span className="px-1.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center gap-1">
              <Shield className="w-3 h-3 fill-emerald-400/20 text-emerald-400" />
              <span className="hidden sm:inline">
                {model.isVaulted ? 'Vault' : 'Vault Media'}
              </span>
            </span>
          )}
        </div>
      )}

      {/* Three-Dot Action Menu (Top Right) */}
      <div
        className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const next = !isMenuOpen;
            if (next) {
              window.dispatchEvent(new CustomEvent('nexus-open-model-menu', { detail: model.id }));
            }
            setIsMenuOpen(next);
          }}
          className={`p-1.5 sm:p-2 rounded-xl border transition-all shadow-lg cursor-pointer ${
            isMenuOpen
              ? 'bg-zinc-800 border-emerald-500/60 text-white'
              : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
          }`}
          title={`${model.name} actions`}
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {isMenuOpen && (
          <div className="absolute right-0 top-10 w-48 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleModelFavorite(model.id);
                setIsMenuOpen(false);
              }}
              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Star className={`w-3.5 h-3.5 ${model.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-amber-400'}`} />
              <span>{model.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(false);
                if (!vaultUnlocked) {
                  openVaultModal();
                } else {
                  toggleModelVault(model.id);
                }
              }}
              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <Shield className={`w-3.5 h-3.5 ${model.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
              <span>
                {!vaultUnlocked
                  ? 'Unlock Vault'
                  : model.isVaulted
                  ? 'Remove from Vault'
                  : 'Add to Vault'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(false);
                openProfile();
              }}
              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-zinc-400" />
              <span>View Profile</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(false);
                openEditModel(model);
              }}
              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Edit Model</span>
            </button>

            <div className="my-1 border-t border-zinc-800" />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(false);
                openDeleteModel(model);
              }}
              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Model</span>
            </button>
          </div>
        )}
      </div>

      {/* Responsive Glowing Circular Profile Avatar */}
      <div className="relative mb-3 sm:mb-3.5 flex justify-center items-center w-full">
        <div className="relative w-full max-w-[140px] sm:max-w-[164px] md:max-w-[180px] lg:max-w-[196px] xl:max-w-[216px] aspect-square">
          <div className="w-full h-full rounded-full p-[3px] bg-gradient-to-tr from-zinc-700 via-zinc-800 to-zinc-700 group-hover:from-emerald-400 group-hover:via-teal-400 group-hover:to-cyan-400 transition-all duration-500 shadow-xl group-hover:shadow-emerald-500/30">
            <div className="w-full h-full rounded-full overflow-hidden bg-zinc-950">
              <img
                src={
                  resolveMediaUrl(model.avatarUrl) ||
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80'
                }
                alt={model.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''
                  }`}
                loading="lazy"
              />
            </div>
          </div>

          {/* Small-side Floating Country Flag Badge */}
          {model.nationality && (
            <div
              className="absolute bottom-0 right-0 sm:right-1 px-1.5 py-0.5 min-w-7 sm:min-w-8 h-7 sm:h-8 rounded-full bg-zinc-950 border-2 border-zinc-800 flex items-center justify-center text-xs sm:text-sm shadow-xl group-hover:scale-110 group-hover:border-emerald-500/60 transition-all z-10"
              title={model.nationality || 'Nationality'}
            >
              <CountryFlag nationality={model.nationality} size="xs" />
            </div>
          )}
        </div>
      </div>

      {/* Performer Name */}
      <h3 className="font-bold text-base md:text-lg text-zinc-100 group-hover:text-emerald-400 transition-colors truncate max-w-full tracking-tight">
        {model.name}
      </h3>

      {/* Role Pill */}
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
        <span className="px-2.5 py-0.5 rounded-full bg-zinc-800/80 border border-zinc-700/60 text-zinc-300 font-semibold">
          {model.role || 'Actress'}
        </span>
      </div>

      {/* Nationality & Birth Year Details */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
        {model.nationality && (
          <span className="text-zinc-300 font-medium flex items-center gap-1.5">
            <CountryFlag nationality={model.nationality} size="xs" />
            <span>{model.nationality}</span>
          </span>
        )}

        {model.birthYear && (
          <span className="flex items-center gap-1 text-zinc-400">
            <Calendar className="w-3.5 h-3.5 text-zinc-500" />
            <span>{model.birthYear}</span>
            {age && <span className="text-zinc-500 font-mono">({age}y)</span>}
          </span>
        )}
      </div>

      {/* Media Count Footer Indicators */}
      <div className="mt-3.5 pt-3 w-full border-t border-zinc-800/70 flex items-center justify-center gap-4 text-xs text-zinc-400 group-hover:text-zinc-300 transition-colors font-medium">
        <span className="flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span>{displayPhotoCount}</span>
        </span>
        <span className="text-zinc-600">•</span>
        <span className="flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-amber-400" />
          <span>{displayVideoCount}</span>
        </span>
      </div>
    </div>
  );
};