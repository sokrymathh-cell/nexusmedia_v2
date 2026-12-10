import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Photo, Model } from '../types';
import { resolveMediaUrl } from '../utils/helpers';

export const LightboxModal: React.FC = () => {
  const { 
    currentRoute,
    activeLightboxPhoto, 
    lightboxModelId, 
    closeLightbox, 
    allPhotos, 
    models, 
    blurMode,
    vaultUnlocked,
    modelDetailVaultOnly,
    modelDetailFavoriteOnly
  } = useApp();

  // Scope mode: 'model' (only photos for active model ID) vs 'all' (all photos)
  const isModelDetailScope = currentRoute === 'model-detail' && !!lightboxModelId;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isPlayingSlideshow, setIsPlayingSlideshow] = useState(false);
  
  // Hide thumbnails by default for pure full screen photo viewing
  const [showThumbnails, setShowThumbnails] = useState(false);
  const thumbnailScrollRef = useRef<HTMLDivElement>(null);

  // Touch gesture support for mobile/tablet swipe
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Active Model Resolution by Model ID - ONLY active when on model-detail page
  const activeModelId = isModelDetailScope ? (lightboxModelId || activeLightboxPhoto?.modelId || null) : null;
  const currentModel: Model | undefined = useMemo(() => {
    if (!activeModelId) return undefined;
    return models.find((m) => m.id === activeModelId);
  }, [models, activeModelId]);

  // Compute active photo set based on context
  const activePhotoList: Photo[] = useMemo(() => {
    if (isModelDetailScope && currentModel && currentModel.photos && currentModel.photos.length > 0) {
      const visibleModelPhotos = currentModel.photos.filter((p) => {
        if (!vaultUnlocked && p.isVaulted) return false;
        if (modelDetailVaultOnly && !currentModel.isVaulted) return Boolean(p.isVaulted);
        if (modelDetailFavoriteOnly && !currentModel.isFavorite) return Boolean(p.isFavorite);
        return true;
      });
      const mapped = visibleModelPhotos.map((p) => ({
        ...p,
        modelId: currentModel.id,
        modelName: currentModel.name,
        modelAvatar: currentModel.avatarUrl,
      }));
      // If activeLightboxPhoto is avatar or not in currentModel.photos, include it
      const hasActive = mapped.some((p) => p.id === activeLightboxPhoto?.id || p.url === activeLightboxPhoto?.url);
      if (!hasActive && activeLightboxPhoto && (vaultUnlocked || !activeLightboxPhoto.isVaulted)) {
        return [activeLightboxPhoto, ...mapped];
      }
      return mapped;
    }
    
    // In Photos Page / Gallery Page: Browse all gallery photos cleanly
    if (
      activeLightboxPhoto &&
      (vaultUnlocked || !activeLightboxPhoto.isVaulted) &&
      !allPhotos.some((p) => p.id === activeLightboxPhoto.id || p.url === activeLightboxPhoto.url)
    ) {
      return [activeLightboxPhoto, ...allPhotos];
    }
    return allPhotos;
  }, [isModelDetailScope, currentModel, allPhotos, activeLightboxPhoto, vaultUnlocked, modelDetailVaultOnly, modelDetailFavoriteOnly]);

  // Sync index when active photo or photo list changes
  useEffect(() => {
    if (activeLightboxPhoto && activePhotoList.length > 0) {
      const idx = activePhotoList.findIndex((p) => p.id === activeLightboxPhoto.id || p.url === activeLightboxPhoto.url);
      if (idx !== -1) {
        setCurrentIndex(idx);
      } else {
        setCurrentIndex(0);
      }
    }
  }, [activeLightboxPhoto, activePhotoList]);

  // Navigation handlers
  const handlePrev = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : activePhotoList.length - 1));
  }, [activePhotoList.length]);

  const handleNext = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev < activePhotoList.length - 1 ? prev + 1 : 0));
  }, [activePhotoList.length]);

  // Touch Swipe Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > 40) {
      // Swiped Left -> View Next
      handleNext();
    } else if (distance < -40) {
      // Swiped Right -> View Previous
      handlePrev();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Scroll active thumbnail into view when shown
  useEffect(() => {
    if (showThumbnails && thumbnailScrollRef.current) {
      const activeEl = thumbnailScrollRef.current.children[currentIndex] as HTMLElement | undefined;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [currentIndex, showThumbnails]);

  // Slideshow auto-advance
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlayingSlideshow && activePhotoList.length > 1) {
      interval = setInterval(() => {
        handleNext();
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [isPlayingSlideshow, activePhotoList.length, handleNext]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing inside input / textarea
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlayingSlideshow((prev) => !prev);
      } else if (e.key === 'z' || e.key === 'Z' || e.key === 'f' || e.key === 'F') {
        setIsZoomed((prev) => !prev);
      }
    };

    if (activeLightboxPhoto) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'auto';
    };
  }, [activeLightboxPhoto, handleNext, handlePrev, closeLightbox]);

  if (!activeLightboxPhoto || activePhotoList.length === 0) return null;

  const currentPhoto: Photo = activePhotoList[currentIndex] || activeLightboxPhoto;

  return (
    <div 
      id="lightbox-full-view-modal"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 backdrop-blur-2xl animate-in fade-in duration-200 select-none overflow-hidden"
    >

      {/* Main Center Fullscreen Image Stage */}
      <div 
        className="relative flex-1 flex items-center justify-center p-2 sm:p-4 overflow-hidden select-none"
        onClick={closeLightbox}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Large Prominent Left & Right Navigation Arrows */}
        {activePhotoList.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              className="absolute left-3 sm:left-6 md:left-8 z-30 p-3.5 sm:p-4 md:p-5 rounded-2xl bg-zinc-950/85 hover:bg-emerald-500 text-white hover:text-zinc-950 border border-zinc-700/80 hover:border-emerald-400 shadow-2xl transition-all hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-md group"
              title="Previous Photo (Left Arrow / A)"
            >
              <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8 group-hover:-translate-x-1 transition-transform" />
            </button>

            <button
              onClick={handleNext}
              className="absolute right-3 sm:right-6 md:right-8 z-30 p-3.5 sm:p-4 md:p-5 rounded-2xl bg-zinc-950/85 hover:bg-emerald-500 text-white hover:text-zinc-950 border border-zinc-700/80 hover:border-emerald-400 shadow-2xl transition-all hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-md group"
              title="Next Photo (Right Arrow / D)"
            >
              <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8 group-hover:translate-x-1 transition-transform" />
            </button>
          </>
        )}

        {/* Fullscreen Photo Display Container */}
        <div 
          className={`relative max-w-full max-h-full flex flex-col items-center justify-center transition-all duration-300 ${
            isZoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setIsZoomed(!isZoomed);
          }}
        >
          <img
            key={currentPhoto.url}
            src={resolveMediaUrl(currentPhoto.url)}
            alt={currentPhoto.description || currentPhoto.modelName || 'Photo'}
            referrerPolicy="no-referrer"
            className={`max-w-[95vw] max-h-[78vh] sm:max-h-[82vh] md:max-h-[86vh] object-contain rounded-2xl sm:rounded-3xl shadow-2xl transition-all duration-300 ${
              blurMode ? 'blur-active-media' : ''
            }`}
          />

          {/* Bottom Caption Pill */}
          {currentPhoto.description && (
            <p className="mt-3 text-xs sm:text-sm text-zinc-200 text-center max-w-xl bg-zinc-950/85 px-5 py-2 rounded-full border border-zinc-800 backdrop-blur-md shadow-xl pointer-events-none font-medium">
              {currentPhoto.description}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Thumbnail Strip - Hidden by default */}
      <div className="relative z-30 bg-gradient-to-t from-black/95 via-black/90 to-black/60 border-t border-zinc-800/80 px-4 sm:px-6 py-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <span>
              {isModelDetailScope && currentModel
                ? `Photos of ${currentModel.name} (${activePhotoList.length})`
                : `Gallery Photos (${activePhotoList.length})`}
            </span>
            <span className="hidden sm:inline text-zinc-600">•</span>
            <span className="hidden sm:inline text-[11px] text-zinc-500 font-normal">
              Press <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded border border-zinc-700 text-zinc-300">←</kbd> / <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded border border-zinc-700 text-zinc-300">→</kbd> to navigate
            </span>
          </div>

          <button
            onClick={() => setShowThumbnails((prev) => !prev)}
            className="text-[11px] text-zinc-300 hover:text-emerald-400 font-medium transition-colors cursor-pointer px-3 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800"
          >
            {showThumbnails ? 'Hide Thumbnails' : 'Show Thumbnails'}
          </button>
        </div>

        {showThumbnails && (
          <div 
            ref={thumbnailScrollRef}
            className="flex items-center gap-2.5 overflow-x-auto pt-2 pb-1 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent animate-in fade-in duration-200"
          >
            {activePhotoList.map((photo, idx) => {
              const isSelected = idx === currentIndex;
              return (
                <button
                  key={photo.id || `thumb-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                  className={`relative flex-shrink-0 w-14 h-16 sm:w-16 sm:h-20 rounded-xl overflow-hidden border-2 transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'border-emerald-400 scale-105 shadow-lg shadow-emerald-500/30 ring-2 ring-emerald-500/40'
                      : 'border-zinc-800 opacity-60 hover:opacity-100 hover:border-zinc-600'
                  }`}
                  title={`Photo #${idx + 1}`}
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt={`Thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${blurMode ? 'blur-active-media' : ''}`}
                    loading="lazy"
                  />
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-white bg-black/80 px-1 rounded">
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
