import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { 
  X, 
  Play, 
  Pause,
  Heart, 
  Share2, 
  Film, 
  Clock, 
  ExternalLink,
  Maximize,
  Minimize,
  Tv,
  Check,
  Radio,
  HardDrive,
  Code,
  Upload,
  FolderOpen,
  FileVideo,
  Settings,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  Volume2,
  Volume1,
  VolumeX,
  RotateCcw,
  RotateCw,
  ThumbsUp,
  Eye,
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Layers,
  Database,
  Star,
  Shield
} from 'lucide-react';
import Hls from 'hls.js';
import { useApp } from '../context/AppContext';
import { 
  resolveMediaUrl, 
  detectVideoEngine, 
  VideoEngineType, 
  formatFileSize, 
  cleanPathOrUrl, 
  isLocalPcPath,
  isDatabaseVideoUrl,
  resolveVideoCoverUrl,
  pickLocalFileViaNativeDialog 
} from '../utils/helpers';
import { Video } from '../types';
import { CountryFlag } from './CountryFlag';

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
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
  }

  const vimeoMatch = str.match(/(?:vimeo\.com\/(?:video\/)?)([0-9]+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`;
  }

  const dailyMatch = str.match(/(?:dailymotion\.com\/(?:video|embed\/video)\/)([a-zA-Z0-9]+)/);
  if (dailyMatch && dailyMatch[1]) {
    return `https://www.dailymotion.com/embed/video/${dailyMatch[1]}?autoplay=1`;
  }

  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str;
  }

  return str;
}

