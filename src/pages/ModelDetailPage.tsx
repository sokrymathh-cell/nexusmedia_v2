import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Home,
  Clock,
  Edit3,
  Trash2,
  Calendar,
  MapPin,
  Building2,
  Image as ImageIcon,
  Film,
  Plus,
  Heart,
  Sparkles,
  UserCheck,
  Play,
  Eye,
  Upload,
  Link as LinkIcon,
  Loader2,
  X,
  Save,
  Copy,
  Check,
  HardDrive,
  Maximize2,
  Database,
  Camera,
  FolderOpen,
  Shield,
  Star,
  MoreVertical
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getCountryFlag,
  calculateAge,
  resolveMediaUrl,
  isLocalPcPath,
  isDatabaseVideoUrl,
  cleanPathOrUrl,
  detectVideoEngine,
  uploadVideoFileToPostgresDb,
  uploadVideoFileToProjectFolder,
  uploadImageFileToProjectFolder,
  uploadImageFileToPostgresDb,
  copyLocalFileToProjectFolderIfNeeded,
  captureVideoCoverAndDuration,
  persistCoverForVideoSource,
  resolveVideoCoverUrl,
  pickLocalFileViaNativeDialog,
  checkNativeFilePickerAvailable,
  ProjectUploadFile
} from '../utils/helpers';
import { VideoCard } from '../components/VideoCard';
import { ModelSocialLinksBar } from '../components/ModelSocialLinksBar';
import { ProjectUploadsModal } from '../components/ProjectUploadsModal';
import { Photo, Video } from '../types';
import { CountryFlag } from '../components/CountryFlag';

interface QuickPhotoRow {
  id: string;
  url: string;
  description: string;
}

interface QuickVideoRow {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  videoType: string;
  code: string;
  duration: string;
  year: number | string;
  resolution: string;
  description: string;
}

