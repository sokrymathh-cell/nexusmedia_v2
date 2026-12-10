import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Film, 
  Play, 
  Maximize2, 
  Minimize2, 
  Grid3X3, 
  LayoutGrid, 
  List, 
  Tv, 
  Search, 
  SlidersHorizontal, 
  ArrowUpDown,
  Clock,
  Database,
  RefreshCw,
  Plus,
  Upload,
  Edit3,
  Trash2,
  X,
  Save,
  HardDrive,
  Loader2,
  Camera,
  FolderOpen,
  Star,
  Shield,
  MoreVertical,
  Copy,
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Video } from '../types';
import { ProjectUploadsModal } from '../components/ProjectUploadsModal';
import { 
  resolveMediaUrl, 
  isLocalPcPath, 
  isDatabaseVideoUrl,
  cleanPathOrUrl, 
  detectVideoEngine,
  uploadVideoFileToPostgresDb,
  uploadVideoFileToProjectFolder,
  uploadImageFileToProjectFolder,
  copyLocalFileToProjectFolderIfNeeded,
  captureVideoCoverAndDuration,
  persistCoverForVideoSource,
  resolveVideoCoverUrl,
  getCountryFlag 
} from '../utils/helpers';

export const VideosPage: React.FC = () => {
  const { 
    allVideos, 
    models, 
    studios, 
    openVideoPlayer, 
    blurMode, 
    navigate, 
    refreshFromDatabase, 
    isDbLoading,
    addVideosToModel,
    updateVideo,
    deleteVideo,
    openConfirmDelete,
    toggleVideoFavorite,
    toggleVideoVault,
    vaultUnlocked,
    openVaultModal
  } = useApp();

  // Filter and Layout states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResolution, setSelectedResolution] = useState<string>('all');
  const [selectedModelId, setSelectedModelId] = useState<string>('all');
  const [selectedStudioId, setSelectedStudioId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'title' | 'duration'>('newest');
  const [viewLayout, setViewLayout] = useState<'grid' | 'wide' | 'compact' | 'list'>('grid');
  const [isFullscreenPage, setIsFullscreenPage] = useState<boolean>(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);

  // Quick Add Video Drawer State
  const [showAddVideoDrawer, setShowAddVideoDrawer] = useState<boolean>(false);
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoThumbnail, setNewVideoThumbnail] = useState('');
  const [newVideoType, setNewVideoType] = useState<string>('Local PC');
  const [newVideoCode, setNewVideoCode] = useState('');
  const [newVideoDuration, setNewVideoDuration] = useState('15:00');
  const [newVideoYear, setNewVideoYear] = useState<number | string>(new Date().getFullYear());
  const [newVideoResolution, setNewVideoResolution] = useState('4K Ultra HD');
  const [newVideoDescription, setNewVideoDescription] = useState('');
  const [newVideoTargetModelId, setNewVideoTargetModelId] = useState('');
  const [isSubmittingNewVideo, setIsSubmittingNewVideo] = useState(false);
  const [isUploadingNewDbVideo, setIsUploadingNewDbVideo] = useState(false);
  const [isCapturingNewCover, setIsCapturingNewCover] = useState(false);
  const newVideoFileInputRef = useRef<HTMLInputElement>(null);
  const newDbVideoFileInputRef = useRef<HTMLInputElement>(null);
  const newVideoThumbnailInputRef = useRef<HTMLInputElement>(null);

  // Edit Video Modal State
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [editVideoTitle, setEditVideoTitle] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editVideoThumbnail, setEditVideoThumbnail] = useState('');
  const [editVideoType, setEditVideoType] = useState<string>('Local PC');
  const [editVideoCode, setEditVideoCode] = useState('');
  const [editVideoDuration, setEditVideoDuration] = useState('15:00');
  const [editVideoYear, setEditVideoYear] = useState<number | string>(new Date().getFullYear());
  const [editVideoResolution, setEditVideoResolution] = useState('4K Ultra HD');
  const [editVideoDescription, setEditVideoDescription] = useState('');
  const [editVideoModelId, setEditVideoModelId] = useState('');
  const [editVideoViews, setEditVideoViews] = useState(0);
  const [isSavingEditVideo, setIsSavingEditVideo] = useState(false);
  const [isUploadingEditDbVideo, setIsUploadingEditDbVideo] = useState(false);
  const [isCapturingEditCover, setIsCapturingEditCover] = useState(false);
  const editVideoFileInputRef = useRef<HTMLInputElement>(null);
  const editDbVideoFileInputRef = useRef<HTMLInputElement>(null);
  const editVideoThumbnailInputRef = useRef<HTMLInputElement>(null);
  const [projectFolderTarget, setProjectFolderTarget] = useState<'add' | 'edit' | null>(null);
  const [openMenuVideoKey, setOpenMenuVideoKey] = useState<string | null>(null);
  const [copiedVideoId, setCopiedVideoId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuVideoKey) return;
    const handleClose = () => setOpenMenuVideoKey(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuVideoKey(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuVideoKey]);

  const handleCopyVideoPath = (e: React.MouseEvent, video: Video) => {
    e.stopPropagation();
    if (video.url) {
      navigator.clipboard.writeText(video.url);
      setCopiedVideoId(video.id);
      setTimeout(() => setCopiedVideoId(null), 2000);
    }
  };

  // Toggle browser fullscreen
  const togglePageFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreenPage(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreenPage(false);
    }
  };

  // Browse Local PC Video for Add Drawer
  const handleBrowseLocalVideoForAdd = () => {
    newVideoFileInputRef.current?.click();
  };

  // Browse Local PC Cover for Add Drawer
  const handleBrowseLocalThumbnailForAdd = () => {
    newVideoThumbnailInputRef.current?.click();
  };

  // Browse Local PC Video for Edit Modal
  const handleBrowseLocalVideoForEdit = () => {
    editVideoFileInputRef.current?.click();
  };

  // Browse Local PC Cover for Edit Modal
  const handleBrowseLocalThumbnailForEdit = () => {
    editVideoThumbnailInputRef.current?.click();
  };

  // Add Video file change handler
  const handleNewVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetModel = models.find((m) => m.id === newVideoTargetModelId);
      const uploaded = await uploadVideoFileToProjectFolder(file, targetModel?.name);
      setNewVideoUrl(uploaded.url);
      setNewVideoType('Local PC');
      if (uploaded.coverDataUrl) {
        setNewVideoThumbnail(uploaded.coverDataUrl);
      }
      if (uploaded.duration) {
        setNewVideoDuration(uploaded.duration);
      }
      if (!newVideoTitle.trim()) {
        setNewVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      console.error('Failed uploading video file to project folder:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleNewThumbnailFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetModel = models.find((m) => m.id === newVideoTargetModelId);
      const uploadedUrl = await uploadImageFileToProjectFolder(file, targetModel?.name);
      setNewVideoThumbnail(uploadedUrl);
    } catch (err) {
      console.error('Failed uploading thumbnail file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // Upload video file directly to PostgreSQL DB for Add Drawer
  const handleNewDbVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingNewDbVideo(true);
    try {
      const res = await uploadVideoFileToPostgresDb(file);
      setNewVideoUrl(res.url);
      setNewVideoType('Database');
      if (res.coverUrl) {
        setNewVideoThumbnail(res.coverUrl);
      }
      if (res.duration) {
        setNewVideoDuration(res.duration);
      }
      if (!newVideoTitle.trim()) {
        setNewVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err: any) {
      alert(`Database upload failed: ${err?.message || 'Unable to upload video to PostgreSQL'}`);
    } finally {
      setIsUploadingNewDbVideo(false);
      if (newDbVideoFileInputRef.current) {
        newDbVideoFileInputRef.current.value = '';
      }
    }
  };

  // Capture cover frame & title from current Add video URL
  const handleCaptureNewCoverFromVideo = async () => {
    const cleanUrl = cleanPathOrUrl(newVideoUrl);
    if (!cleanUrl) return;
    setIsCapturingNewCover(true);
    try {
      const { coverDataUrl, duration, title } = await captureVideoCoverAndDuration(cleanUrl, newVideoType);
      if (duration) setNewVideoDuration(duration);
      if (title && (!newVideoTitle.trim() || newVideoTitle === 'Untitled Video Release')) {
        setNewVideoTitle(title);
      }
      if (coverDataUrl) {
        const finalCover = await persistCoverForVideoSource(cleanUrl, coverDataUrl, duration);
        setNewVideoThumbnail(finalCover);
      }
    } finally {
      setIsCapturingNewCover(false);
    }
  };

  const handleQuickAddVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVideoUrl.trim() && !newVideoTitle.trim()) return;
    const targetModel = models.find((m) => m.id === newVideoTargetModelId) || models[0];
    if (!targetModel) {
      alert('Please select or create at least one performer to attach this video release.');
      return;
    }

    setIsSubmittingNewVideo(true);
    try {
      const cleanUrl = cleanPathOrUrl(newVideoUrl);
      const cleanThumbnail = cleanPathOrUrl(newVideoThumbnail);
      const isDb = isDatabaseVideoUrl(cleanUrl) || newVideoType === 'Database';
      const isLocal = !isDb && (newVideoType === 'Local PC' || isLocalPcPath(cleanUrl));
      const resolvedEngine = isDb
        ? 'Database'
        : isLocal
        ? 'Local PC'
        : newVideoType || detectVideoEngine(null, cleanUrl);

      const finalVideoUrl =
        resolvedEngine === 'Local PC'
          ? await copyLocalFileToProjectFolderIfNeeded(cleanUrl, 'video', targetModel.name)
          : cleanUrl;
      const finalThumbUrl = cleanThumbnail
        ? await copyLocalFileToProjectFolderIfNeeded(cleanThumbnail, 'image', targetModel.name)
        : '';

      await addVideosToModel(targetModel.id, [
        {
          title: newVideoTitle.trim() || 'Untitled Video Release',
          url: finalVideoUrl,
          thumbnailUrl: finalThumbUrl || (isDb && finalVideoUrl ? `${finalVideoUrl}/cover` : targetModel.avatarUrl),
          videoType: resolvedEngine,
          code: newVideoCode.trim() || `VID-${Math.floor(100 + Math.random() * 900)}`,
          duration: newVideoDuration.trim() || '15:00',
          year: newVideoYear ? Number(newVideoYear) : new Date().getFullYear(),
          resolution: newVideoResolution || '4K Ultra HD',
          description: newVideoDescription.trim() || undefined,
        },
      ]);
      setNewVideoTitle('');
      setNewVideoUrl('');
      setNewVideoThumbnail('');
      setNewVideoCode('');
      setNewVideoDuration('15:00');
      setNewVideoYear(new Date().getFullYear());
      setNewVideoResolution('4K Ultra HD');
      setNewVideoDescription('');
      setShowAddVideoDrawer(false);
    } catch (err) {
      console.error('Error adding video:', err);
    } finally {
      setIsSubmittingNewVideo(false);
    }
  };

  // Open Edit Video Modal
  const openEditVideoModal = (video: Video) => {
    const cleanUrl = cleanPathOrUrl(video.url || '');
    setEditingVideo(video);
    setEditVideoTitle(video.title || '');
    setEditVideoUrl(cleanUrl);
    setEditVideoThumbnail(video.thumbnailUrl || '');
    setEditVideoType(
      isDatabaseVideoUrl(cleanUrl) || video.videoType === 'Database'
        ? 'Database'
        : isLocalPcPath(cleanUrl)
        ? 'Local PC'
        : video.videoType || 'IF'
    );
    setEditVideoCode(video.code || '');
    setEditVideoDuration(video.duration || '15:00');
    setEditVideoYear(video.year || new Date().getFullYear());
    setEditVideoResolution(video.resolution || '4K Ultra HD');
    setEditVideoDescription(video.description || '');
    setEditVideoModelId(video.modelId || (models[0]?.id || ''));
    setEditVideoViews(video.views || 0);
  };

  const handleEditVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetModel = models.find((m) => m.id === editVideoModelId);
      const uploaded = await uploadVideoFileToProjectFolder(file, targetModel?.name);
      setEditVideoUrl(uploaded.url);
      setEditVideoType('Local PC');
      if (uploaded.coverDataUrl) {
        setEditVideoThumbnail(uploaded.coverDataUrl);
      }
      if (uploaded.duration) {
        setEditVideoDuration(uploaded.duration);
      }
      if (!editVideoTitle.trim()) {
        setEditVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      console.error('Failed uploading edit video file to project folder:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // Upload replacement video file to PostgreSQL DB in Edit Modal
  const handleEditDbVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingEditDbVideo(true);
    try {
      const res = await uploadVideoFileToPostgresDb(file);
      setEditVideoUrl(res.url);
      setEditVideoType('Database');
      if (res.coverUrl) {
        setEditVideoThumbnail(res.coverUrl);
      }
      if (res.duration) {
        setEditVideoDuration(res.duration);
      }
      if (!editVideoTitle.trim() || editVideoTitle === 'Untitled Video') {
        setEditVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err: any) {
      alert(`Database upload failed: ${err?.message || 'Unable to upload video to PostgreSQL'}`);
    } finally {
      setIsUploadingEditDbVideo(false);
      if (editDbVideoFileInputRef.current) {
        editDbVideoFileInputRef.current.value = '';
      }
    }
  };

  // Capture cover frame & title from current Edit video URL
  const handleCaptureEditCoverFromVideo = async () => {
    const cleanUrl = cleanPathOrUrl(editVideoUrl);
    if (!cleanUrl) return;
    setIsCapturingEditCover(true);
    try {
      const { coverDataUrl, duration, title } = await captureVideoCoverAndDuration(cleanUrl, editVideoType);
      if (duration) setEditVideoDuration(duration);
      if (title && (!editVideoTitle.trim() || editVideoTitle === 'Untitled Video')) {
        setEditVideoTitle(title);
      }
      if (coverDataUrl) {
        const finalCover = await persistCoverForVideoSource(cleanUrl, coverDataUrl, duration);
        setEditVideoThumbnail(finalCover);
      }
    } finally {
      setIsCapturingEditCover(false);
    }
  };

  const handleEditThumbnailFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetModel = models.find((m) => m.id === editVideoModelId);
      const uploadedUrl = await uploadImageFileToProjectFolder(file, targetModel?.name);
      setEditVideoThumbnail(uploadedUrl);
    } catch (err) {
      console.error('Failed uploading edit thumbnail file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveVideoEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    setIsSavingEditVideo(true);
    try {
      const cleanUrl = cleanPathOrUrl(editVideoUrl);
      const cleanThumbnail = cleanPathOrUrl(editVideoThumbnail);
      const isDb = isDatabaseVideoUrl(cleanUrl) || editVideoType === 'Database';
      const isLocal = !isDb && (editVideoType === 'Local PC' || isLocalPcPath(cleanUrl));
      const resolvedEngine = isDb
        ? 'Database'
        : isLocal
        ? 'Local PC'
        : editVideoType || detectVideoEngine(null, cleanUrl);
      const targetModel = models.find((m) => m.id === (editVideoModelId || editingVideo.modelId));

      const finalVideoUrl =
        resolvedEngine === 'Local PC'
          ? await copyLocalFileToProjectFolderIfNeeded(cleanUrl, 'video', targetModel?.name)
          : cleanUrl;
      const finalThumbUrl = cleanThumbnail
        ? await copyLocalFileToProjectFolderIfNeeded(cleanThumbnail, 'image', targetModel?.name)
        : '';

      await updateVideo(editingVideo.id, editingVideo.modelId, {
        title: editVideoTitle.trim() || 'Untitled Video',
        url: finalVideoUrl,
        thumbnailUrl: finalThumbUrl || (isDb && finalVideoUrl ? `${finalVideoUrl}/cover` : undefined),
        videoType: resolvedEngine,
        code: editVideoCode.trim() || undefined,
        duration: editVideoDuration.trim() || '15:00',
        year: editVideoYear ? Number(editVideoYear) : new Date().getFullYear(),
        resolution: editVideoResolution || '4K Ultra HD',
        description: editVideoDescription.trim() || undefined,
        modelId: editVideoModelId || editingVideo.modelId,
        views: Number(editVideoViews) || 0,
      });
      setEditingVideo(null);
    } catch (err) {
      console.error('Error saving video edit:', err);
    } finally {
      setIsSavingEditVideo(false);
    }
  };

  // Filtered & Sorted Videos
  const filteredVideos = useMemo(() => {
    let result = [...allVideos];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.modelName?.toLowerCase().includes(q) ||
          v.description?.toLowerCase().includes(q) ||
          v.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Resolution filter
    if (selectedResolution !== 'all') {
      result = result.filter((v) => v.resolution?.toUpperCase().includes(selectedResolution.toUpperCase()));
    }

    // Model filter
    if (selectedModelId !== 'all') {
      result = result.filter((v) => v.modelId === selectedModelId);
    }

    // Studio filter
    if (selectedStudioId !== 'all') {
      const studioModelIds = new Set(
        models.filter((m) => m.studioId === selectedStudioId).map((m) => m.id)
      );
      result = result.filter((v) => studioModelIds.has(v.modelId));
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'newest') {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;
        return (b.year || 0) - (a.year || 0);
      }
      if (sortBy === 'popular') {
        return (b.views || 0) - (a.views || 0);
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'duration') {
        return (b.duration || '').localeCompare(a.duration || '');
      }
      return 0;
    });

    return result;
  }, [allVideos, models, searchQuery, selectedResolution, selectedModelId, selectedStudioId, sortBy]);

  return (
    <div className={`space-y-6 pb-16 animate-in fade-in duration-300 ${isFullscreenPage ? 'max-w-none' : ''}`}>
      {/* Header Banner with Fullscreen & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm shadow-emerald-500/10">
              <Film className="w-5 h-5" />
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-extrabold text-zinc-100 tracking-tight">
                All Video Releases
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-xs font-bold text-purple-300">
                {filteredVideos.length} {filteredVideos.length === 1 ? 'Video' : 'Videos'}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 font-mono">
                <Database className="w-3 h-3 text-purple-400" />
                <span>Collection:</span>
                <span className="text-purple-400 font-bold">videos</span>
              </span>
            </div>
          </div>
          <p className="text-xs md:text-sm text-zinc-400 mt-1.5">
            Full catalog of studio releases, exclusive talent clips, and 4K ultra-high definition premieres synced from database.
          </p>
        </div>

        {/* Top Actions: Add Video, Sync, Fullscreen & View Mode */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Add Video Button */}
          <button
            onClick={() => setShowAddVideoDrawer(!showAddVideoDrawer)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add / Upload Video</span>
          </button>

          {/* Refresh from Database */}
          <button
            onClick={() => refreshFromDatabase()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-emerald-400 border border-zinc-800 transition-all cursor-pointer"
            title="Refresh videos directly from database collection"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isDbLoading ? 'animate-spin text-emerald-400' : ''}`} />
            <span className="hidden sm:inline">Sync DB</span>
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={togglePageFullscreen}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              isFullscreenPage
                ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-lg shadow-amber-500/20'
                : 'bg-zinc-900/90 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700'
            }`}
            title="Toggle Fullscreen View"
          >
            {isFullscreenPage ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-emerald-400" />
                <span>Full Screen</span>
              </>
            )}
          </button>

          {/* Toggle Filters Button */}
          <button
            onClick={() => setShowFiltersPanel(!showFiltersPanel)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              showFiltersPanel
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-zinc-900/90 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          {/* Grid Layout Switcher */}
          <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            <button
              onClick={() => setViewLayout('compact')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewLayout === 'compact' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Compact 4-Column Grid"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewLayout('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewLayout === 'grid' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Standard 3-Column Grid"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewLayout('wide')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewLayout === 'wide' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Wide 2-Column Theater View"
            >
              <Tv className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewLayout('list')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewLayout === 'list' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Detailed List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Video Drawer */}
      {showAddVideoDrawer && (
        <form
          onSubmit={handleQuickAddVideoSubmit}
          className="p-5 rounded-3xl bg-zinc-900 border border-amber-500/40 shadow-2xl space-y-4 animate-in slide-in-from-top-2 duration-200"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Film className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-sm md:text-base font-bold text-zinc-100">Add New Video Release</h3>
                <p className="text-xs text-zinc-400">Supports Local PC paths (e.g. C:\wehgfehg\sdkjke.mp4), uploads, and streaming URLs</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddVideoDrawer(false)}
              className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Title */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-zinc-300">Video Title *</label>
              <input
                type="text"
                required
                value={newVideoTitle}
                onChange={(e) => setNewVideoTitle(e.target.value)}
                placeholder="e.g. Tokyo Midnight Premiere Edition"
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs md:text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none"
              />
            </div>

            {/* Video URL or File Upload */}
            <div className="space-y-1 md:col-span-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-semibold text-zinc-300">Video Stream URL, PostgreSQL DB Stream, or Local PC Path *</label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    ref={newVideoFileInputRef}
                    onChange={handleNewVideoFileChange}
                    accept="video/*"
                    className="hidden"
                  />
                  <input
                    type="file"
                    ref={newDbVideoFileInputRef}
                    onChange={handleNewDbVideoUpload}
                    accept="video/*"
                    className="hidden"
                  />
                  {(newVideoType === 'Local PC' || newVideoType === 'Database') && (
                    <button
                      type="button"
                      onClick={() => setProjectFolderTarget('add')}
                      className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                      title="Browse or upload videos in the project /uploads folder"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Project Folder...</span>
                    </button>
                  )}
                  {(newVideoType === 'Local PC' || newVideoType === 'Database') && (
                    <button
                      type="button"
                      disabled={isUploadingNewDbVideo}
                      onClick={() =>
                        newVideoType === 'Database'
                          ? newDbVideoFileInputRef.current?.click()
                          : handleBrowseLocalVideoForAdd()
                      }
                      className={`text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                        newVideoType === 'Database'
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-amber-400 hover:text-amber-300'
                      }`}
                    >
                      {isUploadingNewDbVideo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : newVideoType === 'Database' ? (
                        <Database className="w-3.5 h-3.5" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isUploadingNewDbVideo
                          ? 'Uploading to DB...'
                          : newVideoType === 'Database'
                          ? 'Upload Video to DB...'
                          : 'Browse Local PC Video...'}
                      </span>
                    </button>
                  )}
                  {newVideoType !== 'Database' && (
                    <button
                      type="button"
                      disabled={isUploadingNewDbVideo}
                      onClick={() => newDbVideoFileInputRef.current?.click()}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Upload to DB</span>
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                required
                value={newVideoUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewVideoUrl(val);
                  const clean = cleanPathOrUrl(val);
                  if (isDatabaseVideoUrl(clean)) {
                    setNewVideoType('Database');
                  } else if (isLocalPcPath(clean)) {
                    setNewVideoType('Local PC');
                  } else if (clean.startsWith('http://') || clean.startsWith('https://')) {
                    setNewVideoType(detectVideoEngine(null, clean));
                  }
                }}
                placeholder="e.g. /api/db-videos/..., E:\Vivamax\clip.mp4, or https://..."
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs md:text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none font-mono"
              />
            </div>

            {/* Target Performer Selection */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-zinc-300">Assign to Performer / Model *</label>
              <select
                value={newVideoTargetModelId}
                onChange={(e) => setNewVideoTargetModelId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs md:text-sm text-zinc-100 focus:border-amber-500 outline-none"
              >
                <option value="">Select Talent / Performer...</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {getCountryFlag(m.nationality)} {m.name} ({m.nationality || 'Model'})
                  </option>
                ))}
              </select>
            </div>

            {/* Thumbnail URL or File Upload */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-300">Cover Thumbnail (Optional)</label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="file"
                    ref={newVideoThumbnailInputRef}
                    onChange={handleNewThumbnailFileChange}
                    accept="image/*"
                    className="hidden"
                  />
                  {newVideoUrl.trim() && (
                    <button
                      type="button"
                      disabled={isCapturingNewCover}
                      onClick={handleCaptureNewCoverFromVideo}
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Get cover, title & duration from this video type"
                    >
                      {isCapturingNewCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                      <span>{isCapturingNewCover ? 'Extracting...' : 'Get Cover & Title'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleBrowseLocalThumbnailForAdd}
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Browse Cover...</span>
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={newVideoThumbnail}
                onChange={(e) => setNewVideoThumbnail(e.target.value)}
                placeholder="Auto-captured from DB video, or paste URL / path"
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none"
              />
            </div>

            {/* Engine Type */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-300">Video Engine Type</label>
              <select
                value={newVideoType}
                onChange={(e) => setNewVideoType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
              >
                <option value="Database">PostgreSQL DB (Upload Video)</option>
                <option value="Local PC">Local PC File</option>
                <option value="MP4">MP4 Direct Link</option>
                <option value="IF">IF (Iframe Embed)</option>
                <option value="M3U8">M3U8 (HLS Stream)</option>
              </select>
            </div>

            {/* Code & Duration */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Code / ID</label>
                <input
                  type="text"
                  value={newVideoCode}
                  onChange={(e) => setNewVideoCode(e.target.value)}
                  placeholder="VID-901"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Duration</label>
                <input
                  type="text"
                  value={newVideoDuration}
                  onChange={(e) => setNewVideoDuration(e.target.value)}
                  placeholder="15:00"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                />
              </div>
            </div>

            {/* Year & Resolution */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Year</label>
                <input
                  type="number"
                  value={newVideoYear}
                  onChange={(e) => setNewVideoYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Resolution</label>
                <select
                  value={newVideoResolution}
                  onChange={(e) => setNewVideoResolution(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                >
                  <option value="4K Ultra HD">4K Ultra HD</option>
                  <option value="1080p Full HD">1080p Full HD</option>
                  <option value="720p HD">720p HD</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={() => setShowAddVideoDrawer(false)}
              className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingNewVideo}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmittingNewVideo ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Writing to PostgreSQL...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Push Video Release</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Edit Video Modal for Videos Page */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <form
            onSubmit={handleSaveVideoEditSubmit}
            className="w-full max-w-xl p-6 rounded-3xl bg-zinc-900 border border-amber-500/40 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Film className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-zinc-100">Edit Video Release Details</h3>
                  <p className="text-xs text-zinc-400 font-mono">Synced live with PostgreSQL</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Video / Thumbnail Live Preview Bar */}
            <div className="relative w-full aspect-video rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center group/prev">
              <img
                src={resolveVideoCoverUrl({ thumbnailUrl: editVideoThumbnail, url: editVideoUrl, videoType: editVideoType })}
                alt="Video Preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    openVideoPlayer({
                      ...editingVideo,
                      title: editVideoTitle,
                      url: editVideoUrl,
                      thumbnailUrl: editVideoThumbnail,
                      videoType: editVideoType,
                      duration: editVideoDuration,
                      resolution: editVideoResolution,
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold shadow-lg flex items-center gap-1.5 transition-all hover:scale-105 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-zinc-950" />
                  <span>Test Play Video Now</span>
                </button>
              </div>

              {/* Format Badge */}
              <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                <span className="text-[10px] bg-zinc-900/90 text-amber-400 px-2 py-0.5 rounded border border-zinc-700 font-mono font-bold">
                  {editVideoType}
                </span>
                {(editVideoType === 'Database' || isDatabaseVideoUrl(editVideoUrl)) ? (
                  <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40 font-mono font-bold flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    <span>PostgreSQL DB</span>
                  </span>
                ) : isLocalPcPath(editVideoUrl) ? (
                  <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40 font-mono font-bold flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Local File</span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              {/* Video Title */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Video Title <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editVideoTitle}
                  onChange={(e) => setEditVideoTitle(e.target.value)}
                  placeholder="e.g. Premium Tokyo Night Shoot"
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-amber-400 outline-none"
                />
              </div>

              {/* Video URL or Local PC File Path */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <label className="text-xs font-semibold text-zinc-300">
                    Video Stream URL, PostgreSQL DB Stream, or Local PC Path <span className="text-amber-400">*</span>
                  </label>

                  <div className="flex items-center gap-2.5">
                    <input
                      type="file"
                      ref={editVideoFileInputRef}
                      onChange={handleEditVideoFileChange}
                      accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-matroska,video/x-msvideo,video/*"
                      className="hidden"
                    />
                    <input
                      type="file"
                      ref={editDbVideoFileInputRef}
                      onChange={handleEditDbVideoUpload}
                      accept="video/*"
                      className="hidden"
                    />

                    {(editVideoType === 'Local PC' || editVideoType === 'Database') && (
                      <button
                        type="button"
                        onClick={() => setProjectFolderTarget('edit')}
                        className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                        title="Browse or upload videos in the project /uploads folder"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>Project Folder...</span>
                      </button>
                    )}
                    {(editVideoType === 'Local PC' || editVideoType === 'Database') && (
                      <button
                        type="button"
                        disabled={isUploadingEditDbVideo}
                        onClick={() =>
                          editVideoType === 'Database'
                            ? editDbVideoFileInputRef.current?.click()
                            : handleBrowseLocalVideoForEdit()
                        }
                        className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                          editVideoType === 'Database'
                            ? 'text-emerald-400 hover:text-emerald-300'
                            : 'text-amber-400 hover:text-amber-300'
                        }`}
                      >
                        {isUploadingEditDbVideo ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : editVideoType === 'Database' ? (
                          <Database className="w-3 h-3" />
                        ) : (
                          <Upload className="w-3 h-3" />
                        )}
                        <span>
                          {isUploadingEditDbVideo
                            ? 'Uploading to DB...'
                            : editVideoType === 'Database'
                            ? 'Upload Video to DB...'
                            : 'Browse Local PC Video...'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  required
                  value={editVideoUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditVideoUrl(val);
                    const clean = cleanPathOrUrl(val);
                    if (isDatabaseVideoUrl(clean)) {
                      setEditVideoType('Database');
                    } else if (isLocalPcPath(clean)) {
                      setEditVideoType('Local PC');
                    } else if (clean.startsWith('http://') || clean.startsWith('https://')) {
                      setEditVideoType(detectVideoEngine(null, clean));
                    }
                  }}
                  placeholder="e.g. /api/db-videos/..., E:\Movies\clip.mp4, or https://..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-amber-400 outline-none"
                />
                <p className="text-[10px] text-zinc-500 mt-1">
                  Supports PostgreSQL DB uploads (<code className="text-emerald-300/80">/api/db-videos/...</code>), local disk paths, or web URLs.
                </p>
              </div>

              {/* Cover Thumbnail Image */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <label className="text-xs font-semibold text-zinc-300">
                    Cover Thumbnail URL (Optional)
                  </label>

                  <div className="flex items-center gap-2.5">
                    <input
                      type="file"
                      ref={editVideoThumbnailInputRef}
                      onChange={handleEditThumbnailFileChange}
                      accept="image/*"
                      className="hidden"
                    />

                    {editVideoUrl.trim() && (
                      <button
                        type="button"
                        disabled={isCapturingEditCover}
                        onClick={handleCaptureEditCoverFromVideo}
                        className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Get cover, title & duration from this video type"
                      >
                        {isCapturingEditCover ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
                        <span>{isCapturingEditCover ? 'Extracting...' : 'Get Cover & Title'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleBrowseLocalThumbnailForEdit}
                      className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Browse Cover Photo...</span>
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={editVideoThumbnail}
                  onChange={(e) => setEditVideoThumbnail(e.target.value)}
                  placeholder="https://... cover image URL, /api/db-videos/.../cover, or local image path"
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-amber-400 outline-none"
                />
              </div>

              {/* Grid with Engine Type, Code, Duration, Year, Resolution */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Engine Type */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Playback Engine
                  </label>
                  <select
                    value={editVideoType}
                    onChange={(e) => setEditVideoType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-amber-400 outline-none"
                  >
                    <option value="Database">PostgreSQL DB (Upload Video)</option>
                    <option value="Local PC">Local PC File</option>
                    <option value="MP4">MP4 Direct Link</option>
                    <option value="IF">IF (Iframe Embed)</option>
                    <option value="M3U8">M3U8 (HLS Stream)</option>
                  </select>
                </div>

                {/* Video Code */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Video Code / ID
                  </label>
                  <input
                    type="text"
                    value={editVideoCode}
                    onChange={(e) => setEditVideoCode(e.target.value)}
                    placeholder="e.g. VID-901"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-amber-400 outline-none"
                  />
                </div>

                {/* Duration */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={editVideoDuration}
                    onChange={(e) => setEditVideoDuration(e.target.value)}
                    placeholder="18:45"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-amber-400 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Resolution */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Resolution
                  </label>
                  <select
                    value={editVideoResolution}
                    onChange={(e) => setEditVideoResolution(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-amber-400 outline-none"
                  >
                    <option value="4K Ultra HD">4K Ultra HD</option>
                    <option value="1080p Full HD">1080p Full HD</option>
                    <option value="720p HD">720p HD</option>
                    <option value="2K QHD">2K QHD</option>
                    <option value="8K UHD">8K UHD</option>
                  </select>
                </div>

                {/* Year */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Release Year
                  </label>
                  <input
                    type="number"
                    value={editVideoYear}
                    onChange={(e) => setEditVideoYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-amber-400 outline-none"
                  />
                </div>

                {/* Views */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Views Count
                  </label>
                  <input
                    type="number"
                    value={editVideoViews}
                    onChange={(e) => setEditVideoViews(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-amber-400 outline-none"
                  />
                </div>
              </div>

              {/* Reassign Model */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Target Performer / Model
                </label>
                <select
                  value={editVideoModelId}
                  onChange={(e) => setEditVideoModelId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-amber-400 outline-none"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      👤 {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Video Description */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Description / Synopsis
                </label>
                <textarea
                  rows={2}
                  value={editVideoDescription}
                  onChange={(e) => setEditVideoDescription(e.target.value)}
                  placeholder="Enter synopsis or description..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-amber-400 outline-none"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  const targetVideo = editingVideo;
                  openConfirmDelete({
                    title: 'Delete Video?',
                    message: 'This will remove the video release from the catalog and delete its uploaded file from the project folder.',
                    itemName: targetVideo.title,
                    fileUrl: targetVideo.url,
                    onConfirm: async () => {
                      await deleteVideo(targetVideo.id, targetVideo.modelId);
                      setEditingVideo(null);
                    },
                  });
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-400 hover:text-white text-xs font-bold transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Video</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingVideo(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditVideo || !editVideoTitle.trim()}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold shadow-lg shadow-amber-500/20 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSavingEditVideo ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="space-y-4">
        {/* Quick Search & Sort Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Live Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search videos by title, actor, or tags..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-200"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Resolution Buttons & Sort Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 rounded-xl bg-zinc-900/90 border border-zinc-800">
              {['all', '4K', '1080p', '720p'].map((res) => (
                <button
                  key={res}
                  onClick={() => setSelectedResolution(res)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selectedResolution === res
                      ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {res === 'all' ? 'All Res' : res}
                </button>
              ))}
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-xs font-semibold text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="popular" className="bg-zinc-900 text-zinc-200">Most Viewed</option>
                <option value="newest" className="bg-zinc-900 text-zinc-200">Newest Releases</option>
                <option value="title" className="bg-zinc-900 text-zinc-200">Title (A-Z)</option>
                <option value="duration" className="bg-zinc-900 text-zinc-200">Duration</option>
              </select>
            </div>
          </div>
        </div>

        {/* Expanded Filters Drawer / Panel */}
        {showFiltersPanel && (
          <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-4 animate-in slide-in-from-top-2 duration-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {/* Actor Filter */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Filter by Performer / Model
                </label>
                <select
                  value={selectedModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="all">All Performers ({models.length})</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.videos?.length || 0} videos)
                    </option>
                  ))}
                </select>
              </div>

              {/* Studio Filter */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Filter by Studio
                </label>
                <select
                  value={selectedStudioId}
                  onChange={(e) => setSelectedStudioId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="all">All Studios ({studios.length})</option>
                  {studios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reset Filters */}
              <div className="flex items-end">
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedResolution('all');
                    setSelectedModelId('all');
                    setSelectedStudioId('all');
                    setSortBy('popular');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Talent Quick Avatars Carousel Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none pt-1">
          <button
            onClick={() => setSelectedModelId('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedModelId === 'all'
                ? 'bg-emerald-500 text-zinc-950 font-bold shadow-md shadow-emerald-500/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            All Actors ({allVideos.length} vids)
          </button>

          {models
            .filter((m) => (vaultUnlocked || !m.isVaulted) && m.videos && m.videos.some((v) => vaultUnlocked || !v.isVaulted))
            .map((m) => {
              const count = vaultUnlocked ? m.videos.length : m.videos.filter((v) => !v.isVaulted).length;
              return (
              <button
                key={m.id}
                onClick={() => setSelectedModelId(selectedModelId === m.id ? 'all' : m.id)}
                className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  selectedModelId === m.id
                    ? 'bg-emerald-500 text-zinc-950 font-bold shadow-md shadow-emerald-500/20'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                <img
                  src={m.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                  alt={m.name}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover"
                />
                <span>{m.name}</span>
                <span className="text-[10px] opacity-70">({count})</span>
              </button>
              );
            })}
        </div>
      </div>

      {/* Videos Catalog Layout Rendering */}
      {filteredVideos.length > 0 ? (
        <div>
          {/* 1. Standard 3-Column Grid — portrait photo style */}
          {viewLayout === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredVideos.map((video) => {
                const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
                const menuKey = `grid-${video.id}`;
                const isMenuOpen = openMenuVideoKey === menuKey;
                return (
                <div
                  key={video.id}
                  className={`group relative rounded-2xl bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                    isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
                  } ${
                    video.isVaulted
                      ? 'border-emerald-500/60 hover:border-emerald-400'
                      : 'border-zinc-800/80 hover:border-amber-500/50'
                  }`}
                >
                  <img
                    src={resolveVideoCoverUrl(video)}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    onClick={() => openVideoPlayer(video)}
                    className={`w-full h-full rounded-2xl object-cover object-center transition-transform duration-500 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''}`}
                    loading="lazy"
                  />

                  {/* Top badges & 3-Dot Action Menu */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
                    <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap">
                      <button
                        onClick={(e) => { e.stopPropagation(); openVideoPlayer(video); }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-950/90 hover:bg-amber-500 text-amber-400 hover:text-zinc-950 border border-amber-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm transition-all"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{video.code || 'VIDEO'}</span>
                      </button>
                      {isDb && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/90 text-zinc-950 text-[10px] font-bold flex items-center gap-1 shadow-md">
                          <Database className="w-2.5 h-2.5" />
                          <span>DB</span>
                        </span>
                      )}
                      {video.isFavorite && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-amber-400 text-[10px] font-bold shadow-md flex items-center">
                          <Star className="w-3 h-3 fill-amber-400" />
                        </span>
                      )}
                      {video.isVaulted && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                          <Shield className="w-3 h-3 fill-emerald-400/20" />
                        </span>
                      )}
                    </div>

                    <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuVideoKey((prev) => (prev === menuKey ? null : menuKey));
                        }}
                        className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                          isMenuOpen
                            ? 'bg-zinc-800 border-amber-500/60 text-white'
                            : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
                        }`}
                        title="Video actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-9 w-44 sm:w-48 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleVideoFavorite(video.id, video.modelId);
                              setOpenMenuVideoKey(null);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                          >
                            <Star className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-amber-400'}`} />
                            <span>{video.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              if (!vaultUnlocked) {
                                openVaultModal();
                              } else {
                                toggleVideoVault(video.id, video.modelId);
                              }
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                          >
                            <Shield className={`w-3.5 h-3.5 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
                            <span>
                              {!vaultUnlocked
                                ? 'Unlock Vault'
                                : video.isVaulted
                                ? 'Remove from Vault'
                                : 'Add to Vault'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openVideoPlayer(video);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
                            <span>Play Video</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openEditVideoModal(video);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Edit Video</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              handleCopyVideoPath(e, video);
                              setOpenMenuVideoKey(null);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedVideoId === video.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span>{copiedVideoId === video.id ? 'Copied!' : 'Copy Video URL'}</span>
                          </button>

                          <div className="my-1 border-t border-zinc-800" />

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openConfirmDelete({
                                title: 'Delete Video?',
                                message: 'This will remove the video from the catalog and delete its uploaded file from the project folder.',
                                itemName: video.title,
                                fileUrl: video.url,
                                onConfirm: () => deleteVideo(video.id, video.modelId),
                              });
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Video</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Duration badge */}
                  {video.duration && (
                    <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-zinc-950/90 backdrop-blur-md border border-zinc-700/60 text-[11px] font-bold text-zinc-200 flex items-center gap-1 shadow-sm pointer-events-none z-10">
                      <Clock className="w-3 h-3 text-zinc-400" />
                      <span>{video.duration}</span>
                    </div>
                  )}

                  {/* Centre play on hover */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-14 h-14 rounded-full bg-amber-500/90 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-500/40 backdrop-blur-sm transition-all duration-300 transform scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100">
                      <Play className="w-6 h-6 fill-zinc-950 ml-0.5" />
                    </div>
                  </div>

                  {/* Bottom hover info */}
                  <div
                    onClick={() => openVideoPlayer(video)}
                    className="absolute inset-0 rounded-2xl bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4 cursor-pointer"
                  >
                    {video.modelName && (
                      <div className="text-xs font-bold text-amber-400">{video.modelName}</div>
                    )}
                    <p className="text-xs text-zinc-200 font-semibold line-clamp-2 mt-0.5">{video.title}</p>
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                      {video.year && <span>{video.year}</span>}
                      <span className="text-[10px] bg-zinc-900/90 text-zinc-200 px-2 py-0.5 rounded border border-zinc-700 font-semibold ml-auto">
                        Click to play
                      </span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* 2. Compact Grid — denser portrait photo style */}
          {viewLayout === 'compact' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {filteredVideos.map((video) => {
                const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
                const menuKey = `compact-${video.id}`;
                const isMenuOpen = openMenuVideoKey === menuKey;
                return (
                <div
                  key={video.id}
                  className={`group relative rounded-xl bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5 ${
                    isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
                  } ${
                    video.isVaulted
                      ? 'border-emerald-500/60 hover:border-emerald-400'
                      : 'border-zinc-800/80 hover:border-amber-500/50'
                  }`}
                >
                  <img
                    src={resolveVideoCoverUrl(video)}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    onClick={() => openVideoPlayer(video)}
                    className={`w-full h-full rounded-xl object-cover object-center transition-transform duration-500 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''}`}
                    loading="lazy"
                  />

                  {/* Code & status badges top-left */}
                  <div className="absolute top-2 left-2 flex items-center gap-1 pointer-events-none z-10 flex-wrap max-w-[calc(100%-2.75rem)]">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/90 text-amber-400 border border-amber-500/40 font-mono text-[9px] font-bold flex items-center gap-1 backdrop-blur-sm shadow-sm">
                      <Play className="w-2.5 h-2.5 fill-amber-400" />
                      <span>{video.code || 'VID'}</span>
                    </span>
                    {isDb && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/90 text-zinc-950 text-[9px] font-bold flex items-center gap-0.5 shadow-sm">
                        <Database className="w-2.5 h-2.5" />
                        <span>DB</span>
                      </span>
                    )}
                    {video.isFavorite && (
                      <span className="px-1 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-amber-400 shadow-sm flex items-center">
                        <Star className="w-2.5 h-2.5 fill-amber-400" />
                      </span>
                    )}
                    {video.isVaulted && (
                      <span className="px-1 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 shadow-sm flex items-center">
                        <Shield className="w-2.5 h-2.5 fill-emerald-400/20" />
                      </span>
                    )}
                  </div>

                  {/* Duration bottom-right */}
                  {video.duration && (
                    <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-zinc-950/90 text-[10px] font-bold text-zinc-200 shadow-sm pointer-events-none z-10">
                      {video.duration}
                    </div>
                  )}

                  {/* Hover play + edit actions */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-10 h-10 rounded-full bg-amber-500/90 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-500/40 backdrop-blur-sm transition-all duration-300 transform scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100">
                      <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
                    </div>
                  </div>

                  <div
                    onClick={() => openVideoPlayer(video)}
                    className="absolute inset-0 rounded-xl bg-gradient-to-t from-zinc-950/90 via-zinc-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 cursor-pointer"
                  >
                    <p className="text-[11px] text-zinc-200 font-semibold line-clamp-2">{video.title}</p>
                    {video.modelName && (
                      <div className="text-[10px] text-amber-400 font-bold mt-0.5 truncate">{video.modelName}</div>
                    )}
                  </div>

                  {/* Three-Dot Action Menu on top-right */}
                  <div className="absolute top-2 right-2 z-20" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuVideoKey((prev) => (prev === menuKey ? null : menuKey));
                      }}
                      className={`p-1 rounded-lg border shadow-sm transition-all cursor-pointer ${
                        isMenuOpen
                          ? 'bg-zinc-800 border-amber-500/60 text-white'
                          : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/70 text-zinc-200 hover:text-white'
                      }`}
                      title="Video actions"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-8 w-44 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVideoFavorite(video.id, video.modelId);
                            setOpenMenuVideoKey(null);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          <Star className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-amber-400'}`} />
                          <span>{video.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuVideoKey(null);
                            if (!vaultUnlocked) {
                              openVaultModal();
                            } else {
                              toggleVideoVault(video.id, video.modelId);
                            }
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          <Shield className={`w-3.5 h-3.5 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
                          <span>
                            {!vaultUnlocked
                              ? 'Unlock Vault'
                              : video.isVaulted
                              ? 'Remove from Vault'
                              : 'Add to Vault'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuVideoKey(null);
                            openVideoPlayer(video);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
                          <span>Play Video</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuVideoKey(null);
                            openEditVideoModal(video);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Edit Video</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            handleCopyVideoPath(e, video);
                            setOpenMenuVideoKey(null);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                        >
                          {copiedVideoId === video.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-zinc-400" />
                          )}
                          <span>{copiedVideoId === video.id ? 'Copied!' : 'Copy Video URL'}</span>
                        </button>

                        <div className="my-1 border-t border-zinc-800" />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuVideoKey(null);
                            openConfirmDelete({
                              title: 'Delete Video?',
                              message: 'This will remove the video from the catalog and delete its uploaded file from the project folder.',
                              itemName: video.title,
                              fileUrl: video.url,
                              onConfirm: () => deleteVideo(video.id, video.modelId),
                            });
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium flex items-center gap-2 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Video</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* 3. Wide 2-Column Theater Grid */}
          {viewLayout === 'wide' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredVideos.map((video) => {
                const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
                const isLocal = !isDb && isLocalPcPath(video.url);
                const menuKey = `wide-${video.id}`;
                const isMenuOpen = openMenuVideoKey === menuKey;
                return (
                <div
                  key={video.id}
                  className={`group relative rounded-3xl bg-zinc-900/80 border shadow-xl hover:shadow-2xl transition-all duration-300 ${
                    isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
                  } ${
                    video.isVaulted
                      ? 'border-emerald-500/60 hover:border-emerald-400'
                      : 'border-zinc-800/80 hover:border-emerald-500/40'
                  }`}
                >
                  <div
                    onClick={() => openVideoPlayer(video)}
                    className={`relative w-full aspect-video bg-zinc-950 cursor-pointer ${
                      isMenuOpen ? 'overflow-visible rounded-t-3xl' : 'overflow-hidden'
                    }`}
                  >
                    <img
                      src={resolveVideoCoverUrl(video)}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ${
                        isMenuOpen ? 'rounded-t-3xl' : ''
                      } ${
                        blurMode ? 'blur-active-media' : ''
                      }`}
                    />
                    <div className={`absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent ${isMenuOpen ? 'rounded-t-3xl' : ''}`} />
                    
                    {/* Play button */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-16 h-16 rounded-full bg-emerald-500/90 text-zinc-950 flex items-center justify-center shadow-xl shadow-emerald-500/40 group-hover:scale-110 transition-transform">
                        <Play className="w-7 h-7 fill-zinc-950 ml-1" />
                      </div>
                    </div>

                    {/* Video ID / Code Badge & Resolution */}
                    <div className="absolute top-4 left-4 z-10 flex items-center gap-2 flex-wrap max-w-[calc(100%-4.5rem)]">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openVideoPlayer(video);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-950/90 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/40 font-mono text-xs font-bold flex items-center gap-1.5 shadow-lg transition-all cursor-pointer group/idbtn"
                        title={`Click ID ${video.code || video.id} to play video`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{video.code || `ID-${video.id.substring(0, 6)}`}</span>
                      </button>

                      {isDb && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-zinc-950 font-bold text-[10px] flex items-center gap-1 shadow-md">
                          <Database className="w-3 h-3" />
                          <span>PostgreSQL DB</span>
                        </span>
                      )}

                      {isLocal && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-zinc-950 font-bold text-[10px] flex items-center gap-1 shadow-md">
                          <HardDrive className="w-3 h-3" />
                          <span>Local PC</span>
                        </span>
                      )}

                      {video.isFavorite && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-amber-400 text-[10px] font-bold shadow-md flex items-center">
                          <Star className="w-3 h-3 fill-amber-400" />
                        </span>
                      )}

                      {video.isVaulted && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                          <Shield className="w-3 h-3 fill-emerald-400/20" />
                        </span>
                      )}
                    </div>

                    {/* Three-Dot Action Menu Top Right */}
                    <div className="absolute top-4 right-4 z-20" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuVideoKey((prev) => (prev === menuKey ? null : menuKey));
                        }}
                        className={`p-1.5 rounded-lg border shadow-md cursor-pointer transition-all ${
                          isMenuOpen
                            ? 'bg-zinc-800 border-emerald-500/60 text-white'
                            : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
                        }`}
                        title="Video actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-9 w-48 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleVideoFavorite(video.id, video.modelId);
                              setOpenMenuVideoKey(null);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                          >
                            <Star className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-amber-400'}`} />
                            <span>{video.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              if (!vaultUnlocked) {
                                openVaultModal();
                              } else {
                                toggleVideoVault(video.id, video.modelId);
                              }
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                          >
                            <Shield className={`w-3.5 h-3.5 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
                            <span>
                              {!vaultUnlocked
                                ? 'Unlock Vault'
                                : video.isVaulted
                                ? 'Remove from Vault'
                                : 'Add to Vault'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openVideoPlayer(video);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                            <span>Play Video</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openEditVideoModal(video);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Edit Video</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              handleCopyVideoPath(e, video);
                              setOpenMenuVideoKey(null);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedVideoId === video.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span>{copiedVideoId === video.id ? 'Copied!' : 'Copy Video URL'}</span>
                          </button>

                          <div className="my-1 border-t border-zinc-800" />

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuVideoKey(null);
                              openConfirmDelete({
                                title: 'Delete Video?',
                                message: 'This will remove the video from the catalog and delete its uploaded file from the project folder.',
                                itemName: video.title,
                                fileUrl: video.url,
                                onConfirm: () => deleteVideo(video.id, video.modelId),
                              });
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Video</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="absolute bottom-4 right-4 px-2.5 py-1 rounded-md bg-zinc-950/90 border border-zinc-700/60 text-zinc-200 font-bold text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                      {video.duration || '12:40'}
                    </div>
                  </div>

                  {/* Info Bar */}
                  <div className="p-5 flex items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <h3
                        onClick={() => openVideoPlayer(video)}
                        className="text-lg font-bold text-zinc-100 hover:text-emerald-400 transition-colors cursor-pointer truncate"
                      >
                        {video.title}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-zinc-400">
                        {video.modelName && (
                          <button
                            onClick={() => video.modelId && navigate('model-detail', video.modelId)}
                            className="text-amber-400 font-semibold hover:underline"
                          >
                            {video.modelName}
                          </button>
                        )}
                        {video.year && <span>• {video.year}</span>}
                        {video.views ? <span>• {video.views.toLocaleString()} views</span> : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleVideoFavorite(video.id, video.modelId)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          video.isFavorite
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                            : 'bg-zinc-800 border-transparent text-zinc-400 hover:text-amber-400'
                        }`}
                        title={video.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                      >
                        <Star className={`w-4 h-4 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!vaultUnlocked) {
                            openVaultModal();
                          } else {
                            toggleVideoVault(video.id, video.modelId);
                          }
                        }}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          video.isVaulted
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                            : 'bg-zinc-800 border-transparent text-zinc-400 hover:text-emerald-400'
                        }`}
                        title={!vaultUnlocked ? 'Unlock Vault' : video.isVaulted ? 'Remove from Vault' : 'Add to Vault'}
                      >
                        <Shield className={`w-4 h-4 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : ''}`} />
                      </button>
                      <button
                        onClick={() => openEditVideoModal(video)}
                        className="p-2 rounded-xl bg-zinc-800 hover:bg-cyan-500 hover:text-zinc-950 text-cyan-400 text-xs font-bold transition-all cursor-pointer"
                        title="Edit Video"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openVideoPlayer(video)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-all whitespace-nowrap cursor-pointer shadow-md"
                      >
                        Watch Stream
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* 4. Detailed List View */}
          {viewLayout === 'list' && (
            <div className="space-y-3">
              {filteredVideos.map((video) => {
                const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
                const isLocal = !isDb && isLocalPcPath(video.url);
                return (
                <div
                  key={video.id}
                  className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 transition-all group"
                >
                  <div
                    onClick={() => openVideoPlayer(video)}
                    className="relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden bg-zinc-950 flex-shrink-0 cursor-pointer"
                  >
                    <img
                      src={resolveVideoCoverUrl(video)}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
                        blurMode ? 'blur-active-media' : ''
                      }`}
                    />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/90 text-zinc-950 flex items-center justify-center shadow-lg">
                        <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
                      </div>
                    </div>
                    {video.duration && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-zinc-200">
                        {video.duration}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1 w-full">
                    <div className="flex items-center gap-2">
                      {/* Clickable Video ID Badge */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openVideoPlayer(video);
                        }}
                        className="px-2 py-0.5 rounded bg-zinc-950 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/40 font-mono text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                        title={`Click ID to play ${video.code || video.id}`}
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{video.code || `ID-${video.id.substring(0, 6)}`}</span>
                      </button>

                      {isDb && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 font-bold text-[10px] flex items-center gap-1">
                          <Database className="w-3 h-3" />
                          <span>PostgreSQL DB</span>
                        </span>
                      )}

                      {isLocal && (
                        <span className="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 font-bold text-[10px] flex items-center gap-1">
                          <HardDrive className="w-3 h-3" />
                          <span>Local PC</span>
                        </span>
                      )}

                      {video.resolution && (
                        <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold text-[10px]">
                          {video.resolution}
                        </span>
                      )}
                      {video.year && (
                        <span className="text-xs text-zinc-400">
                          {video.year}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => openVideoPlayer(video)}
                      className="text-base font-bold text-zinc-100 hover:text-emerald-400 transition-colors cursor-pointer truncate"
                    >
                      {video.title}
                    </h3>

                    {video.description && (
                      <p className="text-xs text-zinc-400 line-clamp-1">
                        {video.description}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-xs text-zinc-400 pt-1">
                      {video.modelName && (
                        <button
                          onClick={() => video.modelId && navigate('model-detail', video.modelId)}
                          className="font-semibold text-amber-400 hover:underline"
                        >
                          {video.modelName}
                        </button>
                      )}
                      {video.views ? <span>{video.views.toLocaleString()} views</span> : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => toggleVideoFavorite(video.id, video.modelId)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        video.isFavorite
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                          : 'bg-zinc-800 border-transparent text-zinc-400 hover:text-amber-400'
                      }`}
                      title={video.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                    >
                      <Star className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!vaultUnlocked) {
                          openVaultModal();
                        } else {
                          toggleVideoVault(video.id, video.modelId);
                        }
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        video.isVaulted
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                          : 'bg-zinc-800 border-transparent text-zinc-400 hover:text-emerald-400'
                      }`}
                      title={!vaultUnlocked ? 'Unlock Vault' : video.isVaulted ? 'Remove from Vault' : 'Add to Vault'}
                    >
                      <Shield className={`w-3.5 h-3.5 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : ''}`} />
                    </button>
                    <button
                      onClick={() => openEditVideoModal(video)}
                      className="p-2 rounded-xl bg-zinc-800 hover:bg-cyan-500 text-cyan-400 hover:text-zinc-950 font-bold text-xs transition-all cursor-pointer"
                      title="Edit Video Release"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        openConfirmDelete({
                          title: 'Delete Video?',
                          message: 'This will remove the video from the catalog and delete its uploaded file from the project folder.',
                          itemName: video.title,
                          fileUrl: video.url,
                          onConfirm: () => deleteVideo(video.id, video.modelId),
                        });
                      }}
                      className="p-2 rounded-xl bg-zinc-800 hover:bg-rose-600 text-zinc-400 hover:text-white font-bold text-xs transition-all cursor-pointer"
                      title="Delete Video"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openVideoPlayer(video)}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs shadow-md shadow-emerald-500/20 transition-all whitespace-nowrap cursor-pointer"
                    >
                      Play
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="py-20 text-center rounded-3xl bg-zinc-900/30 border border-zinc-800 space-y-4">
          <Film className="w-12 h-12 text-zinc-600 mx-auto" />
          <div>
            <h3 className="text-base font-bold text-zinc-200">No videos found</h3>
            <p className="text-xs text-zinc-400 mt-1">Try resetting your filters or search keywords.</p>
          </div>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedResolution('all');
              setSelectedModelId('all');
              setSelectedStudioId('all');
            }}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      )}

      <ProjectUploadsModal
        isOpen={Boolean(projectFolderTarget)}
        onClose={() => setProjectFolderTarget(null)}
        mediaFilter="video"
        multiSelect={false}
        preferredModelName={
          models.find(
            (m) =>
              m.id ===
              (projectFolderTarget === 'edit' ? editVideoModelId : newVideoTargetModelId)
          )?.name
        }
        onSelectFiles={(picked) => {
          const first = picked[0];
          if (!first) return;
          const cleanName = first.name.replace(/^\d+-/, '').replace(/\.[^/.]+$/, '');
          if (projectFolderTarget === 'edit') {
            setEditVideoUrl(first.url);
            setEditVideoType('Local PC');
            if (!editVideoTitle.trim()) setEditVideoTitle(cleanName);
          } else {
            setNewVideoUrl(first.url);
            setNewVideoType('Local PC');
            if (!newVideoTitle.trim()) setNewVideoTitle(cleanName);
          }
        }}
        title="Project Folder Videos (/uploads)"
      />
    </div>
  );
};
