import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Heart, 
  Share2, 
  ChevronUp, 
  ChevronDown, 
  Shuffle, 
  Clapperboard, 
  ExternalLink, 
  Check, 
  Film, 
  Radio, 
  HardDrive, 
  Code,
  Maximize,
  Minimize,
  ArrowLeft,
  Database,
  RefreshCw,
  Scaling
} from 'lucide-react';
import Hls from 'hls.js';
import { useApp } from '../context/AppContext';
import { Video } from '../types';
import { 
  resolveMediaUrl, 
  resolveVideoCoverUrl, 
  detectVideoEngine, 
  cleanPathOrUrl, 
  isLocalPcPath 
} from '../utils/helpers';

// Helper to convert any URL or embed code to a safe iframe embed src
function getIframeSrc(inputUrlOrCode: string): string | null {
  if (!inputUrlOrCode) return null;
  const str = inputUrlOrCode.trim();

  const iframeSrcMatch = str.match(/src=["']([^"']+)["']/i);
  if (iframeSrcMatch && iframeSrcMatch[1]) {
    return iframeSrcMatch[1];
  }

  const ytMatch = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&mute=1&rel=0`;
  }

  const vimeoMatch = str.match(/(?:vimeo\.com\/(?:video\/)?)([0-9]+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1`;
  }

  const dailyMatch = str.match(/(?:dailymotion\.com\/(?:video|embed\/video)\/)([a-zA-Z0-9]+)/);
  if (dailyMatch && dailyMatch[1]) {
    return `https://www.dailymotion.com/embed/video/${dailyMatch[1]}?autoplay=1&mute=1`;
  }

  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str;
  }

  return str;
}

function formatReelTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const ReelsPage: React.FC = () => {
  const { allVideos, models, navigate, openVideoPlayer, blurMode, activeVideo, searchModalOpen } = useApp();
  
  const [shuffledVideos, setShuffledVideos] = useState<Video[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(true); // Default muted for browser autoplay policies
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isLiked, setIsLiked] = useState<boolean>(false);
  const [likesCount, setLikesCount] = useState<number>(88);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [isFullscreenMode, setIsFullscreenMode] = useState<boolean>(false);
  const [frameMode, setFrameMode] = useState<'contain' | 'cover'>('contain');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mutedRef = useRef<boolean>(isMuted);
  mutedRef.current = isMuted;
  const nativeFsEnteredRef = useRef<boolean>(false);
  const hasInitializedFeedRef = useRef<boolean>(false);
  const loadedStreamKeyRef = useRef<string>('');

  // Fisher-Yates Shuffle helper
  const shuffleArray = useCallback((array: Video[]): Video[] => {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, []);

  // Initialize shuffled videos list once; on background updates sync items without interrupting playback
  useEffect(() => {
    if (allVideos.length === 0) {
      hasInitializedFeedRef.current = false;
      setShuffledVideos([]);
      setCurrentIndex(0);
      return;
    }

    if (!hasInitializedFeedRef.current) {
      hasInitializedFeedRef.current = true;
      setShuffledVideos(shuffleArray(allVideos));
      setCurrentIndex(0);
      return;
    }

    setShuffledVideos((prev) => {
      const latestById = new Map(allVideos.map((v) => [v.id, v]));
      const updated = prev
        .map((v) => latestById.get(v.id))
        .filter((v): v is Video => Boolean(v));

      const existingIds = new Set(updated.map((v) => v.id));
      const added = allVideos.filter((v) => !existingIds.has(v.id));

      return added.length > 0 ? [...updated, ...added] : updated.length > 0 ? updated : shuffleArray(allVideos);
    });
  }, [allVideos, shuffleArray]);

  const currentVideo = shuffledVideos[currentIndex];
  const currentVideoId = currentVideo?.id;
  const currentVideoUrl = currentVideo?.url || '';
  const currentModel = currentVideo 
    ? models.find((m) => m.id === currentVideo.modelId || m.name === currentVideo.modelName)
    : null;

  const engineType = currentVideo ? detectVideoEngine(currentVideo) : 'MP4';
  const mediaUrl = currentVideo ? resolveMediaUrl(currentVideoUrl) : '';
  const normalizedEngine = (engineType || '').toString().toLowerCase();

  // Reset likes count and timeline progress only when active video ID actually changes
  useEffect(() => {
    if (currentVideoId && currentVideo) {
      setIsLiked(false);
      setLikesCount(currentVideo.views ? Math.floor(currentVideo.views * 0.45) + 14 : 88);
      setLoadError(false);
      setCurrentTime(0);
      setDuration(0);
      setBufferedEnd(0);
    }
  }, [currentVideoId]);

  // Setup HLS or standard Video HTML5 player only when active video ID/URL changes
  useEffect(() => {
    if (!currentVideoId || normalizedEngine === 'if') {
      loadedStreamKeyRef.current = '';
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    const clean = cleanPathOrUrl(currentVideoUrl);
    const isTs = clean.match(/\.(ts|m2ts)$/i) !== null;
    const isHlsStream = normalizedEngine === 'm3u8' || clean.includes('.m3u8') || isTs;
    const streamSrc = isTs && isLocalPcPath(clean)
      ? `/api/video/hls.m3u8?path=${encodeURIComponent(clean)}`
      : mediaUrl;

    const streamKey = `${currentVideoId}::${streamSrc}::${normalizedEngine}::${reloadNonce}`;
    if (loadedStreamKeyRef.current === streamKey) {
      return;
    }
    loadedStreamKeyRef.current = streamKey;
    setLoadError(false);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!streamSrc) {
      setLoadError(true);
      return;
    }

    videoEl.muted = mutedRef.current;

    if (isHlsStream) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          startLevel: -1,
          backBufferLength: 90,
          maxBufferLength: 60,
          fragLoadingTimeOut: 20000,
          manifestLoadingTimeOut: 15000,
        });
        hlsRef.current = hls;
        hls.loadSource(streamSrc);
        hls.attachMedia(videoEl);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        });
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data && data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                hls.recoverMediaError();
                break;
              default:
                if (isTs && mediaUrl) {
                  hls.destroy();
                  hlsRef.current = null;
                  videoEl.src = mediaUrl;
                  videoEl.load();
                  videoEl.play().then(() => setIsPlaying(true)).catch(() => setLoadError(true));
                } else {
                  setLoadError(true);
                  hls.destroy();
                  hlsRef.current = null;
                }
                break;
            }
          }
        });
      } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = streamSrc;
        videoEl.load();
        videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      } else {
        videoEl.src = mediaUrl;
        videoEl.load();
        videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      }
    } else {
      videoEl.src = streamSrc;
      videoEl.load();
      videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentVideoId, currentVideoUrl, mediaUrl, normalizedEngine, reloadNonce]);

  // Sync mute state on video element without reloading stream
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Keep fullscreen state synced with native ESC/exit events
  useEffect(() => {
    const handleFsChange = () => {
      if (document.fullscreenElement) {
        nativeFsEnteredRef.current = true;
      } else if (nativeFsEnteredRef.current) {
        nativeFsEnteredRef.current = false;
        setIsFullscreenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Handle advancing to next reel via button or keyboard
  const handleNextReel = useCallback(() => {
    if (allVideos.length === 0) return;
    if (shuffledVideos.length <= 1 && allVideos.length <= 1) {
      setCurrentIndex(0);
      return;
    }
    setShuffledVideos((prev) => {
      if (currentIndex >= prev.length - 2) {
        return [...prev, ...shuffleArray(allVideos)];
      }
      return prev;
    });
    setCurrentIndex((prev) => prev + 1);
  }, [currentIndex, shuffledVideos.length, allVideos, shuffleArray]);

  const handlePrevReel = useCallback(() => {
    setCurrentIndex((prev) => {
      if (prev > 0) return prev - 1;
      return shuffledVideos.length > 1 ? shuffledVideos.length - 1 : 0;
    });
  }, [shuffledVideos.length]);

  const handleShuffleNewBatch = () => {
    if (allVideos.length > 0) {
      setShuffledVideos(shuffleArray(allVideos));
      setCurrentIndex(0);
    }
  };

  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    if (!isScrubbing) {
      setCurrentTime(el.currentTime || 0);
    }
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
    if (el.buffered.length > 0) {
      try {
        setBufferedEnd(el.buffered.end(el.buffered.length - 1));
      } catch {}
    }
  };

  const seekToPointer = (clientX: number) => {
    const el = videoRef.current;
    const bar = timelineRef.current;
    if (!el || !bar || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetTime = ratio * el.duration;
    el.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const handleTimelinePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    seekToPointer(e.clientX);
  };

  const handleTimelinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    seekToPointer(e.clientX);
  };

  const handleTimelinePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    seekToPointer(e.clientX);
    setIsScrubbing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleLikeToggle = () => {
    if (isLiked) {
      setIsLiked(false);
      setLikesCount((prev) => prev - 1);
    } else {
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleModelClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentModel) {
      navigate('model-detail', currentModel.id);
    }
  };

  const toggleContainerFullscreen = () => {
    if (!isFullscreenMode) {
      setIsFullscreenMode(true);
      if (containerRef.current && !document.fullscreenElement) {
        containerRef.current.requestFullscreen().catch(() => {});
      }
    } else {
      setIsFullscreenMode(false);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  // Keyboard Navigation (ArrowUp / ArrowDown / PageUp / PageDown / Space Play-Pause / Mute)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeVideo || searchModalOpen) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        e.stopPropagation();
        handleNextReel();
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        e.stopPropagation();
        handlePrevReel();
      } else if (e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        togglePlayPause();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [handleNextReel, handlePrevReel, activeVideo, searchModalOpen, isPlaying]);

  if (allVideos.length === 0) {
    return (
      <div className="w-full h-full py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-zinc-900 border border-zinc-800 text-rose-400 flex items-center justify-center mx-auto shadow-inner">
          <Clapperboard className="w-8 h-8 animate-bounce" />
        </div>
        <h3 className="text-xl font-bold text-zinc-100">No Videos Found for Reels Feed</h3>
        <p className="text-xs text-zinc-400 max-w-sm mx-auto">
          Add videos in the Admin Studio or connect PostgreSQL database to auto-play Reels.
        </p>
      </div>
    );
  }

  const iframeSrc = currentVideo ? getIframeSrc(currentVideo.url) : null;

  return (
    <div 
      ref={containerRef}
      className={`relative w-full ${
        isFullscreenMode 
          ? 'h-[100dvh] w-screen fixed inset-0 z-50 bg-black' 
          : 'h-[calc(100dvh-3.5rem-4rem)] sm:h-[calc(100dvh-4rem-4rem)] md:h-[calc(100dvh-4rem)] bg-black'
      } overflow-hidden flex items-center justify-center select-none transition-all`}
    >
      {/* 1. RESPONSIVE VIDEO / IFRAME STAGE */}
      {currentVideo && (
        <div className="absolute inset-0 w-full h-full bg-black flex items-center justify-center overflow-hidden">
          {normalizedEngine === 'if' && iframeSrc ? (
            <iframe
              key={`${currentVideo.id}-${reloadNonce}`}
              src={iframeSrc}
              title={currentVideo.title}
              className={`border-0 pointer-events-auto ${
                frameMode === 'contain'
                  ? 'w-full h-full max-w-5xl max-h-full aspect-video'
                  : 'w-full h-full'
              } ${blurMode ? 'blur-md hover:blur-none transition-all duration-300' : ''}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              ref={videoRef}
              loop
              playsInline
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onLoadedMetadata={() => {
                setLoadError(false);
                if (videoRef.current && Number.isFinite(videoRef.current.duration)) {
                  setDuration(videoRef.current.duration);
                }
              }}
              onDurationChange={() => {
                if (videoRef.current && Number.isFinite(videoRef.current.duration)) {
                  setDuration(videoRef.current.duration);
                }
              }}
              onTimeUpdate={handleVideoTimeUpdate}
              onError={() => setLoadError(true)}
              onClick={togglePlayPause}
              className={`w-full h-full max-w-full max-h-full ${
                frameMode === 'contain' ? 'object-contain' : 'object-cover'
              } cursor-pointer ${blurMode ? 'blur-md hover:blur-none transition-all duration-300' : ''}`}
              poster={resolveVideoCoverUrl(currentVideo)}
            />
          )}

          {/* Small Facebook Reels-style Bottom Video Timeline Scrubber */}
          {normalizedEngine !== 'if' && !loadError && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute bottom-0 left-0 right-0 z-30 px-3 sm:px-5 pb-2.5 pt-8 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-auto group transition-opacity duration-200 ${
                isScrubbing ? 'opacity-100' : 'opacity-0 hover:opacity-100 focus-within:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-white/90 mb-1.5 px-0.5 drop-shadow">
                <span className="tabular-nums">{formatReelTime(currentTime)}</span>
                <span className="tabular-nums text-white/65">{duration > 0 ? formatReelTime(duration) : '--:--'}</span>
              </div>
              <div
                ref={timelineRef}
                role="slider"
                aria-label="Video timeline"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration || 0)}
                aria-valuenow={Math.round(currentTime)}
                onPointerDown={handleTimelinePointerDown}
                onPointerMove={handleTimelinePointerMove}
                onPointerUp={handleTimelinePointerUp}
                onPointerCancel={handleTimelinePointerUp}
                className="relative w-full py-1.5 cursor-pointer touch-none"
              >
                <div className={`relative w-full ${isScrubbing ? 'h-1.5' : 'h-[3px] group-hover:h-1.5'} rounded-full bg-white/25 overflow-visible transition-all duration-150`}>
                  {/* Buffered Track */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-white/35 transition-[width] duration-150"
                    style={{
                      width: `${duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0}%`,
                    }}
                  />
                  {/* Played Progress Track */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]"
                    style={{
                      width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%`,
                    }}
                  >
                    <span
                      className={`absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 rounded-full bg-white shadow-md transition-transform duration-150 ${
                        isScrubbing ? 'w-3 h-3 scale-100' : 'w-2.5 h-2.5 scale-0 group-hover:scale-100'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Fallback Poster Background if Video Loading Error */}
          {loadError && (
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-900/90 to-zinc-950 flex flex-col items-center justify-center p-6 text-center space-y-3 z-10">
              <img
                src={resolveVideoCoverUrl(currentVideo)}
                alt={currentVideo.title}
                className="absolute inset-0 w-full h-full object-cover opacity-20 blur-sm"
              />
              <div className="relative z-10 p-3 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Film className="w-8 h-8 animate-pulse" />
              </div>
              <div className="relative z-10">
                <h4 className="text-sm md:text-base font-bold text-zinc-100">{currentVideo.title}</h4>
                <p className="text-xs text-zinc-400 mt-1 font-mono">
                  {currentVideo.videoType || 'Local Stream'} • Click below to retry or open dedicated player
                </p>
              </div>
              <div className="relative z-10 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Retry</span>
                </button>
                <button
                  onClick={() => openVideoPlayer(currentVideo)}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Dedicated Player</span>
                </button>
                <button
                  onClick={handleNextReel}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/90 hover:bg-rose-400 text-white text-xs font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-2"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>Next Reel</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. TOP OVERLAY HEADER BAR */}
      <div className="absolute top-0 left-0 right-0 z-30 p-3 sm:p-4 md:p-6 flex items-center justify-between gap-2 text-white pointer-events-auto">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold transition-all backdrop-blur-md active:scale-95 shadow-md shrink-0"
            title="Return to Main Directory Home"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Directory</span>
          </button>

          <div className="px-2.5 sm:px-3 py-1 rounded-full bg-rose-500/90 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-rose-950/50 shrink-0">
            <Radio className="w-3.5 h-3.5" />
            <span>REELS</span>
          </div>

          <span className="text-xs md:text-sm text-zinc-300 font-mono hidden sm:inline-block whitespace-nowrap">
            Reel #{currentIndex + 1} / {shuffledVideos.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Active Engine Type Badge */}
          {currentVideo && (
            <span className="hidden md:flex px-2.5 py-1 rounded-xl bg-zinc-900/80 border border-zinc-700/80 text-xs text-zinc-200 font-mono uppercase items-center gap-1.5 backdrop-blur-md">
              {normalizedEngine === 'database' && <Database className="w-3.5 h-3.5 text-emerald-400" />}
              {normalizedEngine === 'm3u8' && <Radio className="w-3.5 h-3.5 text-cyan-400" />}
              {normalizedEngine === 'local pc' && <HardDrive className="w-3.5 h-3.5 text-emerald-400" />}
              {normalizedEngine === 'if' && <Code className="w-3.5 h-3.5 text-amber-400" />}
              {normalizedEngine === 'mp4' && <Film className="w-3.5 h-3.5 text-purple-400" />}
              <span>{currentVideo.videoType || engineType}</span>
            </span>
          )}

          {/* Video Frame Fit / Fill Toggle */}
          <button
            onClick={() => setFrameMode((prev) => (prev === 'contain' ? 'cover' : 'contain'))}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 shadow-lg backdrop-blur-md ${
              frameMode === 'contain'
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900/80 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
            }`}
            title={frameMode === 'contain' ? 'Showing full video frame (Fit). Click to Fill screen' : 'Filling screen (Cover). Click to Fit full frame'}
          >
            <Scaling className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{frameMode === 'contain' ? 'Fit Frame' : 'Fill Screen'}</span>
          </button>

          {/* Shuffle New Batch */}
          <button
            onClick={handleShuffleNewBatch}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-amber-400 text-xs font-bold transition-all active:scale-95 shadow-lg backdrop-blur-md"
            title="Reshuffle All Videos Randomly"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Shuffle</span>
          </button>

          {/* Full Screen Mode Toggle */}
          <button
            onClick={toggleContainerFullscreen}
            className="p-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-all backdrop-blur-md active:scale-95"
            title={isFullscreenMode ? 'Exit Full Screen' : 'Full Screen Reel'}
          >
            {isFullscreenMode ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 3. RIGHT FLOATING ACTIONS COLUMN (Facebook Reels Style) */}
      <div className="absolute right-3 sm:right-4 md:right-6 bottom-20 sm:bottom-24 z-30 flex flex-col items-center gap-3 sm:gap-4 text-white pointer-events-auto">
        {/* Model Profile Avatar */}
        {currentModel && (
          <button
            onClick={handleModelClick}
            className="relative group focus:outline-none"
            title={`View ${currentModel.name}'s Profile`}
          >
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-rose-500 to-indigo-500 shadow-2xl group-hover:scale-110 transition-transform">
              <img
                src={currentModel.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                alt={currentModel.name}
                className="w-full h-full rounded-full object-cover border-2 border-zinc-950"
              />
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-emerald-500 border border-zinc-950 text-[9px] font-black text-zinc-950 shadow">
              ✓
            </div>
          </button>
        )}

        {/* Like Button */}
        <button
          onClick={handleLikeToggle}
          className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
        >
          <div className={`p-2.5 sm:p-3.5 rounded-full backdrop-blur-md border transition-all ${
            isLiked 
              ? 'bg-rose-500 text-white border-rose-400 shadow-xl shadow-rose-500/40' 
              : 'bg-zinc-900/80 text-zinc-200 border-zinc-700/80 hover:bg-zinc-800'
          }`}>
            <Heart className={`w-5 h-5 sm:w-6 sm:h-6 ${isLiked ? 'fill-current scale-110' : ''}`} />
          </div>
          <span className="text-[11px] sm:text-xs font-bold tracking-tight text-zinc-200 drop-shadow-md">
            {likesCount}
          </span>
        </button>

        {/* Share Button */}
        <button
          onClick={handleShare}
          className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
        >
          <div className="p-2.5 sm:p-3.5 rounded-full bg-zinc-900/80 text-zinc-200 border border-zinc-700/80 hover:bg-zinc-800 backdrop-blur-md shadow-xl">
            {copiedLink ? <Check className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" /> : <Share2 className="w-5 h-5 sm:w-6 sm:h-6" />}
          </div>
          <span className="text-[11px] sm:text-xs font-bold tracking-tight text-zinc-200 drop-shadow-md">
            {copiedLink ? 'Copied!' : 'Share'}
          </span>
        </button>

        {/* Global Mute / Unmute Button */}
        <button
          onClick={() => setIsMuted(!isMuted)}
          className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
          title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          <div className={`p-2.5 sm:p-3.5 rounded-full backdrop-blur-md border transition-all ${
            isMuted 
              ? 'bg-amber-500/95 text-zinc-950 border-amber-400 shadow-xl shadow-amber-500/40' 
              : 'bg-zinc-900/80 text-zinc-200 border-zinc-700/80 hover:bg-zinc-800'
          }`}>
            {isMuted ? <VolumeX className="w-5 h-5 sm:w-6 sm:h-6" /> : <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />}
          </div>
          <span className="text-[10px] sm:text-[11px] font-bold text-zinc-300 drop-shadow-md">
            {isMuted ? 'Muted' : 'Sound'}
          </span>
        </button>

        {/* Play / Pause Toggle Button */}
        {normalizedEngine !== 'if' && (
          <button
            onClick={togglePlayPause}
            className="p-2.5 sm:p-3.5 rounded-full bg-zinc-900/80 text-zinc-200 border border-zinc-700/80 hover:bg-zinc-800 backdrop-blur-md shadow-xl active:scale-90 transition-transform"
          >
            {isPlaying ? <Pause className="w-5 h-5 sm:w-6 sm:h-6" /> : <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current text-emerald-400" />}
          </button>
        )}

        {/* Navigation Buttons: Next & Previous Reel */}
        <div className="flex flex-col gap-2 pt-1">
          <button
            onClick={handlePrevReel}
            className="p-2 sm:p-2.5 rounded-2xl bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/80 backdrop-blur-md active:scale-95 transition-all shadow-lg"
            title="Previous Reel (ArrowUp)"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            onClick={handleNextReel}
            className="p-2 sm:p-2.5 rounded-2xl bg-rose-500/90 hover:bg-rose-400 text-white border border-rose-400 backdrop-blur-md active:scale-95 transition-all shadow-xl shadow-rose-950/50"
            title="Next Reel (ArrowDown)"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