export const ModelDetailPage: React.FC = () => {
  const {
    selectedModelId,
    models,
    getModelById,
    getStudioById,
    navigate,
    openEditModel,
    openDeleteModel,
    openLightbox,
    openVideoPlayer,
    updatePhoto,
    deletePhoto,
    deleteVideo,
    openConfirmDelete,
    blurMode,
    addPhotosToModel,
    addVideosToModel,
    updateVideo,
    toggleModelVault,
    toggleModelFavorite,
    togglePhotoVault,
    togglePhotoFavorite,
    toggleVideoVault,
    toggleVideoFavorite,
    vaultUnlocked,
    openVaultModal,
    modelDetailVaultOnly,
    setModelDetailVaultOnly,
    modelDetailFavoriteOnly,
    setModelDetailFavoriteOnly,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'home' | 'videos' | 'photos' | 'socials'>('home');
  const [homeFilter, setHomeFilter] = useState<'all' | 'videos' | 'photos'>('all');
  const [openMediaMenuKey, setOpenMediaMenuKey] = useState<string | null>(null);

  useEffect(() => {
    if (!openMediaMenuKey) return;
    const handleClose = () => setOpenMediaMenuKey(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMediaMenuKey(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMediaMenuKey]);

  // Quick Add Photo Multi-Row State
  const [photoRows, setPhotoRows] = useState<QuickPhotoRow[]>([
    { id: '1', url: '', description: '' }
  ]);
  const [showAddPhotoInput, setShowAddPhotoInput] = useState(false);
  const [isSubmittingPhoto, setIsSubmittingPhoto] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [isBatchUploadingDbPhotos, setIsBatchUploadingDbPhotos] = useState(false);
  const [uploadingPhotoRowId, setUploadingPhotoRowId] = useState<string | null>(null);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);
  const dbPhotoFileInputRef = useRef<HTMLInputElement>(null);
  const singleRowFileInputRef = useRef<HTMLInputElement>(null);
  const singleRowDbFileInputRef = useRef<HTMLInputElement>(null);
  const activeBrowseRowIdRef = useRef<string | null>(null);

  // Project Uploads Browser Modal State
  const [projectPickerModal, setProjectPickerModal] = useState<{
    target: 'photos-batch' | 'photo-row' | 'photo-edit' | 'videos-batch' | 'video-row';
    rowId?: string;
  } | null>(null);

  // Edit Photo Modal State
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPhotoDesc, setEditPhotoDesc] = useState('');
  const [editPhotoModelId, setEditPhotoModelId] = useState('');
  const [editPhotoAspectRatio, setEditPhotoAspectRatio] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [editPhotoLikes, setEditPhotoLikes] = useState<number>(0);
  const [isSavingEditPhoto, setIsSavingEditPhoto] = useState(false);
  const [isUploadingEditPhoto, setIsUploadingEditPhoto] = useState(false);
  const [copiedPhotoId, setCopiedPhotoId] = useState<string | null>(null);
  const editPhotoFileInputRef = useRef<HTMLInputElement>(null);

  // Quick Add Video Multi-Row State
  const [videoRows, setVideoRows] = useState<QuickVideoRow[]>([
    {
      id: '1',
      title: '',
      url: '',
      thumbnailUrl: '',
      videoType: 'Local PC',
      code: '',
      duration: '15:00',
      year: new Date().getFullYear(),
      resolution: '4K Ultra HD',
      description: '',
    }
  ]);
  const [showAddVideoInput, setShowAddVideoInput] = useState(false);
  const [isSubmittingVideo, setIsSubmittingVideo] = useState(false);
  const [uploadingDbRowId, setUploadingDbRowId] = useState<string | null>(null);
  const [uploadingLocalRowId, setUploadingLocalRowId] = useState<string | null>(null);
  const [isBatchUploadingDb, setIsBatchUploadingDb] = useState(false);
  const [capturingCoverRowId, setCapturingCoverRowId] = useState<string | null>(null);
  const [dbUploadError, setDbUploadError] = useState<string | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const dbVideoFileInputRef = useRef<HTMLInputElement>(null);
  const singleRowVideoFileInputRef = useRef<HTMLInputElement>(null);
  const singleRowDbVideoFileInputRef = useRef<HTMLInputElement>(null);
  const singleRowThumbnailInputRef = useRef<HTMLInputElement>(null);
  const activeBrowseVideoRowIdRef = useRef<string | null>(null);
  const activeBrowseThumbnailRowIdRef = useRef<string | null>(null);
  const canUseNativePickerRef = useRef<boolean>(false);

  useEffect(() => {
    if (!showAddVideoInput) return;
    let active = true;
    checkNativeFilePickerAvailable().then((supported) => {
      if (active) {
        canUseNativePickerRef.current = supported;
      }
    });
    return () => {
      active = false;
    };
  }, [showAddVideoInput]);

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
  const [copiedVideoId, setCopiedVideoId] = useState<string | null>(null);
  const editVideoFileInputRef = useRef<HTMLInputElement>(null);
  const editDbVideoFileInputRef = useRef<HTMLInputElement>(null);
  const editVideoThumbnailInputRef = useRef<HTMLInputElement>(null);

  const model = selectedModelId ? getModelById(selectedModelId) : null;

  if (!model) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-zinc-400">Model not found or may have been deleted.</p>
        <button
          onClick={() => navigate('models')}
          className="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs"
        >
          Back to Directory
        </button>
      </div>
    );
  }

  const studio = model.studioId ? getStudioById(model.studioId) : null;
  const flag = getCountryFlag(model.nationality);
  const age = calculateAge(model.birthYear);
  const visiblePhotos = (model.photos || []).filter((p) => {
    if (!vaultUnlocked && p.isVaulted) return false;
    if (modelDetailVaultOnly && !model.isVaulted) return Boolean(p.isVaulted);
    if (modelDetailFavoriteOnly && !model.isFavorite) return Boolean(p.isFavorite);
    return true;
  });
  const visibleVideos = (model.videos || []).filter((v) => {
    if (!vaultUnlocked && v.isVaulted) return false;
    if (modelDetailVaultOnly && !model.isVaulted) return Boolean(v.isVaulted);
    if (modelDetailFavoriteOnly && !model.isFavorite) return Boolean(v.isFavorite);
    return true;
  });

  const handleAddPhotoRow = () => {
    setPhotoRows(prev => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, url: '', description: '' }
    ]);
  };

  const handleRemovePhotoRow = (id: string) => {
    setPhotoRows(prev => {
      if (prev.length <= 1) {
        return [{ id: Date.now().toString(), url: '', description: '' }];
      }
      return prev.filter(r => r.id !== id);
    });
  };

  const handlePhotoRowChange = (id: string, field: 'url' | 'description', value: string) => {
    setPhotoRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const handleBrowseLocalPhotoForAdd = () => {
    setPhotoUploadError(null);
    photoFileInputRef.current?.click();
  };

  const handleBrowseSingleRowFile = (rowId: string) => {
    setPhotoUploadError(null);
    activeBrowseRowIdRef.current = rowId;
    singleRowFileInputRef.current?.click();
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploadingPhotos(true);
    setPhotoUploadError(null);
    try {
      const uploadedRows: QuickPhotoRow[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploadedUrl = await uploadImageFileToProjectFolder(file, model?.name);
        uploadedRows.push({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: uploadedUrl,
          description: file.name ? file.name.replace(/\.[^/.]+$/, '') : '',
        });
      }

      setPhotoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...uploadedRows] : uploadedRows;
      });
    } catch (err: any) {
      console.error('Failed uploading photo file(s):', err);
      setPhotoUploadError(err?.message || 'Failed uploading image(s) to project folder.');
    } finally {
      setIsUploadingPhotos(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleBrowseDbPhotoBatch = () => {
    setPhotoUploadError(null);
    dbPhotoFileInputRef.current?.click();
  };

  const handleDbPhotoBatchFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsBatchUploadingDbPhotos(true);
    setPhotoUploadError(null);
    try {
      const uploadedRows: QuickPhotoRow[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploaded = await uploadImageFileToPostgresDb(file);
        const cleanDesc = file.name ? file.name.replace(/\.[^/.]+$/, '') : '';
        uploadedRows.push({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: uploaded.url,
          description: cleanDesc,
        });
      }

      setPhotoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...uploadedRows] : uploadedRows;
      });
    } catch (err: any) {
      console.error('Failed uploading photo(s) to PostgreSQL:', err);
      setPhotoUploadError(err?.message || 'Failed to upload image file to PostgreSQL database.');
    } finally {
      setIsBatchUploadingDbPhotos(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSingleRowFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    const targetRowId = activeBrowseRowIdRef.current;
    if (files.length === 0 || !targetRowId) return;

    setUploadingPhotoRowId(targetRowId);
    setPhotoUploadError(null);
    try {
      const uploadedItems: { url: string; description: string }[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploadedUrl = await uploadImageFileToProjectFolder(file, model?.name);
        uploadedItems.push({
          url: uploadedUrl,
          description: file.name ? file.name.replace(/\.[^/.]+$/, '') : '',
        });
      }

      setPhotoRows(prev => {
        const first = uploadedItems[0];
        const rest = uploadedItems.slice(1).map((item, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: item.url,
          description: item.description,
        }));

        const updated = prev.map(r => {
          if (r.id !== targetRowId) return r;
          return {
            ...r,
            url: first.url,
            description: r.description.trim() ? r.description : first.description,
          };
        });

        return rest.length > 0 ? [...updated, ...rest] : updated;
      });
    } catch (err: any) {
      console.error('Failed uploading single row photo file:', err);
      setPhotoUploadError(err?.message || 'Failed uploading image to project folder.');
    } finally {
      setUploadingPhotoRowId(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleSingleRowDbFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    const targetRowId = activeBrowseRowIdRef.current;
    if (files.length === 0 || !targetRowId) return;

    setUploadingPhotoRowId(targetRowId);
    setPhotoUploadError(null);
    try {
      const uploadedItems: { url: string; description: string }[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploaded = await uploadImageFileToPostgresDb(file);
        uploadedItems.push({
          url: uploaded.url,
          description: file.name ? file.name.replace(/\.[^/.]+$/, '') : '',
        });
      }

      setPhotoRows(prev => {
        const first = uploadedItems[0];
        const rest = uploadedItems.slice(1).map((item, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: item.url,
          description: item.description,
        }));

        const updated = prev.map(r => {
          if (r.id !== targetRowId) return r;
          return {
            ...r,
            url: first.url,
            description: r.description.trim() ? r.description : first.description,
          };
        });

        return rest.length > 0 ? [...updated, ...rest] : updated;
      });
    } catch (err: any) {
      console.error('Failed uploading single row photo file to PostgreSQL:', err);
      setPhotoUploadError(err?.message || 'Failed uploading image to PostgreSQL database.');
    } finally {
      setUploadingPhotoRowId(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleBrowseLocalPhotoForEdit = () => {
    editPhotoFileInputRef.current?.click();
  };

  const handleEditPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingEditPhoto(true);
    try {
      const uploadedUrl = await uploadImageFileToProjectFolder(file, model?.name);
      setEditPhotoUrl(uploadedUrl);
    } catch (err) {
      console.error('Failed uploading edit photo file:', err);
    } finally {
      setIsUploadingEditPhoto(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleAddVideoRow = () => {
    setVideoRows(prev => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        title: '',
        url: '',
        thumbnailUrl: '',
        videoType: 'Local PC',
        code: `VID-${Math.floor(100 + Math.random() * 900)}`,
        duration: '15:00',
        year: new Date().getFullYear(),
        resolution: '4K Ultra HD',
        description: '',
      }
    ]);
  };

  const handleRemoveVideoRow = (id: string) => {
    setVideoRows(prev => {
      if (prev.length <= 1) {
        return [{
          id: Date.now().toString(),
          title: '',
          url: '',
          thumbnailUrl: '',
          videoType: 'Local PC',
          code: '',
          duration: '15:00',
          year: new Date().getFullYear(),
          resolution: '4K Ultra HD',
          description: '',
        }];
      }
      return prev.filter(r => r.id !== id);
    });
  };

  const handleVideoRowChange = (id: string, field: keyof QuickVideoRow, value: any) => {
    setVideoRows(prev => prev.map(r => {
      if (r.id !== id) return r;
      const updated = { ...r, [field]: value };
      if (field === 'url') {
        const clean = cleanPathOrUrl(String(value));
        if (isDatabaseVideoUrl(clean)) {
          updated.videoType = 'Database';
        } else if (isLocalPcPath(clean)) {
          updated.videoType = 'Local PC';
        } else if (clean.startsWith('http://') || clean.startsWith('https://')) {
          updated.videoType = detectVideoEngine(null, clean);
        }
      }
      return updated;
    }));
  };

  const handleBrowseDbVideoBatch = () => {
    setDbUploadError(null);
    dbVideoFileInputRef.current?.click();
  };

  const handleDbVideoBatchFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsBatchUploadingDb(true);
    setDbUploadError(null);
    try {
      const uploadedRows: QuickVideoRow[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploaded = await uploadVideoFileToPostgresDb(file);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        uploadedRows.push({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          title: cleanTitle,
          url: uploaded.url,
          thumbnailUrl: uploaded.coverUrl || uploaded.coverDataUrl || '',
          videoType: 'Database',
          code: `VID-${Math.floor(100 + Math.random() * 900)}`,
          duration: uploaded.duration || '15:00',
          year: new Date().getFullYear(),
          resolution: '4K Ultra HD',
          description: '',
        });
      }

      setVideoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '' || r.title.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...uploadedRows] : uploadedRows;
      });
    } catch (err: any) {
      console.error('Failed uploading video(s) to PostgreSQL:', err);
      setDbUploadError(err?.message || 'Failed to upload video file to PostgreSQL database.');
    } finally {
      setIsBatchUploadingDb(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleBrowseLocalVideoForAdd = () => {
    videoFileInputRef.current?.click();
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    try {
      const newEntries = await Promise.all(files.map(async (file, idx) => {
        const uploaded = await uploadVideoFileToProjectFolder(file, model?.name);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        return {
          id: `${Date.now()}-${idx}-${Math.random()}`,
          title: cleanTitle,
          url: uploaded.url,
          thumbnailUrl: uploaded.coverDataUrl || '',
          videoType: 'Local PC',
          code: `VID-${Math.floor(100 + Math.random() * 900)}`,
          duration: uploaded.duration || '15:00',
          year: new Date().getFullYear(),
          resolution: '4K Ultra HD',
          description: '',
        };
      }));

      setVideoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '' || r.title.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...newEntries] : newEntries;
      });
    } catch (err) {
      console.error('Failed uploading video file(s):', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleBrowseSingleRowVideo = async (rowId: string) => {
    activeBrowseVideoRowIdRef.current = rowId;
    setDbUploadError(null);
    const targetRow = videoRows.find(r => r.id === rowId);
    if (targetRow?.videoType === 'Database') {
      singleRowDbVideoFileInputRef.current?.click();
      return;
    }

    if (targetRow?.videoType === 'Local PC' && canUseNativePickerRef.current) {
      const nativePicked = await pickLocalFileViaNativeDialog({
        title: 'Select Local PC Video File',
        type: 'video',
      });
      if (nativePicked.success && nativePicked.filePath) {
        const cleanTitle = (nativePicked.fileName || nativePicked.filePath.split(/[\\/]/).pop() || '')
          .replace(/\.[^/.]+$/, '');
        setVideoRows(prev => prev.map(r => {
          if (r.id !== rowId) return r;
          return {
            ...r,
            url: nativePicked.filePath!,
            videoType: 'Local PC',
            title: r.title.trim() ? r.title : cleanTitle,
          };
        }));
        try {
          const { coverDataUrl, duration } = await captureVideoCoverAndDuration(nativePicked.filePath, 'Local PC');
          if (coverDataUrl || duration) {
            setVideoRows(prev => prev.map(r => {
              if (r.id !== rowId) return r;
              return {
                ...r,
                thumbnailUrl: r.thumbnailUrl.trim() ? r.thumbnailUrl : (coverDataUrl || r.thumbnailUrl),
                duration: duration || r.duration,
              };
            }));
          }
        } catch {
          // Non-fatal if preview extraction fails
        }
        return;
      }
      if (nativePicked.cancelled) {
        return;
      }
      if (nativePicked.unsupported || !nativePicked.success) {
        canUseNativePickerRef.current = false;
      }
    }

    singleRowVideoFileInputRef.current?.click();
  };

  const handleSingleRowDbVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const rowId = activeBrowseVideoRowIdRef.current;
    if (!file || !rowId) return;

    setUploadingDbRowId(rowId);
    setDbUploadError(null);
    try {
      const uploaded = await uploadVideoFileToPostgresDb(file);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      setVideoRows(prev => prev.map(r => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          url: uploaded.url,
          videoType: 'Database',
          thumbnailUrl: uploaded.coverUrl || uploaded.coverDataUrl || r.thumbnailUrl,
          duration: uploaded.duration || r.duration,
          title: r.title.trim() ? r.title : cleanTitle,
          code: r.code.trim() || `VID-${Math.floor(100 + Math.random() * 900)}`,
        };
      }));
    } catch (err: any) {
      console.error('Failed uploading row video to PostgreSQL:', err);
      setDbUploadError(err?.message || 'Failed uploading video to PostgreSQL database.');
    } finally {
      setUploadingDbRowId(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleCaptureCoverFromVideoRow = async (rowId: string) => {
    const row = videoRows.find(r => r.id === rowId);
    if (!row || !row.url.trim()) return;

    setCapturingCoverRowId(rowId);
    try {
      const { coverDataUrl, duration, title } = await captureVideoCoverAndDuration(row.url, row.videoType);
      const persistedCover = coverDataUrl
        ? await persistCoverForVideoSource(row.url, coverDataUrl, duration)
        : '';

      if (persistedCover || duration || title) {
        setVideoRows(prev => prev.map(r => {
          if (r.id !== rowId) return r;
          return {
            ...r,
            thumbnailUrl: persistedCover || r.thumbnailUrl,
            duration: duration || r.duration,
            title: (!r.title.trim() || r.title === 'Untitled Video') && title ? title : r.title,
          };
        }));
      }
    } catch (err) {
      console.error('Failed capturing cover frame and title from video:', err);
    } finally {
      setCapturingCoverRowId(null);
    }
  };

  const handleSingleRowVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeBrowseVideoRowIdRef.current) return;
    const rowId = activeBrowseVideoRowIdRef.current;
    setUploadingLocalRowId(rowId);
    setDbUploadError(null);
    try {
      const uploaded = await uploadVideoFileToProjectFolder(file, model?.name);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      setVideoRows(prev => prev.map(r => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          url: uploaded.url,
          title: r.title.trim() ? r.title : cleanTitle,
          thumbnailUrl: uploaded.coverDataUrl || r.thumbnailUrl,
          duration: uploaded.duration || r.duration,
          videoType: 'Local PC',
        };
      }));
    } catch (err: any) {
      console.error('Failed uploading single row video file:', err);
      setDbUploadError(err?.message || 'Failed uploading local video file.');
    } finally {
      setUploadingLocalRowId(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleBrowseSingleRowThumbnail = (rowId: string) => {
    activeBrowseThumbnailRowIdRef.current = rowId;
    singleRowThumbnailInputRef.current?.click();
  };

  const handleSingleRowThumbnailChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeBrowseThumbnailRowIdRef.current) return;
    const rowId = activeBrowseThumbnailRowIdRef.current;
    try {
      const uploadedUrl = await uploadImageFileToProjectFolder(file, model?.name);
      handleVideoRowChange(rowId, 'thumbnailUrl', uploadedUrl);
    } catch (err) {
      console.error('Failed uploading single row video thumbnail file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleQuickAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    const validRows = photoRows.filter(r => r.url.trim() !== '');
    if (validRows.length === 0) return;

    setIsSubmittingPhoto(true);
    try {
      const preparedPhotos = await Promise.all(
        validRows.map(async (r, idx) => ({
          url: await copyLocalFileToProjectFolderIfNeeded(r.url.trim(), 'image', model.name),
          description: r.description.trim() || (validRows.length > 1 ? `Photo ${idx + 1}` : 'New gallery photo'),
          aspectRatio: 'portrait' as const,
        }))
      );
      await addPhotosToModel(model.id, preparedPhotos);
      setPhotoRows([{ id: Date.now().toString(), url: '', description: '' }]);
      setShowAddPhotoInput(false);
    } catch (err) {
      console.error('Error adding photos:', err);
    } finally {
      setIsSubmittingPhoto(false);
    }
  };

  const openEditPhotoModal = (photo: Photo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingPhoto(photo);
    setEditPhotoUrl(photo.url || '');
    setEditPhotoDesc(photo.description || '');
    setEditPhotoModelId(photo.modelId || model.id);
    setEditPhotoAspectRatio(photo.aspectRatio || 'portrait');
    setEditPhotoLikes(photo.likes || 0);
  };

  const handleSavePhotoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhoto || !editPhotoUrl.trim()) return;

    setIsSavingEditPhoto(true);
    try {
      const targetModel = models.find((m) => m.id === editPhotoModelId) || model;
      const finalPhotoUrl = await copyLocalFileToProjectFolderIfNeeded(
        editPhotoUrl.trim(),
        'image',
        targetModel?.name
      );
      await updatePhoto(editingPhoto.id, editingPhoto.modelId, {
        url: finalPhotoUrl,
        description: editPhotoDesc.trim() || null,
        modelId: editPhotoModelId || model.id,
        aspectRatio: editPhotoAspectRatio,
        likes: Number(editPhotoLikes) || 0,
      });

      setEditingPhoto(null);
    } catch (err) {
      console.error('Error saving photo edit:', err);
    } finally {
      setIsSavingEditPhoto(false);
    }
  };

  const handleCopyPhotoPath = (e: React.MouseEvent, photo: Photo) => {
    e.stopPropagation();
    navigator.clipboard.writeText(photo.url);
    setCopiedPhotoId(photo.id);
    setTimeout(() => setCopiedPhotoId(null), 2000);
  };

  // Video Edit Handlers
  const openEditVideoModal = (video: Video, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const cleanUrl = cleanPathOrUrl(video.url || '');
    const initialType =
      isDatabaseVideoUrl(cleanUrl) || video.videoType === 'Database'
        ? 'Database'
        : isLocalPcPath(cleanUrl)
        ? 'Local PC'
        : video.videoType || 'IF';
    setEditingVideo(video);
    setEditVideoTitle(video.title || '');
    setEditVideoUrl(cleanUrl);
    setEditVideoThumbnail(video.thumbnailUrl || '');
    setEditVideoType(initialType);
    setEditVideoCode(video.code || '');
    setEditVideoDuration(video.duration || '15:00');
    setEditVideoYear(video.year || new Date().getFullYear());
    setEditVideoResolution(video.resolution || '4K Ultra HD');
    setEditVideoDescription(video.description || '');
    setEditVideoModelId(video.modelId || model.id);
    setEditVideoViews(video.views || 0);
  };

  const handleBrowseLocalVideoForEdit = () => {
    if (editVideoType === 'Database') {
      editDbVideoFileInputRef.current?.click();
      return;
    }
    editVideoFileInputRef.current?.click();
  };

  const handleEditDbVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingEditDbVideo(true);
    try {
      const uploaded = await uploadVideoFileToPostgresDb(file);
      setEditVideoUrl(uploaded.url);
      setEditVideoType('Database');
      if (uploaded.coverUrl || uploaded.coverDataUrl) {
        setEditVideoThumbnail(uploaded.coverUrl || uploaded.coverDataUrl);
      }
      if (uploaded.duration) {
        setEditVideoDuration(uploaded.duration);
      }
      if (!editVideoTitle.trim() || editVideoTitle === 'Untitled Video') {
        setEditVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      console.error('Failed uploading edit video to PostgreSQL:', err);
    } finally {
      setIsUploadingEditDbVideo(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleCaptureCoverForEdit = async () => {
    if (!editVideoUrl.trim()) return;
    setIsCapturingEditCover(true);
    try {
      const { coverDataUrl, duration, title } = await captureVideoCoverAndDuration(editVideoUrl, editVideoType);
      if (coverDataUrl) {
        const persisted = await persistCoverForVideoSource(editVideoUrl, coverDataUrl, duration);
        setEditVideoThumbnail(persisted);
      }
      if (duration) setEditVideoDuration(duration);
      if (title && (!editVideoTitle.trim() || editVideoTitle === 'Untitled Video')) {
        setEditVideoTitle(title);
      }
    } catch (err) {
      console.error('Failed capturing cover frame and title:', err);
    } finally {
      setIsCapturingEditCover(false);
    }
  };

  const handleBrowseLocalThumbnailForEdit = () => {
    editVideoThumbnailInputRef.current?.click();
  };

  const handleEditVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadVideoFileToProjectFolder(file, model?.name);
      setEditVideoUrl(uploaded.url);
      setEditVideoType('Local PC');
      if (uploaded.coverDataUrl) {
        setEditVideoThumbnail(uploaded.coverDataUrl);
      }
      if (uploaded.duration) {
        setEditVideoDuration(uploaded.duration);
      }
      if (!editVideoTitle.trim()) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        setEditVideoTitle(cleanName);
      }
    } catch (err) {
      console.error('Failed uploading edit video file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleEditVideoThumbnailChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploadedUrl = await uploadImageFileToProjectFolder(file, model?.name);
      setEditVideoThumbnail(uploadedUrl);
    } catch (err) {
      console.error('Failed uploading edit thumbnail file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleProjectFilesSelected = (picked: ProjectUploadFile[]) => {
    if (!projectPickerModal || picked.length === 0) return;
    const { target, rowId } = projectPickerModal;

    if (target === 'photos-batch') {
      const newRows: QuickPhotoRow[] = picked.map((f, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random()}`,
        url: f.url,
        description: f.name.replace(/^\d+-/, '').replace(/\.[^/.]+$/, ''),
      }));
      setPhotoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...newRows] : newRows;
      });
    } else if (target === 'photo-row' && rowId) {
      const first = picked[0];
      const rest = picked.slice(1).map((f, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random()}`,
        url: f.url,
        description: f.name.replace(/^\d+-/, '').replace(/\.[^/.]+$/, ''),
      }));
      setPhotoRows(prev => {
        const updated = prev.map(r =>
          r.id === rowId
            ? {
                ...r,
                url: first.url,
                description: r.description.trim()
                  ? r.description
                  : first.name.replace(/^\d+-/, '').replace(/\.[^/.]+$/, ''),
              }
            : r
        );
        return rest.length > 0 ? [...updated, ...rest] : updated;
      });
    } else if (target === 'photo-edit') {
      setEditPhotoUrl(picked[0].url);
    } else if (target === 'videos-batch') {
      const newRows: QuickVideoRow[] = picked.map((f, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random()}`,
        title: f.name.replace(/^\d+-/, '').replace(/\.[^/.]+$/, ''),
        url: f.url,
        thumbnailUrl: '',
        videoType: 'Local PC',
        code: `VID-${Math.floor(100 + Math.random() * 900)}`,
        duration: '15:00',
        year: new Date().getFullYear(),
        resolution: '4K Ultra HD',
        description: '',
      }));
      setVideoRows(prev => {
        const existingNonEmpty = prev.filter(r => r.url.trim() !== '' || r.title.trim() !== '');
        return existingNonEmpty.length > 0 ? [...existingNonEmpty, ...newRows] : newRows;
      });
    }
  };

  const handleSaveVideoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    setIsSavingEditVideo(true);
    try {
      const cleanUrl = cleanPathOrUrl(editVideoUrl);
      const cleanThumbnail = cleanPathOrUrl(editVideoThumbnail);
      const isDb = isDatabaseVideoUrl(cleanUrl) || editVideoType === 'Database';
      const isLocal = !isDb && (editVideoType === 'Local PC' || isLocalPcPath(cleanUrl));
      const resolvedEngine = isDb ? 'Database' : isLocal ? 'Local PC' : (editVideoType || detectVideoEngine(null, cleanUrl));
      const targetModel = models.find((m) => m.id === editVideoModelId) || model;

      const finalVideoUrl =
        resolvedEngine === 'Local PC'
          ? await copyLocalFileToProjectFolderIfNeeded(cleanUrl, 'video', targetModel?.name)
          : cleanUrl;
      const finalThumbUrl = cleanThumbnail
        ? await copyLocalFileToProjectFolderIfNeeded(cleanThumbnail, 'image', targetModel?.name)
        : '';

      await updateVideo(editingVideo.id, editingVideo.modelId || model.id, {
        title: editVideoTitle.trim() || 'Untitled Video',
        url: finalVideoUrl,
        thumbnailUrl: finalThumbUrl || (isDatabaseVideoUrl(finalVideoUrl) ? `${finalVideoUrl}/cover` : model.avatarUrl),
        videoType: resolvedEngine,
        code: editVideoCode.trim() || undefined,
        duration: editVideoDuration.trim() || '15:00',
        year: editVideoYear ? Number(editVideoYear) : new Date().getFullYear(),
        resolution: editVideoResolution || '4K Ultra HD',
        description: editVideoDescription.trim() || undefined,
        modelId: editVideoModelId || model.id,
        views: Number(editVideoViews) || 0,
      });
      setEditingVideo(null);
    } catch (err) {
      console.error('Error saving video edit:', err);
    } finally {
      setIsSavingEditVideo(false);
    }
  };

  const handleCopyVideoPath = (e: React.MouseEvent, video: Video) => {
    e.stopPropagation();
    navigator.clipboard.writeText(video.url);
    setCopiedVideoId(video.id);
    setTimeout(() => setCopiedVideoId(null), 2000);
  };

  const handleQuickAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const validRows = videoRows.filter(r => r.url.trim() !== '' || r.title.trim() !== '');
    if (validRows.length === 0) return;

    setIsSubmittingVideo(true);
    try {
      const preparedVideos = await Promise.all(
        validRows.map(async (r, idx) => {
          const cleanUrl = cleanPathOrUrl(r.url.trim());
          const cleanThumbnail = cleanPathOrUrl(r.thumbnailUrl.trim());
          const isDb = isDatabaseVideoUrl(cleanUrl) || r.videoType === 'Database';
          const isLocal = !isDb && (r.videoType === 'Local PC' || isLocalPcPath(cleanUrl));
          const resolvedEngine = isDb ? 'Database' : isLocal ? 'Local PC' : (r.videoType || detectVideoEngine(null, cleanUrl));

          const finalVideoUrl =
            resolvedEngine === 'Local PC'
              ? await copyLocalFileToProjectFolderIfNeeded(cleanUrl, 'video', model.name)
              : cleanUrl;
          const finalThumbUrl = cleanThumbnail
            ? await copyLocalFileToProjectFolderIfNeeded(cleanThumbnail, 'image', model.name)
            : '';

          return {
            title: r.title.trim() || `Video Release ${idx + 1}`,
            url: finalVideoUrl,
            thumbnailUrl: finalThumbUrl || (isDatabaseVideoUrl(finalVideoUrl) ? `${finalVideoUrl}/cover` : model.avatarUrl),
            videoType: resolvedEngine,
            code: r.code.trim() || `VID-${Math.floor(100 + Math.random() * 900)}`,
            duration: r.duration.trim() || '15:00',
            year: r.year ? Number(r.year) : new Date().getFullYear(),
            resolution: r.resolution || '4K Ultra HD',
            description: r.description.trim() || undefined,
          };
        })
      );
      await addVideosToModel(model.id, preparedVideos);

      setVideoRows([{
        id: Date.now().toString(),
        title: '',
        url: '',
        thumbnailUrl: '',
        videoType: 'Local PC',
        code: '',
        duration: '15:00',
        year: new Date().getFullYear(),
        resolution: '4K Ultra HD',
        description: '',
      }]);
      setShowAddVideoInput(false);
    } catch (err) {
      console.error('Error adding video:', err);
    } finally {
      setIsSubmittingVideo(false);
    }
  };

  const renderPhotosGrid = (photos: Photo[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
      {photos.map((photo) => {
        const isLocal = isLocalPcPath(photo.url);
        const menuKey = `photos-tab-${photo.id}`;
        const isMenuOpen = openMediaMenuKey === menuKey;
        return (
          <div
            key={photo.id}
            onClick={() => openLightbox(photo, model.id)}
            className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
              isMenuOpen ? 'z-30' : ''
            } ${
              photo.isVaulted
                ? 'border-emerald-500/60 hover:border-emerald-400'
                : 'border-zinc-800/80 hover:border-emerald-500/50'
            }`}
          >
            <img
              src={resolveMediaUrl(photo.url)}
              alt={photo.description || model.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''
                }`}
              loading="lazy"
            />

            {/* Top Action & Badge Bar */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
              <div className="flex items-center gap-1.5 flex-wrap">
                {isLocal && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Local PC</span>
                  </span>
                )}
                {photo.isVaulted && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center gap-1">
                    <Shield className="w-3 h-3 fill-emerald-400/20" />
                  </span>
                )}
              </div>

              {/* 3-Dot Action Menu */}
              <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMediaMenuKey((prev) => (prev === menuKey ? null : menuKey));
                  }}
                  className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                    isMenuOpen
                      ? 'bg-zinc-800 border-emerald-500/60 text-white'
                      : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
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
                        togglePhotoFavorite(photo.id, model.id);
                        setOpenMediaMenuKey(null);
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
                        setOpenMediaMenuKey(null);
                        if (!vaultUnlocked) {
                          openVaultModal();
                        } else {
                          togglePhotoVault(photo.id, model.id);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                    >
                      <Shield className={`w-3.5 h-3.5 ${photo.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
                      <span>
                        {!vaultUnlocked
                          ? 'Unlock Vault'
                          : photo.isVaulted
                          ? 'Remove from Vault'
                          : 'Add to Vault'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMediaMenuKey(null);
                        openLightbox(photo, model.id);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                      <span>View Fullscreen</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        setOpenMediaMenuKey(null);
                        openEditPhotoModal(photo, e);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Edit Photo</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        handleCopyPhotoPath(e, photo);
                        setOpenMediaMenuKey(null);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedPhotoId === photo.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                      <span>{copiedPhotoId === photo.id ? 'Copied!' : 'Copy Image Path'}</span>
                    </button>

                    <div className="my-1 border-t border-zinc-800" />

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMediaMenuKey(null);
                        openConfirmDelete({
                          title: 'Delete Photo?',
                          message: 'This will remove the photo from the gallery and delete its uploaded file from the project folder if stored locally.',
                          itemName: photo.description || `${model.name} Photo`,
                          fileUrl: photo.url,
                          onConfirm: () => deletePhoto(photo.id, model.id),
                        });
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Photo</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
              {photo.description && (
                <p className="text-xs text-zinc-200 font-medium line-clamp-2">
                  {photo.description}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                <span className="flex items-center gap-1 text-rose-400">
                  <Heart className="w-3.5 h-3.5 fill-rose-400" />
                  <span>{photo.likes || 120}</span>
                </span>

                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-500/40 font-semibold flex items-center gap-1">
                  <Maximize2 className="w-3 h-3 text-emerald-400" />
                  <span>View Full Photo</span>
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderVideosGrid = (videos: Video[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
      {videos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          onEdit={(v) => openEditVideoModal(v)}
          onDelete={(v) => deleteVideo(v.id, model.id)}
          showModelAvatar={false}
        />
      ))}
    </div>
  );

  const unifiedHomeMedia = useMemo(() => {
    if (!model) return [];
    const videos = visibleVideos;
    const photos = visiblePhotos;

    // Interleave videos and photos for balanced visual flow in one merged grid
    const list: Array<
      | { kind: 'video'; item: Video; id: string }
      | { kind: 'photo'; item: Photo; id: string }
    > = [];
    const max = Math.max(videos.length, photos.length);
    for (let i = 0; i < max; i++) {
      if (i < videos.length) {
        list.push({
          kind: 'video',
          item: videos[i],
          id: `v-${videos[i].id}`,
        });
      }
      if (i < photos.length) {
        list.push({
          kind: 'photo',
          item: photos[i],
          id: `p-${photos[i].id}`,
        });
      }
    }
    return list;
  }, [model, visibleVideos, visiblePhotos]);

  const displayedHomeMedia = useMemo(() => {
    if (homeFilter === 'videos') {
      return visibleVideos.map((v) => ({
        kind: 'video' as const,
        item: v,
        id: `v-${v.id}`,
      }));
    }
    if (homeFilter === 'photos') {
      return visiblePhotos.map((p) => ({
        kind: 'photo' as const,
        item: p,
        id: `p-${p.id}`,
      }));
    }
    return unifiedHomeMedia;
  }, [homeFilter, unifiedHomeMedia, visibleVideos, visiblePhotos]);

  const renderPhotoStyleVideoCard = (video: Video) => {
    const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
    const isLocal = !isDb && isLocalPcPath(video.url);
    const menuKey = `home-video-${video.id}`;
    const isMenuOpen = openMediaMenuKey === menuKey;
    return (
      <div
        key={`video-poster-${video.id}`}
        onClick={() => openVideoPlayer(video)}
        className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
          isMenuOpen ? 'z-30' : ''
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
          className={`w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
            blurMode ? 'blur-active-media' : ''
          }`}
          loading="lazy"
        />

        {/* Center Big Play Button (Hover glow effect) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-14 h-14 rounded-full bg-amber-500/90 text-zinc-950 flex items-center justify-center shadow-xl shadow-amber-500/40 backdrop-blur-sm transition-all duration-300 transform scale-90 group-hover:scale-110 group-hover:bg-amber-400">
            <Play className="w-6 h-6 fill-zinc-950 ml-0.5" />
          </div>
        </div>

        {/* Top Action & Badge Bar (matching photos tab style) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
          <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap">
            {/* Video Pill */}
            <span className="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
              <Film className="w-3 h-3" />
              <span>VIDEO</span>
            </span>

            {/* Video Code */}
            {video.code && (
              <span className="px-2 py-0.5 rounded bg-zinc-950/90 text-amber-400 border border-amber-500/40 font-mono text-[10px] font-bold shadow-md">
                {video.code}
              </span>
            )}

            {isDb && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/95 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                <Database className="w-3 h-3" />
                <span>DB</span>
              </span>
            )}

            {isLocal && (
              <span className="px-2 py-0.5 rounded bg-amber-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                <span>Local</span>
              </span>
            )}

            {video.isVaulted && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                <Shield className="w-3 h-3 fill-emerald-400/20" />
              </span>
            )}
          </div>

          {/* 3-Dot Action Menu */}
          <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMediaMenuKey((prev) => (prev === menuKey ? null : menuKey));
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
              <div className="absolute right-0 top-9 w-48 py-1.5 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-700/90 shadow-2xl z-40 flex flex-col text-left">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleVideoFavorite(video.id, model.id);
                    setOpenMediaMenuKey(null);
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
                    setOpenMediaMenuKey(null);
                    if (!vaultUnlocked) {
                      openVaultModal();
                    } else {
                      toggleVideoVault(video.id, model.id);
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
                    setOpenMediaMenuKey(null);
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
                    setOpenMediaMenuKey(null);
                    openEditVideoModal(video, e);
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
                    setOpenMediaMenuKey(null);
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
                    setOpenMediaMenuKey(null);
                    openConfirmDelete({
                      title: 'Delete Video?',
                      message: 'This will remove the video from the performer profile and delete its uploaded file from the project folder if stored locally.',
                      itemName: video.title,
                      fileUrl: video.url,
                      onConfirm: () => deleteVideo(video.id, model.id),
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

        {/* Dark Gradient Overlay Bottom (Exactly like Photos style, but with video metadata) */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/40 to-transparent opacity-90 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
          {/* Resolution & Duration pills */}
          <div className="flex items-center gap-1.5 mb-1.5">
            {video.resolution && (
              <span className="px-2 py-0.5 rounded bg-zinc-900/90 text-zinc-300 text-[10px] font-bold border border-zinc-700/70 uppercase">
                {video.resolution}
              </span>
            )}
            {video.duration && (
              <span className="px-2 py-0.5 rounded bg-zinc-900/90 text-zinc-300 text-[10px] font-semibold border border-zinc-700/70 flex items-center gap-1">
                <Clock className="w-3 h-3 text-zinc-400" />
                <span>{video.duration}</span>
              </span>
            )}
            {video.year && (
              <span className="text-[10px] text-zinc-400 font-semibold ml-auto">
                {video.year}
              </span>
            )}
          </div>

          {/* Video Title */}
          <h4 className="text-xs sm:text-sm text-zinc-100 font-bold line-clamp-2 drop-shadow-md">
            {video.title}
          </h4>

          {/* Bottom Bar: Views & Watch Action */}
          <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1 text-zinc-400 text-[11px]">
              <Eye className="w-3.5 h-3.5 text-zinc-500" />
              <span>{video.views ? video.views.toLocaleString() : '1.2K'}</span>
            </span>

            <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-full border border-amber-500/40 font-semibold flex items-center gap-1 group-hover:bg-amber-500 group-hover:text-zinc-950 transition-colors">
              <Play className="w-3 h-3 fill-current" />
              <span>Watch Video</span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderPhotoStylePhotoCard = (photo: Photo) => {
    const isLocal = isLocalPcPath(photo.url);
    const menuKey = `home-photo-${photo.id}`;
    const isMenuOpen = openMediaMenuKey === menuKey;
    return (
      <div
        key={`photo-poster-${photo.id}`}
        onClick={() => openLightbox(photo, model.id)}
        className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
          isMenuOpen ? 'z-30' : ''
        } ${
          photo.isVaulted
            ? 'border-emerald-500/60 hover:border-emerald-400'
            : 'border-zinc-800/80 hover:border-cyan-500/50'
        }`}
      >
        <img
          src={resolveMediaUrl(photo.url)}
          alt={photo.description || model.name}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
            blurMode ? 'blur-active-media' : ''
          }`}
          loading="lazy"
        />

        {/* Center Hover Action */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-14 h-14 rounded-full bg-cyan-500/90 text-zinc-950 flex items-center justify-center shadow-xl shadow-cyan-500/40 backdrop-blur-sm transition-all duration-300 transform scale-75 opacity-0 group-hover:scale-105 group-hover:opacity-100">
            <Maximize2 className="w-6 h-6 stroke-[2.5]" />
          </div>
        </div>

        {/* Top Action & Badge Bar (matching photos tab style) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
          <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap">
            <span className="px-2 py-0.5 rounded bg-cyan-500 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
              <ImageIcon className="w-3 h-3" />
              <span>PHOTO</span>
            </span>

            {isLocal && (
              <span className="px-2 py-0.5 rounded bg-amber-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                <span>Local</span>
              </span>
            )}

            {photo.isVaulted && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                <Shield className="w-3 h-3 fill-emerald-400/20" />
              </span>
            )}
          </div>

          {/* 3-Dot Action Menu */}
          <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMediaMenuKey((prev) => (prev === menuKey ? null : menuKey));
              }}
              className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                isMenuOpen
                  ? 'bg-zinc-800 border-cyan-500/60 text-white'
                  : 'bg-zinc-950/90 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:text-white'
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
                    togglePhotoFavorite(photo.id, model.id);
                    setOpenMediaMenuKey(null);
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
                    setOpenMediaMenuKey(null);
                    if (!vaultUnlocked) {
                      openVaultModal();
                    } else {
                      togglePhotoVault(photo.id, model.id);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Shield className={`w-3.5 h-3.5 ${photo.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : 'text-emerald-400'}`} />
                  <span>
                    {!vaultUnlocked
                      ? 'Unlock Vault'
                      : photo.isVaulted
                      ? 'Remove from Vault'
                      : 'Add to Vault'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMediaMenuKey(null);
                    openLightbox(photo, model.id);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                  <span>View Fullscreen</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    setOpenMediaMenuKey(null);
                    openEditPhotoModal(photo, e);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Edit Photo</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    handleCopyPhotoPath(e, photo);
                    setOpenMediaMenuKey(null);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedPhotoId === photo.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  )}
                  <span>{copiedPhotoId === photo.id ? 'Copied!' : 'Copy Image Path'}</span>
                </button>

                <div className="my-1 border-t border-zinc-800" />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMediaMenuKey(null);
                    openConfirmDelete({
                      title: 'Delete Photo?',
                      message: 'This will remove the photo from the gallery and delete its uploaded file from the project folder if stored locally.',
                      itemName: photo.description || `${model.name} Photo`,
                      fileUrl: photo.url,
                      onConfirm: () => deletePhoto(photo.id, model.id),
                    });
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Photo</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dark Gradient Overlay (matching photos tab style) */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/30 to-transparent opacity-90 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
          <p className="text-xs sm:text-sm text-zinc-100 font-semibold line-clamp-2 drop-shadow-md">
            {photo.description || `${model.name} Portfolio Photo`}
          </p>

          <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1 text-rose-400 text-[11px]">
              <Heart className="w-3.5 h-3.5 fill-rose-400" />
              <span>{photo.likes || 120}</span>
            </span>

            <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2.5 py-0.5 rounded-full border border-cyan-500/40 font-semibold flex items-center gap-1 group-hover:bg-cyan-500 group-hover:text-zinc-950 transition-colors">
              <Maximize2 className="w-3 h-3" />
              <span>View Full Photo</span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      {/* Top Breadcrumb Nav */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() =>
              navigate(modelDetailVaultOnly ? 'vault' : modelDetailFavoriteOnly ? 'favorites' : 'models')
            }
            className="flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors group cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span>
              {modelDetailVaultOnly
                ? 'Back to Vault'
                : modelDetailFavoriteOnly
                ? 'Back to Favorites'
                : 'Back to Models'}
            </span>
          </button>

          {vaultUnlocked && modelDetailVaultOnly && (
            <button
              type="button"
              onClick={() => setModelDetailVaultOnly(false)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer"
              title="Showing Vault media only. Click to show all media for this model."
            >
              <Shield className="w-3 h-3 text-emerald-400" />
              <span>Vault Media Only • Show All</span>
            </button>
          )}

          {modelDetailFavoriteOnly && (
            <button
              type="button"
              onClick={() => setModelDetailFavoriteOnly(false)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold transition-colors cursor-pointer"
              title="Showing Starred media only. Click to show all media for this model."
            >
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>Starred Media Only • Show All</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Favorite Toggle Button */}
          <button
            onClick={() => toggleModelFavorite(model.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-md transition-all hover:scale-[1.02] cursor-pointer ${
              model.isFavorite
                ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-amber-500/20'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
            }`}
            title={model.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
          >
            <Star className={`w-3.5 h-3.5 ${model.isFavorite ? 'fill-zinc-950' : 'text-amber-400'}`} />
            <span>{model.isFavorite ? 'FAVORITED' : 'FAVORITE'}</span>
          </button>

          {/* Add to Vault / In Vault Button */}
          <button
            onClick={() => {
              if (!vaultUnlocked) {
                openVaultModal();
              } else {
                toggleModelVault(model.id);
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-md transition-all hover:scale-[1.02] cursor-pointer ${
              model.isVaulted
                ? 'bg-emerald-600 hover:bg-emerald-500 text-zinc-950 shadow-emerald-600/20'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
            }`}
            title={
              !vaultUnlocked
                ? 'Vault is locked. Click to enter PIN and toggle Vault state.'
                : model.isVaulted
                ? 'In Vault: Click to remove model from Vault'
                : 'Click to add model to Vault'
            }
          >
            <Shield className={`w-3.5 h-3.5 ${model.isVaulted ? 'fill-zinc-950' : 'text-emerald-400'}`} />
            <span>{model.isVaulted ? 'IN VAULT' : 'ADD TO VAULT'}</span>
          </button>

          <button
            onClick={() => openEditModel(model)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>EDIT</span>
          </button>

          <button
            onClick={() => openDeleteModel(model)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>DELETE</span>
          </button>
        </div>
      </div>

      {/* Model Header Banner Section */}
      <div className="p-6 md:p-8 lg:p-10 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 shadow-2xl relative overflow-hidden">
        {/* Subtle Ambient Background Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="flex flex-col lg:flex-row items-start gap-8 relative z-10">
          {/* Large Avatar Picture with Click to Fullscreen View */}
          <div
            onClick={() => {
              if (model.photos && model.photos.length > 0) {
                const avatarMatch = model.photos.find(p => p.url === model.avatarUrl);
                if (avatarMatch) {
                  openLightbox(avatarMatch, model.id);
                } else {
                  openLightbox({
                    id: `avatar-${model.id}`,
                    url: model.avatarUrl,
                    description: `${model.name} Profile Picture`,
                    modelId: model.id,
                    modelName: model.name,
                    modelAvatar: model.avatarUrl,
                  }, model.id);
                }
              } else {
                openLightbox({
                  id: `avatar-${model.id}`,
                  url: model.avatarUrl,
                  description: `${model.name} Profile Picture`,
                  modelId: model.id,
                  modelName: model.name,
                  modelAvatar: model.avatarUrl,
                }, model.id);
              }
            }}
            className="relative group w-full sm:w-[266px] md:w-[298px] lg:w-[330px] h-[330px] sm:h-[394px] md:h-[430px] lg:h-[470px] rounded-3xl overflow-hidden bg-zinc-950 border-2 border-zinc-700/80 shadow-2xl flex-shrink-0 transition-all duration-300 hover:border-emerald-500/60 hover:shadow-emerald-500/20 cursor-pointer"
            title="Click to view full photo"
          >
            <img
              src={resolveMediaUrl(model.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'}
              alt={model.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''}`}
            />
            {/* Hover Expand Overlay */}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <span className="px-4 py-2 rounded-xl bg-zinc-950/90 text-white border border-zinc-700 shadow-xl flex items-center gap-2 text-xs font-bold backdrop-blur-md">
                <Maximize2 className="w-4 h-4 text-emerald-400" />
                <span>View Full Photo</span>
              </span>
            </div>
            {model.nationality && (
              <div
                className="absolute bottom-3 right-3 px-2.5 py-1 min-w-10 h-10 rounded-2xl bg-zinc-950/90 border-2 border-zinc-700/90 hover:border-emerald-500/80 flex items-center justify-center gap-1.5 shadow-2xl backdrop-blur-md z-10 transition-all hover:scale-105"
                title={`${model.nationality} Flag`}
              >
                <CountryFlag nationality={model.nationality} size="md" />
              </div>
            )}
          </div>

          {/* Model Info Metadata */}
          <div className="flex-1 min-w-0 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight flex items-center gap-3">
                  <span>{model.name}</span>
                </h1>
                {model.nationality && (
                  <span
                    className="px-3 py-1.5 rounded-full bg-zinc-800/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors cursor-default"
                    title={`Country: ${model.nationality}`}
                  >
                    <CountryFlag nationality={model.nationality} size="sm" />
                    <span>{model.nationality}</span>
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm">
                  <UserCheck className="w-3.5 h-3.5" />
                  Verified Performer
                </span>
                {model.isFavorite && (
                  <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    Favorite
                  </span>
                )}
                {model.isVaulted && (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm">
                    <Shield className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/20" />
                    Vault Protected
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-zinc-800/90 border border-zinc-700/80 text-zinc-300 text-xs sm:text-sm font-semibold">
                  {model.role || 'Actress'}
                </span>
              </div>
            </div>

            {/* Key-Value Metadata Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 text-sm">
              <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 backdrop-blur-sm flex items-center justify-between gap-3">
                <span className="text-zinc-400 font-medium">Studio</span>
                <span className="text-zinc-100 font-semibold truncate">
                  {studio ? studio.name : model.role || 'Independent'}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 backdrop-blur-sm flex items-center justify-between gap-3">
                <span className="text-zinc-400 font-medium">Birth Year / Age</span>
                <span className="text-zinc-100 font-semibold flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{model.birthYear || 'N/A'}</span>
                  {age && <span className="text-emerald-400 font-mono">({age}y)</span>}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 backdrop-blur-sm flex items-center justify-between gap-3 hover:border-zinc-700 transition-colors">
                <span className="text-zinc-400 font-medium">Nationality</span>
                <span className="text-zinc-100 font-semibold flex items-center gap-2">
                  <CountryFlag nationality={model.nationality} size="sm" />
                  <span>{model.nationality || 'International'}</span>
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 backdrop-blur-sm flex items-center justify-between gap-3">
                <span className="text-zinc-400 font-medium">Photos Gallery</span>
                <span className="text-cyan-400 font-bold font-mono text-base flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4" />
                  <span>{visiblePhotos.length} Captures</span>
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 backdrop-blur-sm flex items-center justify-between gap-3">
                <span className="text-zinc-400 font-medium">Videos & Releases</span>
                <span className="text-amber-400 font-bold font-mono text-base flex items-center gap-1.5">
                  <Film className="w-4 h-4" />
                  <span>{visibleVideos.length} Releases</span>
                </span>
              </div>
            </div>

            {/* Bio Snippet */}
            {model.bio && (
              <div className="p-4 rounded-2xl bg-zinc-950/40 border border-zinc-800/60 space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Biography</span>
                <p className="text-sm md:text-base text-zinc-300 leading-relaxed max-w-4xl">
                  {model.bio}
                </p>
              </div>
            )}

            {/* Tags */}
            {model.tags && model.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {model.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-xs font-medium transition-colors"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Social Media & Official Custom Logo Links */}
      <ModelSocialLinksBar model={model} />

      {/* Tabs Bar & Quick Actions */}
      <div className="border-b border-zinc-800/80 pb-0 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            onClick={() => setActiveTab('home')}
            className={`pb-3 font-bold text-sm md:text-base tracking-wider uppercase transition-all relative cursor-pointer ${activeTab === 'home'
              ? 'text-white border-b-2 border-emerald-400'
              : 'text-zinc-400 hover:text-zinc-200'
              }`}
          >
            <span className="flex items-center gap-2">
              <Home className="w-4 h-4 text-emerald-400" />
              <span>HOME ({visibleVideos.length + visiblePhotos.length})</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab('videos')}
            className={`pb-3 font-bold text-sm md:text-base tracking-wider uppercase transition-all relative cursor-pointer ${activeTab === 'videos'
              ? 'text-white border-b-2 border-amber-400'
              : 'text-zinc-400 hover:text-zinc-200'
              }`}
          >
            <span className="flex items-center gap-2">
              <Film className="w-4 h-4 text-amber-400" />
              <span>VIDEOS ({visibleVideos.length})</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab('photos')}
            className={`pb-3 font-bold text-sm md:text-base tracking-wider uppercase transition-all relative cursor-pointer ${activeTab === 'photos'
              ? 'text-white border-b-2 border-cyan-400'
              : 'text-zinc-400 hover:text-zinc-200'
              }`}
          >
            <span className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-cyan-400" />
              <span>PHOTOS ({visiblePhotos.length})</span>
            </span>
          </button>
        </div>

        {/* Quick Add photo / video toggle button */}
        <div className="pb-2 flex items-center gap-2">
          {activeTab === 'home' && (
            <>
              <button
                onClick={() => {
                  setShowAddPhotoInput(false);
                  setShowAddVideoInput(!showAddVideoInput);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Add Video</span>
              </button>
              <button
                onClick={() => {
                  setShowAddVideoInput(false);
                  setShowAddPhotoInput(!showAddPhotoInput);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                <span>Add Photo</span>
              </button>
            </>
          )}
          {activeTab === 'photos' && (
            <button
              onClick={() => {
                setShowAddVideoInput(false);
                setShowAddPhotoInput(!showAddPhotoInput);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add Photo</span>
            </button>
          )}
          {activeTab === 'videos' && (
            <button
              onClick={() => {
                setShowAddPhotoInput(false);
                setShowAddVideoInput(!showAddVideoInput);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Add Video</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Photo Form Popup Modal */}
      {showAddPhotoInput && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => setShowAddPhotoInput(false)} />
          <form
            onSubmit={handleQuickAddPhoto}
            className="relative z-10 w-full max-w-6xl max-h-[90vh] overflow-y-auto p-5 rounded-2xl bg-zinc-900 border border-emerald-500/30 flex flex-col gap-4 animate-in fade-in shadow-2xl custom-scrollbar"
          >
            {/* Hidden inputs for single & multi file pickers */}
            <input
              type="file"
              ref={singleRowFileInputRef}
              onChange={handleSingleRowFileChange}
              accept="image/*"
              multiple
              className="hidden"
            />
            <input
              type="file"
              ref={singleRowDbFileInputRef}
              onChange={handleSingleRowDbFileChange}
              accept="image/*"
              multiple
              className="hidden"
            />

            {/* Form Header & Quick Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                    <span>Batch Upload / Multi-Row Photos</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-semibold">
                      {photoRows.filter(r => r.url.trim()).length} photo(s) ready
                    </span>
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Use row-level <span className="text-emerald-400 font-semibold">Upload to DB</span> or <span className="text-amber-400 font-semibold">Browse Local</span> for multi-file upload per row.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProjectPickerModal({ target: 'photos-batch' })}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-cyan-300 hover:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 border border-zinc-700 transition-colors cursor-pointer"
                  title="Browse images and videos already stored in the project /uploads folder"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Project Folder...</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddPhotoRow}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-1.5 border border-emerald-500/30 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPhotoInput(false)}
                  className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                  title="Close Popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

          {photoUploadError && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-2">
              <span>{photoUploadError}</span>
              <button type="button" onClick={() => setPhotoUploadError(null)} className="text-rose-400 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Rows List */}
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
            {photoRows.map((row, index) => (
              <div
                key={row.id}
                className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700/80 transition-all flex flex-col md:flex-row items-start md:items-center gap-3"
              >
                <span className="text-xs font-mono font-bold text-zinc-500 min-w-[24px]">
                  #{index + 1}
                </span>

                {/* Mini Image Preview */}
                {row.url.trim() ? (
                  <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    <img
                      src={resolveMediaUrl(row.url)}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-zinc-900/50 border border-dashed border-zinc-800 flex-shrink-0 flex items-center justify-center text-zinc-600">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                )}

                {/* URL Input */}
                <div className="flex-1 w-full space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-zinc-300">Photo URL or File Upload</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={uploadingPhotoRowId === row.id}
                        onClick={() => {
                          activeBrowseRowIdRef.current = row.id;
                          singleRowDbFileInputRef.current?.click();
                        }}
                        className="text-[10px] text-emerald-300 hover:text-emerald-200 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 bg-emerald-500/15 px-2 py-0.5 rounded-lg border border-emerald-500/30 transition-colors"
                        title="Upload image file directly to PostgreSQL Database (supports multi upload)"
                      >
                        {uploadingPhotoRowId === row.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Database className="w-3 h-3 text-emerald-400" />
                        )}
                        <span>{uploadingPhotoRowId === row.id ? 'Uploading...' : 'Upload to DB'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={uploadingPhotoRowId === row.id}
                        onClick={() => handleBrowseSingleRowFile(row.id)}
                        className="text-[10px] text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 bg-amber-500/15 px-2 py-0.5 rounded-lg border border-amber-500/30 transition-colors"
                        title="Browse local photo file to project /uploads folder (supports multi upload)"
                      >
                        {uploadingPhotoRowId === row.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Upload className="w-3 h-3 text-amber-400" />
                        )}
                        <span>{uploadingPhotoRowId === row.id ? 'Uploading...' : 'Browse Local'}</span>
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={row.url}
                    onChange={(e) => handlePhotoRowChange(row.id, 'url', e.target.value)}
                    placeholder="e.g. /uploads/models/.../images/photo.jpg or https://..."
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs md:text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 outline-none font-mono"
                  />
                </div>

                {/* Description Input */}
                <div className="w-full md:w-64 space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-300">Caption / Description</label>
                  <input
                    type="text"
                    value={row.description}
                    onChange={(e) => handlePhotoRowChange(row.id, 'description', e.target.value)}
                    placeholder="e.g. Studio photoshoot"
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs md:text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 outline-none"
                  />
                </div>

                {/* Remove Row Button */}
                <div className="pt-2 md:pt-4 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleRemovePhotoRow(row.id)}
                    className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                    title="Remove Row"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3 mt-1">
            <button
              type="button"
              onClick={handleAddPhotoRow}
              className="text-xs text-zinc-400 hover:text-emerald-400 flex items-center gap-1.5 transition-colors cursor-pointer font-semibold"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Add Row</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddPhotoInput(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingPhoto || photoRows.every(r => !r.url.trim())}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingPhoto ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Push Photo to DB</span>
                  </>
                )}
              </button>
            </div>
          </div>
          </form>
        </div>
      )}

      {/* Edit Photo Modal for Model Photos */}
      {editingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <form
            onSubmit={handleSavePhotoEdit}
            className="w-full max-w-lg p-6 rounded-3xl bg-zinc-900 border border-cyan-500/40 shadow-2xl space-y-5 relative"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-zinc-100">Edit Photo Details</h3>
                  <p className="text-xs text-zinc-400 font-mono">Performer: {model.name}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingPhoto(null)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Photo Preview */}
            <div className="relative w-full h-48 rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
              <img
                src={resolveMediaUrl(editPhotoUrl)}
                alt="Edit Preview"
                className="max-h-full max-w-full object-contain"
              />
              <span className="absolute bottom-2 right-2 text-[10px] bg-zinc-900/90 text-cyan-400 px-2 py-0.5 rounded border border-zinc-700 font-mono">
                Live Preview
              </span>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              {/* Photo URL or Local PC File Path */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-300">
                    Photo URL or Local PC File Path <span className="text-cyan-400">*</span>
                  </label>

                  <input
                    type="file"
                    ref={editPhotoFileInputRef}
                    onChange={handleEditPhotoFileChange}
                    accept="image/*"
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={isUploadingEditPhoto}
                    onClick={handleBrowseLocalPhotoForEdit}
                    className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {isUploadingEditPhoto ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                    <span>{isUploadingEditPhoto ? 'Uploading...' : 'Browse Local Photo...'}</span>
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={editPhotoUrl}
                  onChange={(e) => setEditPhotoUrl(e.target.value)}
                  placeholder="e.g. C:\Users\TUF\OneDrive\Pictures\Screenshots\aura_bg.png"
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-cyan-400 outline-none"
                />
              </div>

              {/* Photo Caption / Description */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Caption / Description
                </label>
                <input
                  type="text"
                  value={editPhotoDesc}
                  onChange={(e) => setEditPhotoDesc(e.target.value)}
                  placeholder="Enter photo caption..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-cyan-400 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Reassign Model */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Target Talent / Model
                  </label>
                  <select
                    value={editPhotoModelId}
                    onChange={(e) => setEditPhotoModelId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-cyan-400 outline-none"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        👤 {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Aspect Ratio */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    value={editPhotoAspectRatio}
                    onChange={(e) => setEditPhotoAspectRatio(e.target.value as any)}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-cyan-400 outline-none"
                  >
                    <option value="portrait">Portrait (3:4)</option>
                    <option value="square">Square (1:1)</option>
                    <option value="landscape">Landscape (16:9)</option>
                  </select>
                </div>
              </div>

              {/* Likes */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Likes Count
                </label>
                <input
                  type="number"
                  value={editPhotoLikes}
                  onChange={(e) => setEditPhotoLikes(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-cyan-400 outline-none"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  const targetPhoto = editingPhoto;
                  openConfirmDelete({
                    title: 'Delete Photo?',
                    message: 'This will remove the photo from the performer profile and delete its uploaded file from the project folder.',
                    itemName: targetPhoto.description || `${model.name} Photo`,
                    fileUrl: targetPhoto.url,
                    onConfirm: async () => {
                      await deletePhoto(targetPhoto.id, model.id);
                      setEditingPhoto(null);
                    },
                  });
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-400 hover:text-white text-xs font-bold transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Photo</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPhoto(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditPhoto || !editPhotoUrl.trim()}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 text-xs font-bold shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSavingEditPhoto ? (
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

      {/* Edit Video Modal for Model Videos */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <form
            onSubmit={handleSaveVideoEdit}
            className="w-full max-w-xl p-6 rounded-3xl bg-zinc-900 border border-amber-500/40 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Film className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-zinc-100">Edit Video Release Details</h3>
                  <p className="text-xs text-zinc-400 font-mono">Performer: {model.name} • Direct PostgreSQL Sync</p>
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
                {(editVideoType === 'Database' || isDatabaseVideoUrl(editVideoUrl)) && (
                  <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40 font-mono font-bold flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    <span>PostgreSQL DB</span>
                  </span>
                )}
                {isLocalPcPath(editVideoUrl) && (
                  <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40 font-mono font-bold flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Local File</span>
                  </span>
                )}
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
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-300">
                    {editVideoType === 'Database' ? 'PostgreSQL Video Stream Path' : 'Video Stream URL or Local PC File Path'}{' '}
                    <span className="text-amber-400">*</span>
                  </label>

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
                    onChange={handleEditDbVideoFileChange}
                    accept="video/*"
                    className="hidden"
                  />

                  {(editVideoType === 'Local PC' || editVideoType === 'Database') && (
                    <button
                      type="button"
                      disabled={isUploadingEditDbVideo}
                      onClick={handleBrowseLocalVideoForEdit}
                      className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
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
                          ? 'Uploading to PostgreSQL...'
                          : editVideoType === 'Database'
                          ? 'Upload Video to DB...'
                          : 'Browse Local PC Video...'}
                      </span>
                    </button>
                  )}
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
                  placeholder="e.g. /api/db-videos/... or E:\Movies\clip.mp4 or https://..."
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

                  <input
                    type="file"
                    ref={editVideoThumbnailInputRef}
                    onChange={handleEditVideoThumbnailChange}
                    accept="image/*"
                    className="hidden"
                  />

                  <div className="flex items-center gap-3">
                    {editVideoUrl.trim() && (
                      <button
                        type="button"
                        disabled={isCapturingEditCover}
                        onClick={handleCaptureCoverForEdit}
                        className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Get cover, title & duration from this video type"
                      >
                        {isCapturingEditCover ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Camera className="w-3 h-3" />
                        )}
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
                  placeholder="https://... cover image URL, /api/db-videos/.../cover, or local photo path"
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
                    message: 'This will remove the video release from the performer catalog and delete its uploaded file from the project folder.',
                    itemName: targetVideo.title,
                    fileUrl: targetVideo.url,
                    onConfirm: async () => {
                      await deleteVideo(targetVideo.id, model.id);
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

      {/* Quick Add Video Form Popup Modal */}
      {showAddVideoInput && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => setShowAddVideoInput(false)} />
          <form
            onSubmit={handleQuickAddVideo}
            className="relative z-10 w-full max-w-6xl max-h-[90vh] overflow-y-auto p-5 rounded-2xl bg-zinc-900 border border-amber-500/30 flex flex-col gap-4 animate-in fade-in shadow-2xl custom-scrollbar"
          >
            {/* Hidden File Inputs */}
            <input
              type="file"
              ref={videoFileInputRef}
              onChange={handleVideoFileChange}
              accept="video/*"
              multiple
              className="hidden"
            />
            <input
              type="file"
              ref={dbVideoFileInputRef}
              onChange={handleDbVideoBatchFileChange}
              accept="video/*"
              multiple
              className="hidden"
            />
            <input
              type="file"
              ref={singleRowVideoFileInputRef}
              onChange={handleSingleRowVideoFileChange}
              accept="video/*"
              className="hidden"
            />
            <input
              type="file"
              ref={singleRowDbVideoFileInputRef}
              onChange={handleSingleRowDbVideoFileChange}
              accept="video/*"
              className="hidden"
            />
            <input
              type="file"
              ref={singleRowThumbnailInputRef}
              onChange={handleSingleRowThumbnailChange}
              accept="image/*"
              className="hidden"
            />

            {/* Form Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Film className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                    <span>Batch Upload / Multi-Row Videos</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono font-semibold">
                      {videoRows.filter(r => r.url.trim() || r.title.trim()).length} video(s) ready
                    </span>
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Project root folder: <code className="text-amber-300/80">/uploads/models/{model.name.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()}/videos/</code> • Upload to DB, pick local files, or paste URLs.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProjectPickerModal({ target: 'videos-batch' })}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-cyan-300 hover:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 border border-zinc-700 transition-colors cursor-pointer"
                  title="Browse videos stored in project /uploads folder"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Project Folder...</span>
                </button>
                <button
                  type="button"
                  disabled={isBatchUploadingDb}
                  onClick={handleBrowseDbVideoBatch}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 border border-emerald-500/40 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isBatchUploadingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                  <span>{isBatchUploadingDb ? 'Uploading to DB...' : 'Upload Video(s) to DB...'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleBrowseLocalVideoForAdd}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-amber-400 hover:text-amber-300 text-xs font-semibold flex items-center gap-1.5 border border-zinc-700 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Browse Local Video(s)...</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddVideoRow}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold flex items-center gap-1.5 border border-amber-500/30 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddVideoInput(false)}
                  className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                  title="Close Popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

          {dbUploadError && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-2">
              <span>{dbUploadError}</span>
              <button type="button" onClick={() => setDbUploadError(null)} className="text-rose-400 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Rows List */}
          <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
            {videoRows.map((row, index) => (
              <div
                key={row.id}
                className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700/80 transition-all space-y-3"
              >
                {/* Row Header */}
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-semibold text-zinc-200">
                      {row.title || `Video Release ${index + 1}`}
                    </span>
                    {row.videoType === 'Database' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                        <Database className="w-3 h-3" />
                        <span>PostgreSQL DB</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveVideoRow(row.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                    title="Remove Video Row"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Title */}
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-[11px] font-semibold text-zinc-300">Video Title *</label>
                    <input
                      type="text"
                      required
                      value={row.title}
                      onChange={(e) => handleVideoRowChange(row.id, 'title', e.target.value)}
                      placeholder="e.g. Exclusive Behind The Scenes / Production Release"
                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none"
                    />
                  </div>

                  {/* Video URL, Database Upload, or Local PC File Path */}
                  <div className="space-y-1 md:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-zinc-300">
                        {row.videoType === 'Database' ? 'PostgreSQL Video Upload / Stream URL *' : 'Stream URL or Local File Path *'}
                      </label>
                      {(row.videoType === 'Local PC' || row.videoType === 'Database') && (
                        <button
                          type="button"
                          disabled={uploadingDbRowId === row.id || uploadingLocalRowId === row.id}
                          onClick={() => handleBrowseSingleRowVideo(row.id)}
                          className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                            row.videoType === 'Database'
                              ? 'text-emerald-400 hover:text-emerald-300'
                              : 'text-amber-400 hover:text-amber-300'
                          }`}
                        >
                          {uploadingDbRowId === row.id || uploadingLocalRowId === row.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : row.videoType === 'Database' ? (
                            <Database className="w-3 h-3" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>
                            {uploadingDbRowId === row.id
                              ? 'Uploading to PostgreSQL...'
                              : uploadingLocalRowId === row.id
                              ? 'Uploading PC Video...'
                              : row.videoType === 'Database'
                              ? 'Upload Video to DB...'
                              : 'Browse PC Video...'}
                          </span>
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      value={row.url}
                      onChange={(e) => handleVideoRowChange(row.id, 'url', e.target.value)}
                      placeholder={
                        row.videoType === 'Database'
                          ? 'Click "Upload Video to DB..." to store video in PostgreSQL (/api/db-videos/...)'
                          : 'e.g. E:\\Movies\\clip.mp4 or https://...'
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none font-mono"
                    />
                  </div>

                  {/* Thumbnail URL / Auto-Captured Video Cover */}
                  <div className="space-y-1.5 md:col-span-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-[11px] font-semibold text-zinc-300">Thumbnail Image URL / Video Cover</label>
                      <div className="flex items-center gap-3">
                        {row.url.trim() && (
                          <button
                            type="button"
                            disabled={capturingCoverRowId === row.id}
                            onClick={() => handleCaptureCoverFromVideoRow(row.id)}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            title="Get cover, title & duration from this video type"
                          >
                            {capturingCoverRowId === row.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Camera className="w-3 h-3" />
                            )}
                            <span>{capturingCoverRowId === row.id ? 'Extracting...' : 'Get Cover & Title'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleBrowseSingleRowThumbnail(row.id)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Browse Cover Photo...</span>
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {(row.thumbnailUrl.trim() || (row.videoType === 'Database' && isDatabaseVideoUrl(row.url))) && (
                        <img
                          src={resolveVideoCoverUrl({ thumbnailUrl: row.thumbnailUrl, url: row.url, videoType: row.videoType })}
                          alt="Cover preview"
                          className="w-12 h-8 rounded-lg object-cover border border-zinc-700 flex-shrink-0 bg-zinc-900"
                        />
                      )}
                      <input
                        type="text"
                        value={row.thumbnailUrl}
                        onChange={(e) => handleVideoRowChange(row.id, 'thumbnailUrl', e.target.value)}
                        placeholder={
                          row.videoType === 'Database'
                            ? 'Auto-captured from uploaded video (/api/db-videos/.../cover)'
                            : 'https://... cover image URL or local photo path'
                        }
                        className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none"
                      />
                    </div>
                  </div>

                  {/* Code */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-300">Video Code</label>
                    <input
                      type="text"
                      value={row.code}
                      onChange={(e) => handleVideoRowChange(row.id, 'code', e.target.value)}
                      placeholder="e.g. VID-901"
                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 outline-none font-mono"
                    />
                  </div>

                  {/* Type */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-300">Video Type</label>
                    <select
                      value={row.videoType}
                      onChange={(e) => handleVideoRowChange(row.id, 'videoType', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                    >
                      <option value="Database">PostgreSQL DB (Upload Video)</option>
                      <option value="Local PC">Local PC File</option>
                      <option value="MP4">MP4 Direct Link</option>
                      <option value="IF">IF (Iframe Embed)</option>
                      <option value="M3U8">M3U8 (HLS Stream)</option>
                    </select>
                    {row.videoType === 'Local PC' && (
                      <p className="text-[10px] text-amber-400/90 leading-snug">
                        Local PC file will be copied to project folder and original file removed on save.
                      </p>
                    )}
                  </div>

                  {/* Duration */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-300">Duration</label>
                    <input
                      type="text"
                      value={row.duration}
                      onChange={(e) => handleVideoRowChange(row.id, 'duration', e.target.value)}
                      placeholder="e.g. 18:45"
                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                    />
                  </div>

                  {/* Resolution & Year */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-300">Year</label>
                      <input
                        type="number"
                        value={row.year}
                        onChange={(e) => handleVideoRowChange(row.id, 'year', e.target.value)}
                        placeholder="2026"
                        className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-300">Resolution</label>
                      <select
                        value={row.resolution}
                        onChange={(e) => handleVideoRowChange(row.id, 'resolution', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:border-amber-500 outline-none"
                      >
                        <option value="4K Ultra HD">4K Ultra HD</option>
                        <option value="1080p Full HD">1080p Full HD</option>
                        <option value="720p HD">720p HD</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3 mt-1">
            <button
              type="button"
              onClick={handleAddVideoRow}
              className="text-xs text-zinc-400 hover:text-amber-400 flex items-center gap-1.5 transition-colors cursor-pointer font-semibold"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Add Row</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddVideoInput(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingVideo || videoRows.every(r => !r.url.trim() && !r.title.trim())}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingVideo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Pushing to Database...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Push Videos to Database</span>
                  </>
                )}
              </button>
            </div>
          </div>
          </form>
        </div>
      )}

      {/* Dynamic Tab Content */}
      {activeTab === 'home' && (
        <div className="space-y-6">
          {/* Header Bar for Merged Feed */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/60 pb-4">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                  <span>Merged Media Feed</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                    {displayedHomeMedia.length} Media
                  </span>
                </h2>
                <p className="text-xs text-zinc-400">
                  Showing all videos and photos merged together in one unified grid
                </p>
              </div>
            </div>

            {/* Quick Filter Pills */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <div className="flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setHomeFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    homeFilter === 'all'
                      ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All ({visibleVideos.length + visiblePhotos.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHomeFilter('videos')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    homeFilter === 'videos'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Videos ({visibleVideos.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHomeFilter('photos')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    homeFilter === 'photos'
                      ? 'bg-cyan-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photos ({visiblePhotos.length})</span>
                </button>
              </div>
            </div>
          </div>

          {/* ONE SINGLE DIV FOR ALL MEDIA (VIDEOS & PHOTOS MERGED) */}
          {displayedHomeMedia.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
              {displayedHomeMedia.map((media) => {
                if (media.kind === 'video') {
                  return renderPhotoStyleVideoCard(media.item);
                }
                return renderPhotoStylePhotoCard(media.item);
              })}
            </div>
          ) : (
            <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
              <Sparkles className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-300">No media uploaded yet</p>
              <p className="text-xs text-zinc-500">Add videos or upload photos to this performer's catalog.</p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddVideoInput(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Add Video
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPhotoInput(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Upload Photo
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'photos' && (
        <div>
          {visiblePhotos.length > 0 ? (
            renderPhotosGrid(visiblePhotos)
          ) : (
            <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
              <ImageIcon className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-300">No photos in gallery yet</p>
              <p className="text-xs text-zinc-500">Upload photos to showcase this performer's portfolio.</p>
              <button
                onClick={() => setShowAddPhotoInput(true)}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Upload First Photo
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'videos' && (
        <div>
          {visibleVideos.length > 0 ? (
            renderVideosGrid(visibleVideos)
          ) : (
            <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
              <Film className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-300">No video releases found</p>
              <p className="text-xs text-zinc-500">Add videos directly to this performer's catalog.</p>
              <button
                onClick={() => setShowAddVideoInput(true)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Add Video Release
              </button>
            </div>
          )}
        </div>
      )}

      {/* Project Folder (/uploads) Browser Modal */}
      <ProjectUploadsModal
        isOpen={Boolean(projectPickerModal)}
        onClose={() => setProjectPickerModal(null)}
        mediaFilter={
          projectPickerModal?.target.startsWith('video')
            ? 'video'
            : projectPickerModal?.target.startsWith('photo')
            ? 'image'
            : 'all'
        }
        multiSelect={
          projectPickerModal?.target === 'photos-batch' ||
          projectPickerModal?.target === 'photo-row' ||
          projectPickerModal?.target === 'videos-batch'
        }
        preferredModelName={model.name}
        onSelectFiles={handleProjectFilesSelected}
      />
    </div>
  );
};
