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
  Maximize2, 
  Check, 
  Film, 
  Radio, 
  HardDrive, 
  Code,
  Maximize,
  Minimize,
  ArrowLeft,
  Database
} from 'lucide-react';
import Hls from 'hls.js';
import { useApp } from '../context/AppContext';
import { Video, Model } from '../types';
import { resolveMediaUrl, resolveVideoCoverUrl, detectVideoEngine, getCountryFlag } from '../utils/helpers';
import { CountryFlag } from '../components/CountryFlag';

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

export const ReelsPage: React.FC = () => {
  const { allVideos, models, navigate, selectModel, openVideoModal, blurMode } = useApp();
  
  const [shuffledVideos, setShuffledVideos] = useState<Video[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(true); // Default muted for browser autoplay policies
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isLiked, setIsLiked] = useState<boolean>(false);
  const [likesCount, setLikesCount] = useState<number>(88);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [isFullscreenMode, setIsFullscreenMode] = useState<boolean>(true); // DEFAULT FULL SCREEN MODE!

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Fisher-Yates Shuffle helper
  const shuffleArray = useCallback((array: Video[]): Video[] => {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, []);

  // Initialize shuffled videos list
  useEffect(() => {
    if (allVideos.length > 0) {
      setShuffledVideos(shuffleArray(allVideos));
      setCurrentIndex(0);
    }
  }, [allVideos, shuffleArray]);

  const currentVideo = shuffledVideos[currentIndex];
  const currentModel = currentVideo 
    ? models.find((m) => m.id === currentVideo.modelId || m.name === currentVideo.modelName)
    : null;

  const engineType = currentVideo ? detectVideoEngine(currentVideo) : 'MP4';
  const mediaUrl = currentVideo ? resolveMediaUrl(currentVideo.url) : '';
  const normalizedEngine = (engineType || '').toString().toLowerCase();

  // Reset likes count per video
  useEffect(() => {
    if (currentVideo) {
      setIsLiked(false);
      setLikesCount(currentVideo.views ? Math.floor(currentVideo.views * 0.45) + 14 : 88);
      setLoadError(false);
    }
  }, [currentIndex, currentVideo]);

  // Setup HLS or standard Video HTML5 player for the current video
  useEffect(() => {
    if (!currentVideo) return;

    setLoadError(false);
    const videoEl = videoRef.current;
    if (!videoEl) return;

    videoEl.muted = isMuted;

    if (normalizedEngine === 'm3u8') {
      if (Hls.isSupported()) {
        if (hlsRef.current) {
          hlsRef.current.destroy();
        }
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          startLevel: -1,
        });
        hlsRef.current = hls;
        hls.loadSource(mediaUrl);
        hls.attachMedia(videoEl);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        });
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            setLoadError(true);
          }
        });
      } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = mediaUrl;
        videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      }
    } else if (normalizedEngine === 'mp4' || normalizedEngine === 'local pc' || normalizedEngine === 'database') {
      videoEl.src = mediaUrl;
      videoEl.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentIndex, currentVideo, mediaUrl, normalizedEngine, isMuted]);

  // Sync mute state on video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Handle advancing to next reel non-stop
  const handleNextReel = useCallback(() => {
    setShuffledVideos((prev) => {
      if (currentIndex >= prev.length - 2) {
        // Infinite non-stop feed: append another shuffled batch!
        return [...prev, ...shuffleArray(allVideos)];
      }
      return prev;
    });
    setCurrentIndex((prev) => prev + 1);
  }, [currentIndex, allVideos, shuffleArray]);

  const handlePrevReel = useCallback(() => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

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
      selectModel(currentModel);
      navigate('model-detail');
    }
  };

  const toggleContainerFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreenMode(true)).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreenMode(false)).catch(() => {});
      }
    }
  };

  // Keyboard Navigation (ArrowUp / ArrowDown / Space / Mute)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        handleNextReel();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrevReel();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextReel, handlePrevReel]);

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
          ? 'h-screen fixed inset-0 z-50 bg-black' 
          : 'h-[calc(100vh-61px)] md:h-[calc(100vh-61px)] bg-black'
      } overflow-hidden flex items-center justify-center select-none transition-all`}
    >
      {/* 1. FULL SCREEN VIDEO / IFRAME PLAYER */}
      {currentVideo && (
        <div className="absolute inset-0 w-full h-full bg-black flex items-center justify-center">
          {normalizedEngine === 'if' && iframeSrc ? (
            <iframe
              src={iframeSrc}
              title={currentVideo.title}
              className={`w-full h-full border-0 pointer-events-auto ${blurMode ? 'blur-md hover:blur-none transition-all duration-300' : ''}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              ref={videoRef}
              loop={false}
              playsInline
              onEnded={handleNextReel} // AUTO-PLAY NEXT RANDOM REEL NON-STOP ON FINISH!
              onError={() => setLoadError(true)}
              onClick={togglePlayPause}
              className={`w-full h-full object-cover cursor-pointer ${blurMode ? 'blur-md hover:blur-none transition-all duration-300' : ''}`}
              poster={resolveVideoCoverUrl(currentVideo)}
            />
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
                  {currentVideo.videoType || 'Local Stream'} • Click below to launch dedicated player
                </p>
              </div>
              <button
                onClick={() => openVideoModal(currentVideo)}
                className="relative z-10 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Launch Dedicated Player</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. TOP OVERLAY HEADER BAR */}
      <div className="absolute top-0 left-0 right-0 z-30 p-4 md:p-6 bg-gradient-to-b from-black/90 via-black/50 to-transparent flex items-center justify-between text-white pointer-events-auto">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold transition-all backdrop-blur-md active:scale-95 shadow-md"
            title="Return to Main Directory Home"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Directory</span>
          </button>

          <div className="px-3 py-1 rounded-full bg-rose-500/90 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-rose-950/50 animate-pulse">
            <Radio className="w-3.5 h-3.5" />
            <span>FB REELS • FULL SCREEN</span>
          </div>

          <span className="text-xs md:text-sm text-zinc-300 font-mono hidden sm:inline-block">
            Reel #{currentIndex + 1} / {shuffledVideos.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Active Engine Type Badge */}
          {currentVideo && (
            <span className="px-2.5 py-1 rounded-xl bg-zinc-900/80 border border-zinc-700/80 text-xs text-zinc-200 font-mono uppercase flex items-center gap-1.5 backdrop-blur-md">
              {normalizedEngine === 'database' && <Database className="w-3.5 h-3.5 text-emerald-400" />}
              {normalizedEngine === 'm3u8' && <Radio className="w-3.5 h-3.5 text-cyan-400" />}
              {normalizedEngine === 'local pc' && <HardDrive className="w-3.5 h-3.5 text-emerald-400" />}
              {normalizedEngine === 'if' && <Code className="w-3.5 h-3.5 text-amber-400" />}
              {normalizedEngine === 'mp4' && <Film className="w-3.5 h-3.5 text-purple-400" />}
              <span>{currentVideo.videoType || engineType}</span>
            </span>
          )}

          {/* Shuffle New Batch */}
          <button
            onClick={handleShuffleNewBatch}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-amber-400 text-xs font-bold transition-all active:scale-95 shadow-lg backdrop-blur-md"
            title="Reshuffle All Videos Randomly"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Shuffle Batch</span>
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
      <div className="absolute right-4 md:right-6 bottom-24 md:bottom-28 z-30 flex flex-col items-center gap-5 text-white pointer-events-auto">
        {/* Model Profile Avatar */}
        {currentModel && (
          <button
            onClick={handleModelClick}
            className="relative group focus:outline-none"
            title={`View ${currentModel.name}'s Profile`}
          >
            <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-rose-500 to-indigo-500 shadow-2xl group-hover:scale-110 transition-transform">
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
          <div className={`p-3.5 rounded-full backdrop-blur-md border transition-all ${
            isLiked 
              ? 'bg-rose-500 text-white border-rose-400 shadow-xl shadow-rose-500/40' 
              : 'bg-zinc-900/80 text-zinc-200 border-zinc-700/80 hover:bg-zinc-800'
          }`}>
            <Heart className={`w-6 h-6 ${isLiked ? 'fill-current scale-110' : ''}`} />
          </div>
          <span className="text-xs font-bold tracking-tight text-zinc-200 drop-shadow-md">
            {likesCount}
          </span>
        </button>

        {/* Share Button */}
        <button
          onClick={handleShare}
          className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
        >
          <div className="p-3.5 rounded-full bg-zinc-900/80 text-zinc-200 border border-zinc-700/80 hover:bg-zinc-800 backdrop-blur-md shadow-xl">
            {copiedLink ? <Check className="w-6 h-6 text-emerald-400" /> : <Share2 className="w-6 h-6" />}
          </div>
          <span className="text-xs font-bold tracking-tight text-zinc-200 drop-shadow-md">
            {copiedLink ? 'Copied!' : 'Share'}
          </span>
        </button>

        {/* Global Mute / Unmute Button */}
        <button
          onClick={() => setIsMuted(!isMuted)}
          className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
          title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          <div className={`p-3.5 rounded-full backdrop-blur-md border transition-all ${
            isMuted 
              ? 'bg-amber-500/95 text-zinc-950 border-amber-400 shadow-xl shadow-amber-500/40' 
              : 'bg-zinc-900/80 text-zinc-200 border-zinc-700/80 hover:bg-zinc-800'
          }`}>
            {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6 text-emerald-400" />}
          </div>
          <span className="text-[11px] font-bold text-zinc-300 drop-shadow-md">
            {isMuted ? 'Muted' : 'Sound ON'}
          </span>
        </button>

        {/* Play / Pause Toggle Button */}
        {normalizedEngine !== 'if' && (
          <button
            onClick={togglePlayPause}
            className="p-3.5 rounded-full bg-zinc-900/80 text-zinc-200 border border-zinc-700/80 hover:bg-zinc-800 backdrop-blur-md shadow-xl active:scale-90 transition-transform"
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 fill-current text-emerald-400" />}
          </button>
        )}

        {/* Navigation Buttons: Next & Previous Reel */}
        <div className="flex flex-col gap-2 pt-2">
          <button
            onClick={handlePrevReel}
            className="p-2.5 rounded-2xl bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/80 backdrop-blur-md active:scale-95 transition-all shadow-lg"
            title="Previous Reel (ArrowUp)"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            onClick={handleNextReel}
            className="p-2.5 rounded-2xl bg-rose-500/90 hover:bg-rose-400 text-white border border-rose-400 backdrop-blur-md active:scale-95 transition-all shadow-xl shadow-rose-950/50"
            title="Next Random Reel (ArrowDown / Space)"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 4. BOTTOM INFORMATION OVERLAY */}
      {currentVideo && (
        <div className="absolute bottom-0 left-0 right-0 z-20 p-6 md:p-8 bg-gradient-to-t from-black via-black/85 to-transparent space-y-3 text-white pointer-events-auto max-w-3xl">
          {/* Model Profile Banner Link */}
          {currentModel && (
            <div 
              onClick={handleModelClick}
              className="inline-flex items-center gap-2.5 cursor-pointer group"
            >
              <span className="text-base md:text-lg font-black text-amber-400 group-hover:text-amber-300 transition-colors drop-shadow-md flex items-center gap-1.5">
                <span>{currentModel.name}</span>
                {currentModel.nationality && (
                  <CountryFlag nationality={currentModel.nationality} size="xs" />
                )}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-800/90 border border-zinc-700/80 text-xs text-zinc-300 font-semibold group-hover:bg-amber-500/20 group-hover:text-amber-300 transition-colors">
                {currentModel.role}
              </span>
            </div>
          )}

          {/* Video Title */}
          <h2 className="text-base md:text-xl font-bold text-zinc-100 line-clamp-2 leading-snug drop-shadow-md pr-20">
            {currentVideo.title}
          </h2>

          {/* Badges & Quick Player Trigger */}
          <div className="flex items-center justify-between gap-4 pt-1 flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap text-xs font-mono text-zinc-400">
              {currentVideo.code && (
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 text-amber-400 font-bold shadow-sm">
                  {currentVideo.code}
                </span>
              )}
              {currentVideo.year && <span>{currentVideo.year}</span>}
              {currentVideo.resolution && (
                <span className="px-2 py-0.5 rounded-lg bg-purple-950/90 border border-purple-800/80 text-purple-300 font-bold shadow-sm">
                  {currentVideo.resolution}
                </span>
              )}
            </div>

            <button
              onClick={() => openVideoModal(currentVideo)}
              className="px-4 py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 text-xs font-bold flex items-center gap-2 transition-all active:scale-95 shadow-xl backdrop-blur-md"
              title="Open Video in Dedicated Player Modal"
            >
              <Maximize2 className="w-4 h-4 text-amber-400" />
              <span>Dedicated Player</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