const SAMPLE_M3U8_STREAMS = [
  { name: 'Big Buck Bunny (HLS)', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
  { name: 'Sintel Multi-bitrate (HLS)', url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8' },
  { name: 'Akamai Live Test (HLS)', url: 'https://cph-p2p-msl.akamaized.net/hls/live/2000341/test/master.m3u8' }
];

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

interface LocalFileMetadata {
  exists: boolean;
  path?: string;
  fileName?: string;
  sizeFormatted?: string;
  mimeType?: string;
}

export const VideoPlayerModal: React.FC = () => {
  const { 
    activeVideo, 
    openVideoPlayer, 
    closeVideoPlayer, 
    navigate, 
    getModelById, 
    getStudioById, 
    allVideos, 
    blurMode,
    toggleVideoFavorite,
    toggleVideoVault,
    vaultUnlocked,
    openVaultModal
  } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const seekAccumulatorRef = useRef<{ amount: number; timer: NodeJS.Timeout | null }>({ amount: 0, timer: null });
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null);
  const loadedSrcRef = useRef<string>('');

  // Active Playback mode
  const [activePlaybackType, setActivePlaybackType] = useState<VideoEngineType>('MP4');
  const [autoDetectedType, setAutoDetectedType] = useState<VideoEngineType>('MP4');
  const [customVideoUrl, setCustomVideoUrl] = useState<string>('');
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [localFileMeta, setLocalFileMeta] = useState<LocalFileMetadata | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Player State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [buffered, setBuffered] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showSourceEditor, setShowSourceEditor] = useState<boolean>(false);
  const [hlsLevels, setHlsLevels] = useState<{ id: number; height: number; bitrate: number }[]>([]);
  const [currentHlsLevel, setCurrentHlsLevel] = useState<number>(-1);

  // YouTube UI States
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [liked, setLiked] = useState<boolean>(false);
  const [likeCount, setLikeCount] = useState<number>(1420);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isCheckingLocalFile, setIsCheckingLocalFile] = useState<boolean>(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState<boolean>(false);
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'model' | 'studio'>('all');

  // YouTube-style HUD overlays
  const [seekFeedback, setSeekFeedback] = useState<{ direction: 'left' | 'right'; seconds: number } | null>(null);
  const [playPauseFeedback, setPlayPauseFeedback] = useState<'play' | 'pause' | null>(null);
  const [volumeFeedback, setVolumeFeedback] = useState<number | null>(null);

  // Derived performer & studio info
  const associatedModel = useMemo(() => {
    return activeVideo?.modelId ? getModelById(activeVideo.modelId) : null;
  }, [activeVideo, getModelById]);

  const associatedStudio = useMemo(() => {
    return activeVideo?.studioId ? getStudioById(activeVideo.studioId) : null;
  }, [activeVideo, getStudioById]);

  // Derived related videos for sidebar
  const relatedVideos = useMemo(() => {
    if (!allVideos || !activeVideo) return [];
    return allVideos.filter(v => v.id !== activeVideo.id).filter(v => {
      if (sidebarFilter === 'model' && activeVideo.modelId) {
        return v.modelId === activeVideo.modelId;
      }
      if (sidebarFilter === 'studio' && activeVideo.studioId) {
        return v.studioId === activeVideo.studioId;
      }
      return true;
    });
  }, [allVideos, activeVideo, sidebarFilter]);

  // Check local file existence via backend API
  const verifyLocalFile = async (rawFilePath: string) => {
    const filePath = cleanPathOrUrl(rawFilePath);
    if (!filePath || filePath.startsWith('blob:') || filePath.startsWith('http://') || filePath.startsWith('https://')) {
      setLocalFileMeta(null);
      return;
    }

    setIsCheckingLocalFile(true);
    try {
      const res = await fetch(`/api/video/check?path=${encodeURIComponent(filePath)}`);
      if (res.ok) {
        const data = await res.json();
        setLocalFileMeta(data);
        if (!data.exists) {
          setStreamError(`Local video file not found on disk at: "${filePath}". Please verify that the file exists in project /uploads or your local drive.`);
        } else {
          setStreamError(null);
          if (data.path && data.path !== filePath && !filePath.startsWith('/uploads/')) {
            setCustomVideoUrl(data.path);
          }
        }
      }
    } catch (err) {
      console.warn('Error checking local video file status:', err);
    } finally {
      setIsCheckingLocalFile(false);
    }
  };

  // Reset loaded src cache when active video changes
  useEffect(() => {
    loadedSrcRef.current = '';
  }, [activeVideo?.id]);

  // Auto detect type & setup initial video state
  useEffect(() => {
    if (activeVideo) {
      const rawUrl = cleanPathOrUrl(activeVideo.url || '');
      const detected = detectVideoEngine(activeVideo, rawUrl);
      
      setAutoDetectedType(detected);
      setActivePlaybackType(detected);
      setCustomVideoUrl(rawUrl);
      setLocalFileName(null);
      setStreamError(null);
      setIsPlaying(false);
      setLikeCount(activeVideo.views ? Math.floor(activeVideo.views * 0.08) : 1240);

      if (detected === 'Local PC') {
        verifyLocalFile(rawUrl);
      } else {
        setLocalFileMeta(null);
      }
    }
  }, [activeVideo]);

  // Video source resolution helper
  const getVideoSourceUrl = useCallback((pathOrUrl: string, engineType: VideoEngineType): string => {
    const clean = cleanPathOrUrl(pathOrUrl);
    if (!clean) return '';

    const isTsFile = clean.match(/\.(ts|m2ts)$/i) !== null;
    const isM3u8File = clean.includes('.m3u8');

    if (isTsFile && isLocalPcPath(clean)) {
      return `/api/video/hls.m3u8?path=${encodeURIComponent(clean)}`;
    }

    if (isM3u8File || engineType === 'M3U8') {
      return resolveMediaUrl(clean);
    }

    return resolveMediaUrl(clean);
  }, []);

  // HLS Stream Setup & Transmuxing Cleanup (Only loads when streamSrc actually changes!)
  useEffect(() => {
    const currentUrl = customVideoUrl || activeVideo?.url || '';
    const clean = cleanPathOrUrl(currentUrl);
    if (!videoRef.current || !currentUrl) return;

    const isTs = clean.match(/\.(ts|m2ts)$/i) !== null;
    const isM3U8 = activePlaybackType === 'M3U8' || clean.includes('.m3u8') || isTs;

    const streamSrc = isTs && isLocalPcPath(clean)
      ? `/api/video/hls.m3u8?path=${encodeURIComponent(clean)}`
      : resolveMediaUrl(currentUrl);

    const cacheKey = `${activePlaybackType}:${streamSrc}`;
    // Prevent re-assigning video.src if engine mode and source URL haven't changed
    if (loadedSrcRef.current === cacheKey) return;
    loadedSrcRef.current = cacheKey;
    setStreamError(null);

    const video = videoRef.current;

    if (isM3U8) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 90,
          maxBufferLength: 60,
          fragLoadingTimeOut: 20000,
          manifestLoadingTimeOut: 15000,
        });
        hlsRef.current = hls;

        hls.loadSource(streamSrc);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
          setHlsLevels(
            data.levels.map((lvl, index) => ({
              id: index,
              height: lvl.height,
              bitrate: lvl.bitrate,
            }))
          );
          video.play().then(() => setIsPlaying(true)).catch(() => {
            setIsPlaying(false);
          });
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
          setCurrentHlsLevel(data.level);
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
                if (isTs) {
                  video.src = resolveMediaUrl(currentUrl);
                  video.load();
                  video.play().catch(() => {});
                } else {
                  setStreamError('Could not load stream. The stream may be offline or restricted.');
                }
                hls.destroy();
                break;
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamSrc;
        video.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        video.src = resolveMediaUrl(currentUrl);
        video.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    } else {
      // Normal MP4 or local PC video file
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.src = streamSrc;
      video.load();
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    }

    return () => {
      // Cleanup on unmount or URL change
    };
  }, [activePlaybackType, customVideoUrl, activeVideo, getVideoSourceUrl]);

  // Handle video playback time and buffering updates
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setDuration(videoRef.current.duration || 0);

      if (videoRef.current.buffered.length > 0) {
        try {
          const end = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
          setBuffered(end);
        } catch {
          // ignore index errors
        }
      }
    }
  };

  // Fullscreen change listener (preserves video play state)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFull = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsFullscreen(isFull);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Controls auto-hide timer
  const handleUserActivity = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 2500);
  }, [isPlaying]);

  // Relative Seek
  const seekRelative = useCallback((seconds: number) => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const targetTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
    video.currentTime = targetTime;
    setCurrentTime(targetTime);

    const dir = seconds > 0 ? 'right' : 'left';
    if (seekAccumulatorRef.current.timer) {
      clearTimeout(seekAccumulatorRef.current.timer);
    }

    const currentTotal = (seekFeedback?.direction === dir ? seekFeedback.seconds : 0) + Math.abs(seconds);
    setSeekFeedback({ direction: dir, seconds: currentTotal });

    seekAccumulatorRef.current.timer = setTimeout(() => {
      setSeekFeedback(null);
      seekAccumulatorRef.current.amount = 0;
    }, 650);

    handleUserActivity();
  }, [handleUserActivity, seekFeedback]);

  // Play / Pause Toggle
  const togglePlayPause = useCallback(() => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (video.paused) {
      video.play().then(() => {
        setIsPlaying(true);
        setPlayPauseFeedback('play');
        setTimeout(() => setPlayPauseFeedback(null), 500);
      }).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
      setPlayPauseFeedback('pause');
      setTimeout(() => setPlayPauseFeedback(null), 500);
    }
    handleUserActivity();
  }, [handleUserActivity]);

  // Toggle Mute
  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
    handleUserActivity();
  }, [handleUserActivity]);

  // Change Volume
  const changeVolume = useCallback((delta: number) => {
    if (!videoRef.current) return;
    const newVol = Math.max(0, Math.min(1, volume + delta));
    videoRef.current.volume = newVol;
    videoRef.current.muted = false;
    setVolume(newVol);
    setIsMuted(false);
    setVolumeFeedback(Math.round(newVol * 100));
    setTimeout(() => setVolumeFeedback(null), 800);
    handleUserActivity();
  }, [volume, handleUserActivity]);

  // Toggle Fullscreen - PERSISTENT DOM ELEMENT
  const toggleNativeFullscreen = useCallback(() => {
    const targetElement = stageRef.current || containerRef.current;
    if (!targetElement) return;

    if (document.fullscreenElement || (document as any).webkitFullscreenElement) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      }
    } else {
      if (targetElement.requestFullscreen) {
        targetElement.requestFullscreen().catch(() => {});
      } else if ((targetElement as any).webkitRequestFullscreen) {
        (targetElement as any).webkitRequestFullscreen();
      }
    }
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else if (isTheaterMode) {
          setIsTheaterMode(false);
        } else {
          closeVideoPlayer();
        }
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleNativeFullscreen();
      }
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setIsTheaterMode((prev) => !prev);
      }
      if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlayPause();
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      }
      if (e.key === 'ArrowLeft' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        seekRelative(-10);
      }
      if (e.key === 'ArrowRight' || e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        seekRelative(10);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        changeVolume(0.1);
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        changeVolume(-0.1);
      }
      if (e.key >= '0' && e.key <= '9') {
        if (videoRef.current && videoRef.current.duration) {
          e.preventDefault();
          const percent = parseInt(e.key, 10) / 10;
          const target = videoRef.current.duration * percent;
          videoRef.current.currentTime = target;
          setCurrentTime(target);
          handleUserActivity();
        }
      }
    };

    if (activeVideo) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'auto';
    };
  }, [activeVideo, closeVideoPlayer, isTheaterMode, toggleNativeFullscreen, togglePlayPause, toggleMute, seekRelative, changeVolume, handleUserActivity]);

  // Stage Click Handler
  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;

      if (clickX < width * 0.35) {
        seekRelative(-10);
      } else if (clickX > width * 0.65) {
        seekRelative(10);
      } else {
        toggleNativeFullscreen();
      }
    } else {
      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = null;
        togglePlayPause();
      }, 260);
    }
  };

  const handleSpeedChange = (speed: number) => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = speed;
    setPlaybackRate(speed);
  };

  const handleHlsQualityChange = (levelIndex: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
      setCurrentHlsLevel(levelIndex);
    }
  };

  // Local PC File Selection handler
  const handleLocalFileSelect = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const formattedSize = formatFileSize(file.size);
    setLocalFileName(`${file.name} (${formattedSize})`);
    setCustomVideoUrl(objectUrl);
    setActivePlaybackType('Local PC');
    setAutoDetectedType('Local PC');
    setStreamError(null);
    setLocalFileMeta({
      exists: true,
      fileName: file.name,
      sizeFormatted: formattedSize,
      mimeType: file.type || 'video/mp4',
    });

    if (videoRef.current) {
      loadedSrcRef.current = `Local PC:${objectUrl}`;
      videoRef.current.src = objectUrl;
      videoRef.current.load();
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleBrowsePCViaNative = async () => {
    const isWindowsClient = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent);
    if (!isWindowsClient) {
      fileInputRef.current?.click();
      return;
    }

    try {
      const res = await pickLocalFileViaNativeDialog({
        type: 'video',
        title: 'Select Video File from Local PC',
        initialDir: customVideoUrl || activeVideo?.url,
      });
      if (res.success && res.filePath) {
        const cleanPath = res.filePath;
        setCustomVideoUrl(cleanPath);
        setActivePlaybackType('Local PC');
        setAutoDetectedType('Local PC');
        setStreamError(null);
        setLocalFileName(res.fileName || cleanPath);
        setLocalFileMeta({
          exists: true,
          fileName: res.fileName,
          sizeFormatted: res.sizeFormatted,
          mimeType: res.mimeType || 'video/mp4',
        });
        if (videoRef.current) {
          const isTs = cleanPath.match(/\.(ts|m2ts)$/i) !== null;
          if (!isTs) {
            const resolvedSrc = resolveMediaUrl(cleanPath);
            loadedSrcRef.current = `Local PC:${resolvedSrc}`;
            videoRef.current.src = resolvedSrc;
            videoRef.current.load();
            videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        }
      } else if (!res.cancelled) {
        fileInputRef.current?.click();
      }
    } catch {
      fileInputRef.current?.click();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('video/') || file.name.match(/\.(mp4|mkv|webm|mov|avi|ts|m4v|flv|wmv)$/i)) {
        handleLocalFileSelect(file);
      } else {
        setStreamError('Please drop a valid video file (.mp4, .mkv, .webm, .mov, .avi, .ts, etc.).');
      }
    }
  };

  const handleUrlInputChange = (val: string) => {
    const cleaned = cleanPathOrUrl(val);
    setCustomVideoUrl(cleaned);
    setStreamError(null);
    const detected = detectVideoEngine(null, cleaned);
    setAutoDetectedType(detected);
    setActivePlaybackType(detected);
    if (detected === 'Local PC') {
      verifyLocalFile(cleaned);
    } else {
      setLocalFileMeta(null);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!activeVideo) return null;

  const isIframe = activePlaybackType === 'IF';
  const iframeSrc = isIframe ? getIframeSrc(customVideoUrl || activeVideo.url) : null;
  const isDbVideo = activePlaybackType === 'Database' || isDatabaseVideoUrl(customVideoUrl || activeVideo.url);
  const isLocalPc = !isDbVideo && activePlaybackType === 'Local PC';
  const isM3U8 = activePlaybackType === 'M3U8' || (customVideoUrl || activeVideo?.url || '').includes('.m3u8');
  const isTsVideo = (customVideoUrl || activeVideo?.url || '').match(/\.(ts|m2ts)$/i) !== null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div 
      id="video-player-modal-root"
      className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-xl animate-in fade-in duration-200 ${
        isTheaterMode || isFullscreen ? '!p-0' : ''
      }`}
    >
      {/* Backdrop click to close (when not in fullscreen) */}
      {!isFullscreen && <div className="absolute inset-0" onClick={closeVideoPlayer} />}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-matroska,video/x-msvideo,video/mp2t,video/*"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleLocalFileSelect(e.target.files[0]);
          }
        }}
        className="hidden"
      />

      {/* Main YouTube Modal Window */}
      <div 
        ref={containerRef}
        id="video-player-modal-container"
        onMouseMove={handleUserActivity}
        className={`relative z-10 w-full bg-[#0f0f0f] border border-zinc-800/80 rounded-3xl overflow-hidden shadow-2xl flex flex-col transition-all duration-300 text-white ${
          isFullscreen 
            ? 'h-screen w-screen !rounded-none !border-none !max-w-none !max-h-none' 
            : isTheaterMode 
            ? 'max-w-none h-full !rounded-none border-none' 
            : 'max-w-[1600px] max-h-[94vh]'
        }`}
      >
        {/* YouTube Header Toolbar (Auto-hides in fullscreen) */}
        {(!isFullscreen || showControls) && (
          <div className={`flex flex-wrap items-center justify-between px-4 py-2.5 border-b border-zinc-800/80 bg-[#0f0f0f]/95 gap-2 transition-opacity duration-200 ${
            isFullscreen ? 'absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/90 via-black/60 to-transparent border-none' : ''
          }`}>
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 bg-red-600 text-white px-2.5 py-1 rounded-xl font-black text-xs tracking-wider shadow-sm flex-shrink-0">
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>NEXUS TUBE</span>
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-sm md:text-base text-zinc-100 truncate">
                  {activeVideo.title}
                </h2>
              </div>

              <div className="hidden sm:flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 ml-2">
                {(['Database', 'Local PC', 'IF', 'M3U8', 'MP4'] as const).map((type) => {
                  const isActive = activePlaybackType === type;
                  const isAuto = autoDetectedType === type;
                  return (
                    <button
                      key={type}
                      onClick={() => {
                        setActivePlaybackType(type);
                        setStreamError(null);
                        if (type === 'Local PC' && !customVideoUrl && !activeVideo?.url && fileInputRef.current) {
                          fileInputRef.current.click();
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        isActive
                          ? type === 'Database'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-red-600 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                      }`}
                      title={isAuto ? `${type} (Auto-Detected engine)` : `Switch to ${type} engine`}
                    >
                      {type === 'Database' && <Database className="w-3 h-3" />}
                      {type === 'Local PC' && <HardDrive className="w-3 h-3" />}
                      {type === 'IF' && <Code className="w-3 h-3" />}
                      {type === 'M3U8' && <Radio className="w-3 h-3" />}
                      {type === 'MP4' && <Film className="w-3 h-3" />}
                      <span>{type === 'Database' ? 'DB' : type}</span>
                      {isAuto && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-0.5" title="Auto-Detected Engine" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                onClick={handleBrowsePCViaNative}
                className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 text-xs font-semibold border border-red-500/40 flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                title="Open Video File from Local PC Disk"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Browse PC</span>
              </button>

              <button
                onClick={() => setShowSourceEditor(!showSourceEditor)}
                className={`p-1.5 rounded-lg border transition-colors ${
                  showSourceEditor 
                    ? 'bg-zinc-700 text-white border-zinc-500' 
                    : 'bg-zinc-800/80 text-zinc-300 hover:text-white border-zinc-700/60'
                }`}
                title="Edit Video URL / Local PC Path"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={toggleNativeFullscreen}
                className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700/60 transition-colors cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>

              {!isFullscreen && (
                <button
                  onClick={() => setIsTheaterMode(!isTheaterMode)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    isTheaterMode 
                      ? 'bg-red-500/20 text-red-400 border-red-500/40' 
                      : 'bg-zinc-800/80 text-zinc-300 hover:text-white border-zinc-700/60'
                  }`}
                  title="Theater Mode (T)"
                >
                  <Tv className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={closeVideoPlayer}
                className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-red-600 hover:text-white text-zinc-400 transition-colors ml-1 cursor-pointer"
                title="Close Video (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Source Editor Drawer */}
        {showSourceEditor && (
          <div className="p-3.5 bg-zinc-950 border-b border-zinc-800 text-xs space-y-3 animate-in slide-in-from-top-2 duration-200 z-30">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex items-center gap-2 flex-1">
                <span className="text-zinc-400 font-semibold whitespace-nowrap flex items-center gap-1">
                  <Search className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Source URL / PC Path:</span>
                </span>
                <input
                  type="text"
                  value={customVideoUrl}
                  onChange={(e) => handleUrlInputChange(e.target.value)}
                  placeholder="e.g. E:\Videos\clip.ts, C:\Videos\sample.mp4, or stream URL..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 text-xs font-mono focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleBrowsePCViaNative}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-red-400 font-semibold flex items-center gap-1 border border-zinc-700 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Browse</span>
                </button>
                <button
                  onClick={() => {
                    const detected = detectVideoEngine(null, customVideoUrl);
                    setActivePlaybackType(detected);
                    if (videoRef.current) {
                      const resolved = resolveMediaUrl(customVideoUrl);
                      loadedSrcRef.current = `${detected}:${resolved}`;
                      videoRef.current.src = resolved;
                      videoRef.current.load();
                      videoRef.current.play().catch(() => {});
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Apply & Play</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-zinc-900">
              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Auto-Detected Engine:</span>
                <span className="px-2 py-0.5 rounded font-bold uppercase bg-red-950 text-red-300 border border-red-500/40">
                  {autoDetectedType}
                </span>
                {isCheckingLocalFile && (
                  <span className="text-zinc-500 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Checking local disk...
                  </span>
                )}
                {localFileMeta && localFileMeta.exists && (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Found ({localFileMeta.sizeFormatted})
                  </span>
                )}
              </div>

              {activePlaybackType === 'M3U8' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-red-400 font-semibold">Presets:</span>
                  {SAMPLE_M3U8_STREAMS.map((s) => (
                    <button
                      key={s.name}
                      onClick={() => handleUrlInputChange(s.url)}
                      className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-red-900/60 text-zinc-300 hover:text-red-300 font-mono transition-colors cursor-pointer"
                    >
                      {s.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Layout Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-[1600px] mx-auto">

            {/* SINGLE PERSISTENT VIDEO STAGE (NO SRC PROP IN JSX TO PREVENT RE-LOAD ON RE-RENDER) */}
            <div 
              ref={stageRef}
              className={`relative w-full bg-black flex items-center justify-center overflow-hidden transition-all duration-300 select-none rounded-2xl border border-zinc-800/80 shadow-2xl group ${
                isFullscreen 
                  ? '!fixed !inset-0 !z-50 !w-screen !h-screen !rounded-none !border-none' 
                  : isTheaterMode 
                  ? 'col-span-12 aspect-[21/9]' 
                  : 'col-span-12 lg:col-span-8 lg:col-start-1 lg:row-start-1 aspect-video'
              } ${isDragOver ? 'ring-4 ring-red-500 ring-inset' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={handleStageClick}
            >
              {/* 1. IFRAME Embed Player */}
              {isIframe ? (
                iframeSrc ? (
                  <iframe
                    src={iframeSrc}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                    allowFullScreen
                    className={`w-full h-full border-0 ${blurMode ? 'blur-active-media' : ''}`}
                  />
                ) : (
                  <div className="text-center p-8 text-zinc-400">
                    <Code className="w-12 h-12 mx-auto text-blue-400 mb-2 opacity-80" />
                    <p className="text-sm font-semibold">Invalid or Empty Iframe Source</p>
                    <p className="text-xs text-zinc-500 mt-1">Please enter an iframe embed code, YouTube, or Vimeo URL in the source bar.</p>
                  </div>
                )
              ) : (
                /* 2. Universal HTML5 / HLS / Transmuxed Local PC Video Player (No src in JSX!) */
                <video
                  ref={videoRef}
                  poster={resolveVideoCoverUrl(activeVideo)}
                  autoPlay
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onError={() => {
                    const currentSrc = cleanPathOrUrl(customVideoUrl || activeVideo.url || '');
                    if (isDatabaseVideoUrl(currentSrc)) {
                      setStreamError('Unable to stream video from PostgreSQL database. Check your database connection or re-upload the video.');
                    } else if (isLocalPcPath(currentSrc)) {
                      setStreamError(`Unable to play local video file: "${currentSrc}". Check if the drive is plugged in or click "Browse" to locate the file.`);
                    } else if (currentSrc.startsWith('http://') || currentSrc.startsWith('https://')) {
                      setStreamError(`Unable to stream video from: "${currentSrc}". Check your internet connection or the video link.`);
                    } else {
                      setStreamError('Unable to play video with the current engine.');
                    }
                  }}
                  className={`w-full h-full object-contain pointer-events-none ${blurMode ? 'blur-active-media' : ''}`}
                />
              )}

              {/* Seeking HUD Overlay Left */}
              {seekFeedback && seekFeedback.direction === 'left' && (
                <div className="absolute left-8 top-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center justify-center p-6 rounded-full bg-black/75 backdrop-blur-md text-white border border-white/10 animate-in fade-in zoom-in-75 duration-150 shadow-2xl">
                  <RotateCcw className="w-10 h-10 text-red-500 animate-spin" style={{ animationDuration: '0.4s' }} />
                  <span className="text-sm font-black mt-1 tracking-wider text-red-400">-{seekFeedback.seconds}s</span>
                </div>
              )}

              {/* Seeking HUD Overlay Right */}
              {seekFeedback && seekFeedback.direction === 'right' && (
                <div className="absolute right-8 top-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center justify-center p-6 rounded-full bg-black/75 backdrop-blur-md text-white border border-white/10 animate-in fade-in zoom-in-75 duration-150 shadow-2xl">
                  <RotateCw className="w-10 h-10 text-red-500 animate-spin" style={{ animationDuration: '0.4s' }} />
                  <span className="text-sm font-black mt-1 tracking-wider text-red-400">+{seekFeedback.seconds}s</span>
                </div>
              )}

              {/* Play / Pause Pulse Overlay */}
              {playPauseFeedback && (
                <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none animate-in fade-in zoom-in-50 duration-200">
                  <div className="p-5 rounded-full bg-black/75 backdrop-blur-md text-white border border-white/20 shadow-2xl">
                    {playPauseFeedback === 'play' ? (
                      <Play className="w-12 h-12 fill-white text-white translate-x-0.5" />
                    ) : (
                      <Pause className="w-12 h-12 fill-white text-white" />
                    )}
                  </div>
                </div>
              )}

              {/* Volume Indicator HUD */}
              {volumeFeedback !== null && (
                <div className="absolute top-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-2xl bg-black/80 backdrop-blur-md text-white border border-white/15 flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-top-2">
                  {volumeFeedback === 0 ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-red-500" />}
                  <span className="text-xs font-bold font-mono tracking-wide">{volumeFeedback}%</span>
                </div>
              )}

              {/* Local PC Drag & Drop Indicator */}
              {isDragOver && (
                <div className="absolute inset-0 bg-red-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30 pointer-events-none">
                  <FolderOpen className="w-16 h-16 text-red-500 animate-bounce mb-3" />
                  <p className="text-lg font-bold text-white">Drop Local Video File Here to Play</p>
                  <p className="text-xs text-red-300 mt-1">Supports MP4, TS, MKV, WebM, MOV, and AVI formats</p>
                </div>
              )}

              {/* Error Overlay */}
              {streamError && (
                <div className="absolute inset-0 bg-zinc-950/95 flex flex-col items-center justify-center p-6 text-center space-y-3 z-20" onClick={(e) => e.stopPropagation()}>
                  <AlertCircle className="w-12 h-12 text-rose-500 animate-pulse" />
                  <p className="text-sm font-semibold text-rose-300 max-w-md">{streamError}</p>
                  
                  <div className="flex flex-wrap gap-2 justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStreamError(null);
                        loadedSrcRef.current = '';
                        const current = customVideoUrl || activeVideo.url || '';
                        if (activePlaybackType === 'Local PC') {
                          verifyLocalFile(current);
                        }
                        if (videoRef.current && current) {
                          const resolved = resolveMediaUrl(current);
                          loadedSrcRef.current = `${activePlaybackType}:${resolved}`;
                          videoRef.current.src = resolved;
                          videoRef.current.load();
                          videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Retry Stream</span>
                    </button>
                    {isLocalPc && (
                      <button
                        type="button"
                        onClick={handleBrowsePCViaNative}
                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Browse & Pick Local File</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowSourceEditor(true)}
                      className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                    >
                      Edit Video Path / URL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePlaybackType('MP4');
                        setCustomVideoUrl('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4');
                        setStreamError(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Play Sample Video
                    </button>
                  </div>
                </div>
              )}

              {/* Custom Controls Bar */}
              {!isIframe && (
                <div 
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute bottom-0 left-0 right-0 z-20 p-3 md:p-4 bg-gradient-to-t from-black/95 via-black/75 to-transparent transition-all duration-300 ${
                    showControls || !isPlaying ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
                  }`}
                >
                  {/* YouTube Red Scrubber Progress Bar */}
                  <div 
                    className="relative w-full h-1.5 hover:h-3 bg-white/20 rounded-full cursor-pointer transition-all mb-3 group/scrub flex items-center"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos = (e.clientX - rect.left) / rect.width;
                      if (videoRef.current && duration > 0) {
                        const newTime = pos * duration;
                        videoRef.current.currentTime = newTime;
                        setCurrentTime(newTime);
                      }
                    }}
                  >
                    <div 
                      className="absolute top-0 bottom-0 left-0 bg-white/40 rounded-full pointer-events-none transition-all"
                      style={{ width: `${bufferedPercent}%` }}
                    />
                    <div 
                      className="absolute top-0 bottom-0 left-0 bg-red-600 rounded-full pointer-events-none shadow-sm shadow-red-500/50"
                      style={{ width: `${progressPercent}%` }}
                    />
                    <div 
                      className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-red-600 rounded-full shadow-md opacity-0 group-hover/scrub:opacity-100 transition-opacity pointer-events-none border-2 border-white"
                      style={{ left: `calc(${progressPercent}% - 7px)` }}
                    />
                  </div>

                  {/* Controls */}
                  <div className="flex items-center justify-between gap-2 text-white">
                    <div className="flex items-center gap-2 md:gap-3">
                      <button
                        onClick={togglePlayPause}
                        className="p-2 rounded-xl hover:bg-white/10 text-white transition-colors cursor-pointer"
                        title={isPlaying ? 'Pause (k / Space)' : 'Play (k / Space)'}
                      >
                        {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                      </button>

                      <button
                        onClick={() => seekRelative(-10)}
                        className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition-colors flex items-center gap-0.5 cursor-pointer text-xs font-semibold"
                        title="Rewind 10s (Left Arrow / J)"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span className="text-[11px] font-mono">-10s</span>
                      </button>

                      <button
                        onClick={() => seekRelative(10)}
                        className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition-colors flex items-center gap-0.5 cursor-pointer text-xs font-semibold"
                        title="Forward 10s (Right Arrow / L)"
                      >
                        <span className="text-[11px] font-mono">+10s</span>
                        <RotateCw className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-1.5 group/vol">
                        <button
                          onClick={toggleMute}
                          className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                          title={isMuted ? 'Unmute (m)' : 'Mute (m)'}
                        >
                          {isMuted || volume === 0 ? (
                            <VolumeX className="w-4 h-4 text-red-400" />
                          ) : volume < 0.5 ? (
                            <Volume1 className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={isMuted ? 0 : volume}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (videoRef.current) {
                              videoRef.current.volume = val;
                              videoRef.current.muted = false;
                            }
                            setVolume(val);
                            setIsMuted(false);
                          }}
                          className="w-16 md:w-20 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer accent-red-500 opacity-80 group-hover/vol:opacity-100 transition-opacity"
                        />
                      </div>

                      <div className="text-xs font-mono text-zinc-300 whitespace-nowrap pl-1">
                        <span className="text-white font-semibold">{formatTime(currentTime)}</span>
                        <span className="text-zinc-500 mx-1">/</span>
                        <span className="text-zinc-400">{formatTime(duration)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 md:gap-2">
                      <select
                        value={playbackRate}
                        onChange={(e) => handleSpeedChange(Number(e.target.value))}
                        className="bg-zinc-800/80 hover:bg-zinc-700 text-red-400 text-xs font-bold px-2 py-1 rounded-lg border border-zinc-700 outline-none cursor-pointer"
                      >
                        <option value={0.5}>0.5x</option>
                        <option value={0.75}>0.75x</option>
                        <option value={1}>1.0x</option>
                        <option value={1.25}>1.25x</option>
                        <option value={1.5}>1.5x</option>
                        <option value={2}>2.0x</option>
                      </select>

                      {!isFullscreen && (
                        <button
                          onClick={() => setIsTheaterMode(!isTheaterMode)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isTheaterMode 
                              ? 'bg-red-500/20 text-red-400 border-red-500/40' 
                              : 'bg-zinc-800/80 text-zinc-300 hover:text-white border-zinc-700/60'
                          }`}
                          title="Theater Mode (t)"
                        >
                          <Tv className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        onClick={toggleNativeFullscreen}
                        className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/60 transition-colors cursor-pointer"
                        title={isFullscreen ? 'Exit Fullscreen (f)' : 'Fullscreen (f)'}
                      >
                        {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT SIDEBAR ("Up Next" - MOVED TO TOP OF RIGHT COLUMN) */}
            {!isFullscreen && (
              <div className={`space-y-4 col-span-12 ${
                isTheaterMode 
                  ? 'lg:col-span-4' 
                  : 'lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-3'
              }`}>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-red-500" />
                      <span>Up Next</span>
                    </h3>
                    <span className="text-xs text-zinc-400 font-mono">
                      {relatedVideos.length} videos
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                    <button
                      onClick={() => setSidebarFilter('all')}
                      className={`px-3 py-1 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        sidebarFilter === 'all' 
                          ? 'bg-white text-black font-bold' 
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      All
                    </button>
                    {associatedModel && (
                      <button
                        onClick={() => setSidebarFilter('model')}
                        className={`px-3 py-1 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          sidebarFilter === 'model' 
                            ? 'bg-white text-black font-bold' 
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                      >
                        {associatedModel.name}
                      </button>
                    )}
                    {associatedStudio && (
                      <button
                        onClick={() => setSidebarFilter('studio')}
                        className={`px-3 py-1 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          sidebarFilter === 'studio' 
                            ? 'bg-white text-black font-bold' 
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                      >
                        {associatedStudio.name}
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {relatedVideos.length > 0 ? (
                    relatedVideos.map((vid) => {
                      const vidModel = vid.modelId ? getModelById(vid.modelId) : null;
                      return (
                        <div
                          key={vid.id}
                          onClick={() => openVideoPlayer(vid)}
                          className="flex gap-3 p-2 rounded-2xl hover:bg-[#272727] transition-all cursor-pointer group border border-transparent hover:border-zinc-800/80"
                        >
                          <div className="w-36 sm:w-40 aspect-video rounded-xl overflow-hidden bg-zinc-900 relative flex-shrink-0 border border-zinc-800/80 group-hover:scale-[1.02] transition-transform">
                            <img
                              src={resolveVideoCoverUrl(vid)}
                              alt={vid.title}
                              referrerPolicy="no-referrer"
                              className={`w-full h-full object-cover ${blurMode ? 'blur-active-media' : ''}`}
                            />
                            {vid.duration && (
                              <span className="absolute bottom-1 right-1 bg-black/85 text-[10px] font-mono font-bold text-white px-1.5 py-0.5 rounded shadow">
                                {vid.duration}
                              </span>
                            )}
                            {vid.resolution && (
                              <span className="absolute top-1 left-1 bg-red-950/90 text-red-300 text-[9px] font-bold px-1 rounded border border-red-500/30">
                                {vid.resolution.includes('4K') ? '4K' : 'HD'}
                              </span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 py-0.5 space-y-1">
                            <h4 className="text-xs font-bold text-zinc-100 line-clamp-2 leading-snug group-hover:text-red-400 transition-colors">
                              {vid.title}
                            </h4>

                            {vidModel && (
                              <div className="text-[11px] text-zinc-400 flex items-center gap-1 truncate font-medium">
                                <span>{vidModel.name}</span>
                                <CheckCircle2 className="w-3 h-3 text-red-500 inline-block" />
                              </div>
                            )}

                            <div className="text-[10px] text-zinc-500 flex items-center gap-2 font-mono">
                              <span>{(vid.views || 24000).toLocaleString()} views</span>
                              <span>•</span>
                              <span>{vid.year || '2024'}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-8 text-center bg-[#272727]/40 rounded-2xl border border-zinc-800 text-zinc-500 text-xs">
                      No related videos found in this category.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* LEFT / PRIMARY DETAILS COLUMN (UNDER VIDEO STAGE IN NORMAL MODE) */}
            {!isFullscreen && (
              <div className={`space-y-4 col-span-12 ${
                isTheaterMode 
                  ? 'lg:col-span-8' 
                  : 'lg:col-span-8 lg:col-start-1 lg:row-start-2'
              }`}>
                {/* Video Title */}
                <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight leading-snug">
                  {activeVideo.title}
                </h1>

                {/* Performer Bar & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-zinc-800/80">
                  <div className="flex items-center gap-3">
                    {associatedModel ? (
                      <div 
                        onClick={() => {
                          closeVideoPlayer();
                          navigate('model-detail', associatedModel.id);
                        }}
                        className="flex items-center gap-3 group cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-full overflow-hidden p-0.5 bg-gradient-to-tr from-red-600 via-amber-500 to-red-500 group-hover:scale-105 transition-transform flex-shrink-0">
                          <img
                            src={resolveMediaUrl(associatedModel.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={associatedModel.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover rounded-full"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-white group-hover:text-red-400 transition-colors flex items-center gap-1">
                            <span>{associatedModel.name}</span>
                            <CheckCircle2 className="w-3.5 h-3.5 text-red-500 fill-red-500/20" />
                          </div>
                          <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                            <span>{associatedModel.role}</span>
                            {associatedModel.nationality && (
                              <>
                                <span>•</span>
                                <CountryFlag nationality={associatedModel.nationality} size="xs" />
                                <span>{associatedModel.nationality}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400">
                          <Film className="w-5 h-5 text-red-500" />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-white">
                            {associatedStudio?.name || 'NexusMedia Directory'}
                          </div>
                          <div className="text-xs text-zinc-400">Official Media Directory</div>
                        </div>
                      </div>
                    )}

                    {associatedModel && (
                      <button
                        onClick={() => {
                          closeVideoPlayer();
                          navigate('model-detail', associatedModel.id);
                        }}
                        className="ml-2 px-4 py-2 bg-white hover:bg-zinc-200 text-black font-bold text-xs rounded-full transition-all shadow-md flex items-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>View Profile</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center bg-[#272727] hover:bg-[#3f3f3f] rounded-full p-1 border border-zinc-700/50 transition-colors">
                      <button
                        onClick={() => {
                          setLiked(!liked);
                          setLikeCount(prev => liked ? prev - 1 : prev + 1);
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          liked ? 'text-red-400 font-bold' : 'text-zinc-200 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className={`w-4 h-4 ${liked ? 'fill-red-500 text-red-500' : ''}`} />
                        <span>{likeCount.toLocaleString()}</span>
                      </button>
                      <span className="w-px h-4 bg-zinc-700 mx-0.5" />
                      <button 
                        onClick={() => setLiked(false)} 
                        className="px-2.5 py-1 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                        title="Dislike"
                      >
                        <ThumbsUp className="w-4 h-4 rotate-180" />
                      </button>
                    </div>

                    <button
                      onClick={() => toggleVideoFavorite(activeVideo.id, activeVideo.modelId)}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                        activeVideo.isFavorite
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-[#272727] hover:bg-[#3f3f3f] text-amber-400 border-zinc-700/50'
                      }`}
                      title={activeVideo.isFavorite ? 'Remove video from Favorites' : 'Add video to Favorites'}
                    >
                      <Star className={`w-4 h-4 ${activeVideo.isFavorite ? 'fill-zinc-950' : ''}`} />
                      <span>{activeVideo.isFavorite ? 'Starred' : 'Star'}</span>
                    </button>

                    <button
                      onClick={() => {
                        if (!vaultUnlocked) {
                          openVaultModal();
                        } else {
                          toggleVideoVault(activeVideo.id, activeVideo.modelId);
                        }
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                        activeVideo.isVaulted
                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                          : 'bg-[#272727] hover:bg-[#3f3f3f] text-emerald-400 border-zinc-700/50'
                      }`}
                      title={
                        !vaultUnlocked
                          ? 'Unlock Vault to add/remove video from Vault'
                          : activeVideo.isVaulted
                          ? 'In Vault: Click to remove video'
                          : 'Add video to Vault'
                      }
                    >
                      <Shield className={`w-4 h-4 ${activeVideo.isVaulted ? 'fill-zinc-950' : ''}`} />
                      <span>{activeVideo.isVaulted ? 'In Vault' : 'Vault'}</span>
                    </button>

                    <button
                      onClick={handleShare}
                      className="flex items-center gap-2 px-4 py-2 bg-[#272727] hover:bg-[#3f3f3f] text-zinc-200 hover:text-white rounded-full border border-zinc-700/50 text-xs font-semibold transition-all cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                      <span>{copied ? 'Copied!' : 'Share'}</span>
                    </button>

                    <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border flex items-center gap-1.5 ${
                      isDbVideo
                        ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                        : isLocalPc
                        ? 'bg-red-950/80 border-red-500/40 text-red-300'
                        : isM3U8 || isTsVideo
                        ? 'bg-purple-950/80 border-purple-500/40 text-purple-300' 
                        : isIframe 
                        ? 'bg-blue-950/80 border-blue-500/40 text-blue-300' 
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                    }`}>
                      {isDbVideo && <Database className="w-3.5 h-3.5" />}
                      {isLocalPc && <HardDrive className="w-3.5 h-3.5" />}
                      {(isM3U8 || isTsVideo) && <Radio className="w-3.5 h-3.5" />}
                      {isIframe && <Code className="w-3.5 h-3.5" />}
                      {!isDbVideo && !isLocalPc && !isM3U8 && !isTsVideo && !isIframe && <Film className="w-3.5 h-3.5" />}
                      <span>{isTsVideo ? 'MPEG-TS' : isDbVideo ? 'PostgreSQL DB' : activePlaybackType}</span>
                    </span>
                  </div>
                </div>

                {/* Collapsible Description Box */}
                <div 
                  onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                  className="bg-[#272727]/70 hover:bg-[#272727] transition-all rounded-2xl p-4 cursor-pointer border border-zinc-800/80 space-y-2 group"
                >
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-zinc-200">
                    <span className="flex items-center gap-1 text-white">
                      <Eye className="w-3.5 h-3.5 text-red-500" />
                      <span>{(activeVideo.views || 45200).toLocaleString()} views</span>
                    </span>
                    <span>•</span>
                    <span>{activeVideo.year || '2024'}</span>
                    
                    {activeVideo.code && (
                      <>
                        <span>•</span>
                        <span className="font-mono bg-zinc-800 px-2 py-0.5 rounded text-[11px] text-zinc-300 border border-zinc-700">
                          {activeVideo.code}
                        </span>
                      </>
                    )}

                    {activeVideo.resolution && (
                      <span className="px-2 py-0.5 rounded bg-red-950/90 border border-red-500/40 text-red-400 text-[10px]">
                        {activeVideo.resolution}
                      </span>
                    )}

                    {associatedStudio && (
                      <span className="text-zinc-400 font-semibold ml-auto">
                        Studio: <span className="text-red-400">{associatedStudio.name}</span>
                      </span>
                    )}
                  </div>

                  <div className={`text-xs text-zinc-300 leading-relaxed font-sans ${isDescriptionExpanded ? '' : 'line-clamp-2'}`}>
                    <p>{activeVideo.description || 'No description available for this video.'}</p>
                    {associatedModel && (
                      <div className="mt-3 pt-3 border-t border-zinc-800/80 space-y-1">
                        <p className="font-semibold text-zinc-200">About {associatedModel.name}:</p>
                        <p className="text-zinc-400">{associatedModel.bio || 'Professional performer in media directory.'}</p>
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex items-center gap-1 text-xs font-bold text-red-400 group-hover:text-red-300">
                    <span>{isDescriptionExpanded ? 'Show less' : '...more'}</span>
                    {isDescriptionExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};
