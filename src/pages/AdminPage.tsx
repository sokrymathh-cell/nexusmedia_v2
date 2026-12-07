import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  PlusCircle, 
  Trash2, 
  Plus, 
  Image as ImageIcon, 
  Film, 
  CheckCircle, 
  ArrowLeft,
  Upload,
  Save,
  UserCheck,
  Database,
  RefreshCw,
  Layers,
  Server,
  HardDrive,
  FolderOpen,
  Camera,
  Loader2,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Edit3
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Photo, Video } from '../types';
import { CountrySelect } from '../components/CountrySelect';
import { findModelNameMatches } from '../utils/modelSimilarity';
import { 
  resolveMediaUrl, 
  cleanPathOrUrl, 
  isLocalPcPath, 
  isDatabaseVideoUrl,
  detectVideoEngine,
  uploadVideoFileToPostgresDb,
  uploadVideoFileToProjectFolder,
  uploadImageFileToProjectFolder,
  copyLocalFileToProjectFolderIfNeeded,
  captureVideoCoverAndDuration,
  persistCoverForVideoSource
} from '../utils/helpers';

interface DynamicPhotoRow {
  id: string;
  url: string;
  description: string;
  aspectRatio?: 'portrait' | 'square' | 'landscape';
}

interface DynamicVideoRow {
  id: string;
  code: string;
  title: string;
  type: 'IF' | 'M3U8' | 'Local PC' | 'MP4' | 'Database';
  year: number | string;
  duration: string;
  resolution?: string;
  profileUrl: string;
  url: string;
  localFileName?: string;
  uploadingDb?: boolean;
  capturingCover?: boolean;
}

export const AdminPage: React.FC = () => {
  const { 
    createModel, 
    updateModel, 
    models, 
    getModelById, 
    editingModelId, 
    setEditingModelId, 
    studios, 
    navigate,
    isDbSaving,
    dbSyncStatus,
    syncAllToDatabase,
    allPhotos,
    allVideos,
    vaultUnlocked
  } = useApp();

  const isEditMode = Boolean(editingModelId);
  const editingModel = editingModelId ? getModelById(editingModelId) : null;

  // Model Main Attributes
  const [name, setName] = useState('');
  const [role, setRole] = useState('Actress');
  const [birthYear, setBirthYear] = useState<number | ''>(2000);
  const [nationality, setNationality] = useState('Thailand');
  const [studioId, setStudioId] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Media Tab state (Photos vs Videos)
  const [activeMediaTab, setActiveMediaTab] = useState<'photos' | 'videos'>('videos');

  // Dynamic Multi-row table state
  const [photoRows, setPhotoRows] = useState<DynamicPhotoRow[]>([
    { id: '1', url: '', description: '', aspectRatio: 'portrait' },
  ]);

  const [videoRows, setVideoRows] = useState<DynamicVideoRow[]>([
    { 
      id: '1', 
      code: '', 
      title: '', 
      type: 'IF', 
      year: new Date().getFullYear(), 
      duration: '15:00', 
      resolution: '4K Ultra HD',
      profileUrl: '', 
      url: '' 
    },
  ]);

  const [notification, setNotification] = useState<string | null>(null);
  const [duplicateWarningError, setDuplicateWarningError] = useState<string | null>(null);
  const [confirmDuplicateSave, setConfirmDuplicateSave] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showDbExplorer, setShowDbExplorer] = useState<boolean>(false);
  const [isBatchUploadingDb, setIsBatchUploadingDb] = useState<boolean>(false);

  const nameMatches = useMemo(
    () =>
      findModelNameMatches(name, models, {
        excludeId: editingModelId,
        includeVaulted: vaultUnlocked,
      }),
    [name, models, editingModelId, vaultUnlocked]
  );

  const lockedVaultExactCount = useMemo(() => {
    if (vaultUnlocked || name.trim().length < 2) return 0;
    const vaultedOnly = models.filter((m) => Boolean(m.isVaulted) && m.id !== editingModelId);
    return findModelNameMatches(name, vaultedOnly, { includeVaulted: true }).duplicates.length;
  }, [name, models, editingModelId, vaultUnlocked]);

  useEffect(() => {
    setConfirmDuplicateSave(false);
    setDuplicateWarningError(null);
  }, [name, editingModelId]);

  // Hidden file input refs for Local PC & PostgreSQL DB uploads
  const batchVideoUploadRef = useRef<HTMLInputElement | null>(null);
  const batchDbVideoUploadRef = useRef<HTMLInputElement | null>(null);
  const batchPhotoUploadRef = useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const rowVideoFileRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const rowProfileFileRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const rowPhotoFileRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  // Sync state when entering Edit Mode or switching edited model
  useEffect(() => {
    if (editingModel) {
      setName(editingModel.name || '');
      setRole(editingModel.role || 'Actress');
      setBirthYear(editingModel.birthYear || 2000);
      setNationality(editingModel.nationality || 'Thailand');
      setStudioId(editingModel.studioId || '');
      setDescription(editingModel.bio || '');
      setAvatarUrl(editingModel.avatarUrl || '');

      if (editingModel.photos && editingModel.photos.length > 0) {
        setPhotoRows(
          editingModel.photos.map((p, idx) => ({
            id: p.id || `photo-${idx}`,
            url: p.url,
            description: p.description || '',
            aspectRatio: (p.aspectRatio as any) || 'portrait',
          }))
        );
      } else {
        setPhotoRows([{ id: '1', url: '', description: '', aspectRatio: 'portrait' }]);
      }

      if (editingModel.videos && editingModel.videos.length > 0) {
        setVideoRows(
          editingModel.videos.map((v, idx) => ({
            id: v.id || `video-${idx}`,
            code: v.code || '',
            title: v.title || '',
            type: isDatabaseVideoUrl(v.url) || v.videoType === 'Database'
              ? 'Database'
              : ((v.videoType as any) || (isLocalPcPath(v.url) ? 'Local PC' : 'IF')),
            year: v.year || new Date().getFullYear(),
            duration: v.duration || '15:00',
            resolution: v.resolution || '4K Ultra HD',
            profileUrl: v.thumbnailUrl || '',
            url: v.url || '',
          }))
        );
      } else {
        setVideoRows([
          { 
            id: '1', 
            code: '', 
            title: '', 
            type: 'IF', 
            year: new Date().getFullYear(), 
            duration: '15:00', 
            resolution: '4K Ultra HD',
            profileUrl: '', 
            url: '' 
          },
        ]);
      }
    } else {
      // Reset to create mode defaults
      setName('');
      setRole('Actress');
      setBirthYear(2000);
      setNationality('Thailand');
      setStudioId('');
      setDescription('');
      setAvatarUrl('');
      setPhotoRows([{ id: '1', url: '', description: '', aspectRatio: 'portrait' }]);
      setVideoRows([
        { 
          id: '1', 
          code: '', 
          title: '', 
          type: 'IF', 
          year: new Date().getFullYear(), 
          duration: '15:00', 
          resolution: '4K Ultra HD',
          profileUrl: '', 
          url: '' 
        },
      ]);
    }
  }, [editingModelId]);

  // Photo Row Helpers
  const addPhotoRow = () => {
    setPhotoRows((prev) => [...prev, { id: `${Date.now()}`, url: '', description: '', aspectRatio: 'portrait' }]);
  };

  const removePhotoRow = (id: string) => {
    if (photoRows.length === 1) {
      setPhotoRows([{ id: `${Date.now()}`, url: '', description: '', aspectRatio: 'portrait' }]);
      return;
    }
    setPhotoRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updatePhotoRow = (id: string, field: keyof DynamicPhotoRow, value: any) => {
    setPhotoRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  // Video Row Helpers
  const addVideoRow = () => {
    setVideoRows((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        code: '',
        title: '',
        type: 'IF',
        year: new Date().getFullYear(),
        duration: '15:00',
        resolution: '4K Ultra HD',
        profileUrl: '',
        url: '',
      },
    ]);
  };

  const removeVideoRow = (id: string) => {
    if (videoRows.length === 1) {
      setVideoRows([
        {
          id: `${Date.now()}`,
          code: '',
          title: '',
          type: 'IF',
          year: new Date().getFullYear(),
          duration: '15:00',
          resolution: '4K Ultra HD',
          profileUrl: '',
          url: '',
        },
      ]);
      return;
    }
    setVideoRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updateVideoRow = (id: string, field: keyof DynamicVideoRow, value: any) => {
    setVideoRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  // Browse Avatar from Local PC
  const handleBrowseAvatar = () => {
    avatarFileInputRef.current?.click();
  };

  // Browse Photo Row from Local PC
  const handleBrowsePhotoRow = (id: string) => {
    rowPhotoFileRefs.current[id]?.click();
  };

  // Browse and Add multi photo rows from Local PC
  const handleBrowseAndAddPhoto = () => {
    batchPhotoUploadRef.current?.click();
  };

  // Browse Video Row from Local PC or Upload directly to PostgreSQL DB
  const handleBrowseVideoRow = (id: string) => {
    rowVideoFileRefs.current[id]?.click();
  };

  // Browse Video Profile / Poster Image from Local PC
  const handleBrowseVideoProfileRow = (id: string) => {
    rowProfileFileRefs.current[id]?.click();
  };

  // Browse and Add new video rows from Local PC
  const handleBrowseAndAddVideo = () => {
    batchVideoUploadRef.current?.click();
  };

  // Single Video Row File Handler (PostgreSQL DB if Database, or Project /uploads for Local PC)
  const handleRowVideoFile = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanFileName = file.name.replace(/\.[^/.]+$/, '');
    const currentRow = videoRows.find((r) => r.id === id);

    updateVideoRow(id, 'uploadingDb', true);
    try {
      if (currentRow?.type === 'Database') {
        const res = await uploadVideoFileToPostgresDb(file);
        setVideoRows((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  type: 'Database',
                  url: res.url,
                  profileUrl: res.coverUrl || res.coverDataUrl || row.profileUrl,
                  duration: res.duration || row.duration,
                  title: (!row.title.trim() || row.title === 'Episode or Title') ? cleanFileName : row.title,
                  localFileName: file.name,
                  uploadingDb: false,
                }
              : row
          )
        );
      } else {
        const uploaded = await uploadVideoFileToProjectFolder(file, name);
        setVideoRows((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  type: 'Local PC',
                  url: uploaded.url,
                  profileUrl: uploaded.coverDataUrl || row.profileUrl,
                  duration: uploaded.duration || row.duration,
                  title: (!row.title.trim() || row.title === 'Episode or Title') ? cleanFileName : row.title,
                  localFileName: file.name,
                  uploadingDb: false,
                }
              : row
          )
        );
      }
    } catch (err: any) {
      updateVideoRow(id, 'uploadingDb', false);
      alert(`Upload failed: ${err?.message || 'Unable to upload video'}`);
    } finally {
      e.target.value = '';
    }
  };

  // Capture cover frame & title directly from a video row URL
  const handleCaptureRowCover = async (id: string) => {
    const row = videoRows.find((r) => r.id === id);
    const cleanUrl = cleanPathOrUrl(row?.url);
    if (!cleanUrl) return;
    updateVideoRow(id, 'capturingCover', true);
    try {
      const { coverDataUrl, duration, title } = await captureVideoCoverAndDuration(cleanUrl, row?.type);
      if (duration) updateVideoRow(id, 'duration', duration);
      if (title && (!row?.title?.trim() || row.title === 'Episode or Title')) {
        updateVideoRow(id, 'title', title);
      }
      if (coverDataUrl) {
        const finalCover = await persistCoverForVideoSource(cleanUrl, coverDataUrl, duration);
        updateVideoRow(id, 'profileUrl', finalCover);
      }
      if (coverDataUrl || title) {
        setNotification(
          `Extracted ${coverDataUrl ? 'cover' : ''}${coverDataUrl && title ? ' & ' : ''}${title ? 'title' : ''} from ${row?.type || 'video'} source!`
        );
      }
    } finally {
      updateVideoRow(id, 'capturingCover', false);
    }
  };

  const handleRowProfileFile = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploadedUrl = await uploadImageFileToProjectFolder(file, name);
      updateVideoRow(id, 'profileUrl', uploadedUrl);
    } catch (err) {
      console.error('Failed uploading video cover image:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleRowPhotoFile = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;
    try {
      const uploadedItems: { url: string; description: string }[] = [];
      for (const file of files) {
        const url = await uploadImageFileToProjectFolder(file, name);
        uploadedItems.push({
          url,
          description: file.name.replace(/\.[^/.]+$/, ''),
        });
      }
      setPhotoRows((prev) => {
        const first = uploadedItems[0];
        const rest: DynamicPhotoRow[] = uploadedItems.slice(1).map((item, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: item.url,
          description: item.description,
          aspectRatio: 'portrait',
        }));
        const updated = prev.map((r) =>
          r.id === id
            ? {
                ...r,
                url: first.url,
                description: r.description.trim() ? r.description : first.description,
              }
            : r
        );
        return rest.length > 0 ? [...updated, ...rest] : updated;
      });
    } catch (err) {
      console.error('Failed uploading photo row image(s):', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleBatchPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;
    try {
      const newRows: DynamicPhotoRow[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploadedUrl = await uploadImageFileToProjectFolder(file, name);
        newRows.push({
          id: `${Date.now()}-${idx}-${Math.random()}`,
          url: uploadedUrl,
          description: file.name.replace(/\.[^/.]+$/, ''),
          aspectRatio: 'portrait',
        });
      }
      setPhotoRows((prev) => {
        if (prev.length === 1 && !prev[0].url && !prev[0].description) {
          return newRows;
        }
        return [...prev, ...newRows];
      });
    } catch (err) {
      console.error('Failed batch uploading photos:', err);
    } finally {
      if (batchPhotoUploadRef.current) batchPhotoUploadRef.current.value = '';
    }
  };

  const handleBatchVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList) as File[];
    try {
      const newRows: DynamicVideoRow[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const uploaded = await uploadVideoFileToProjectFolder(file, name);
        const cleanFileName = file.name.replace(/\.[^/.]+$/, '');
        newRows.push({
          id: `${Date.now()}-${idx + 1}`,
          code: `VID-${Math.floor(100 + Math.random() * 900)}`,
          title: cleanFileName,
          type: 'Local PC',
          year: new Date().getFullYear(),
          duration: uploaded.duration || '15:00',
          resolution: '4K Ultra HD',
          profileUrl: uploaded.coverDataUrl || avatarUrl || '',
          url: uploaded.url,
          localFileName: file.name,
        });
      }

      setVideoRows((prev) => {
        if (prev.length === 1 && !prev[0].title && !prev[0].url && !prev[0].code) {
          return newRows;
        }
        return [...prev, ...newRows];
      });
    } catch (err) {
      console.error('Failed batch uploading videos:', err);
    } finally {
      if (batchVideoUploadRef.current) {
        batchVideoUploadRef.current.value = '';
      }
    }
  };

  // Batch upload video files directly into PostgreSQL DB with auto-extracted covers
  const handleBatchDbVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList) as File[];
    setIsBatchUploadingDb(true);
    try {
      const uploadedRows: DynamicVideoRow[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await uploadVideoFileToPostgresDb(file);
        uploadedRows.push({
          id: `${Date.now()}-db-${i + 1}`,
          code: `VID-${Math.floor(100 + Math.random() * 900)}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          type: 'Database',
          year: new Date().getFullYear(),
          duration: res.duration || '15:00',
          resolution: '4K Ultra HD',
          profileUrl: res.coverUrl || avatarUrl || '',
          url: res.url,
          localFileName: file.name,
        });
      }

      setVideoRows((prev) => {
        if (prev.length === 1 && !prev[0].title && !prev[0].url && !prev[0].code) {
          return uploadedRows;
        }
        return [...prev, ...uploadedRows];
      });
    } catch (err: any) {
      alert(`Database upload failed: ${err?.message || 'Unable to upload videos to PostgreSQL'}`);
    } finally {
      setIsBatchUploadingDb(false);
      if (batchDbVideoUploadRef.current) {
        batchDbVideoUploadRef.current.value = '';
      }
    }
  };

  // Form Submission -> Push to PostgreSQL database
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setDuplicateWarningError('Please enter a performer name.');
      return;
    }

    if (nameMatches.duplicates.length > 0 && !confirmDuplicateSave) {
      setDuplicateWarningError(
        `Duplicate model "${nameMatches.duplicates[0].model.name}" already exists. Review existing profile(s) below or tick the confirmation box to save anyway.`
      );
      return;
    }

    setDuplicateWarningError(null);
    setIsSubmitting(true);

    try {
      // Format valid photos with clean paths & copy local images to project /uploads
      const validPhotos: Partial<Photo>[] = await Promise.all(
        photoRows
          .filter((p) => p.url.trim().length > 0)
          .map(async (p) => ({
            id: p.id.startsWith('photo-') ? p.id : undefined,
            url: await copyLocalFileToProjectFolderIfNeeded(p.url.trim(), 'image', name.trim()),
            description: p.description.trim() || undefined,
            aspectRatio: p.aspectRatio || 'portrait',
          }))
      );

      // Format valid videos with clean paths & copy ONLY 'Local PC' videos to project /uploads
      const validVideos: Partial<Video>[] = await Promise.all(
        videoRows
          .filter((v) => v.title.trim().length > 0 || v.url.trim().length > 0 || v.code.trim().length > 0)
          .map(async (v) => {
            let finalUrl = cleanPathOrUrl(v.url.trim());
            if (!finalUrl) {
              if (v.type === 'M3U8') {
                finalUrl = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
              } else if (v.type === 'IF') {
                finalUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
              } else {
                finalUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
              }
            }

            const isDb = isDatabaseVideoUrl(finalUrl) || v.type === 'Database';
            const resolvedEngine = isDb
              ? 'Database'
              : (v.type === 'Local PC' || isLocalPcPath(finalUrl))
              ? 'Local PC'
              : (v.type || detectVideoEngine(null, finalUrl));

            if (resolvedEngine === 'Local PC') {
              finalUrl = await copyLocalFileToProjectFolderIfNeeded(finalUrl, 'video', name.trim());
            }

            const copiedThumb = v.profileUrl.trim()
              ? await copyLocalFileToProjectFolderIfNeeded(v.profileUrl.trim(), 'image', name.trim())
              : '';

            return {
              id: v.id.startsWith('video-') || v.id.startsWith('vid-') ? v.id : undefined,
              code: v.code.trim() || undefined,
              title: v.title.trim() || `${name} Feature`,
              videoType: resolvedEngine,
              url: finalUrl,
              thumbnailUrl: copiedThumb || (isDb && finalUrl ? `${finalUrl}/cover` : '') || cleanPathOrUrl(avatarUrl.trim()) || 'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&auto=format&fit=crop&q=80',
              duration: v.duration.trim() && v.duration !== '0' ? v.duration.trim() : '15:00',
              year: Number(v.year) || new Date().getFullYear(),
              resolution: v.resolution || '4K Ultra HD',
            };
          })
      );

      const cleanAvatarRaw = cleanPathOrUrl(avatarUrl.trim()) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80';
      const cleanAvatar = await copyLocalFileToProjectFolderIfNeeded(cleanAvatarRaw, 'image', name.trim());

      if (isEditMode && editingModelId) {
        await updateModel(editingModelId, {
          name: name.trim(),
          role,
          birthYear: birthYear ? Number(birthYear) : 2000,
          nationality: nationality.trim() || 'Thailand',
          studioId: studioId || null,
          bio: description.trim() || 'Performer in the talent directory.',
          avatarUrl: cleanAvatar,
          photos: validPhotos.map((p, idx) => ({
            id: p.id || `photo-${Date.now()}-${idx}`,
            url: p.url!,
            description: p.description || '',
            aspectRatio: p.aspectRatio || 'portrait',
            modelId: editingModelId,
            modelName: name.trim(),
            modelAvatar: cleanAvatar,
            likesCount: 120,
            tags: [nationality, role],
            createdAt: new Date().toISOString(),
          })),
          videos: validVideos.map((v, idx) => ({
            id: v.id || `vid-${Date.now()}-${idx}`,
            code: v.code,
            title: v.title || `${name} Feature`,
            videoType: v.videoType || 'IF',
            url: v.url!,
            thumbnailUrl: v.thumbnailUrl || cleanAvatar,
            duration: v.duration || '15:00',
            year: Number(v.year) || new Date().getFullYear(),
            resolution: v.resolution || '4K Ultra HD',
            modelId: editingModelId,
            modelName: name.trim(),
            modelAvatar: cleanAvatar,
            viewsCount: 650,
            likesCount: 120,
            tags: [nationality, role],
            createdAt: new Date().toISOString(),
          })),
        });

        setNotification(`Performer "${name}" updated and pushed to models, photos, and videos tables!`);
        setTimeout(() => {
          navigate('model-detail', editingModelId);
        }, 900);
      } else {
        const newModel = await createModel({
          name: name.trim(),
          role,
          birthYear: birthYear ? Number(birthYear) : null,
          nationality: nationality.trim() || 'Thailand',
          studioId: studioId || null,
          bio: description.trim() || 'Performer in the talent directory.',
          avatarUrl: cleanAvatar,
          photos: validPhotos as any,
          videos: validVideos as any,
        });

        setNotification(`Created ${newModel.name} & pushed to 1. models table, 2. photos table, 3. videos table!`);
        setTimeout(() => {
          navigate('model-detail', newModel.id);
        }, 900);
      }
    } catch (err: any) {
      alert(`Save error: ${err?.message || 'Failed to save to database'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-16 animate-in fade-in duration-300">
      {/* Top Database Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-mono text-zinc-300 font-semibold flex items-center gap-1.5 flex-wrap">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            Database Collections: <span className="text-emerald-400">1. models</span> • <span className="text-cyan-400">2. photos</span> • <span className="text-purple-400">3. videos</span> • <span className="text-amber-400">4. social_links</span>
          </span>
          {dbSyncStatus && (
            <span className="hidden md:inline-block text-zinc-400 font-mono text-[11px] border-l border-zinc-700 pl-2.5">
              {dbSyncStatus}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDbExplorer((prev) => !prev)}
            className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-semibold border border-zinc-700 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Layers className="w-3 h-3" />
            <span>{showDbExplorer ? 'Hide Tables' : 'View Database Schema'}</span>
          </button>
          <button
            type="button"
            disabled={isDbSaving}
            onClick={syncAllToDatabase}
            className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 text-[11px] font-semibold border border-emerald-500/30 flex items-center gap-1 transition-colors cursor-pointer"
            title="Push all models, photos, videos, and social links to database"
          >
            <RefreshCw className={`w-3 h-3 ${isDbSaving ? 'animate-spin' : ''}`} />
            <span>Sync All to DB</span>
          </button>
        </div>
      </div>

      {/* Database Schema Explorer Accordion */}
      {showDbExplorer && (
        <div id="database-schema-explorer-card" className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono space-y-3 animate-in fade-in duration-200 shadow-xl shadow-black/40">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="text-zinc-200 font-bold flex items-center gap-1.5">
              <Server className="w-4 h-4 text-emerald-400" />
              Active Database Schema & Entity Definitions
            </span>
            <span className="text-zinc-500 text-[11px]">
              Active: {models.length} Models • {allPhotos.length} Photos • {allVideos.length} Videos • {models.reduce((acc, m) => acc + (m.socialLinks?.length || 0), 0)} Social Links
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Table 1: Models */}
            <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-emerald-500/30">
              <div className="flex items-center justify-between font-bold text-emerald-400 mb-1.5">
                <span>1. TABLE `models`</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 text-[10px]">
                  {models.length} records
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mb-2 font-sans">ModelEntity (Performer primary records)</p>
              <div className="p-2 rounded bg-black/40 border border-zinc-800 text-[11px] text-zinc-300 font-mono space-y-1">
                <div><span className="text-emerald-400 font-semibold">public RecID!:</span> string;</div>
                <div><span className="text-emerald-400 font-semibold">public Name!:</span> string;</div>
                <div><span className="text-zinc-400">public ActorsProfile?:</span> string;</div>
                <div><span className="text-zinc-400">public Description?:</span> string;</div>
                <div><span className="text-emerald-400 font-semibold">public Role!:</span> 'Actor' | 'Actress';</div>
                <div><span className="text-emerald-400 font-semibold">public BirthYear!:</span> number;</div>
                <div><span className="text-zinc-400">public Nationality?:</span> string;</div>
              </div>
            </div>

            {/* Table 2: Photos */}
            <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-cyan-500/30">
              <div className="flex items-center justify-between font-bold text-cyan-400 mb-1.5">
                <span>2. TABLE `photos`</span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 text-[10px]">
                  {allPhotos.length} records
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mb-2 font-sans">PhotoEntity (Photo records linked by ActorsRecID)</p>
              <div className="p-2 rounded bg-black/40 border border-zinc-800 text-[11px] text-zinc-300 font-mono space-y-1">
                <div><span className="text-cyan-400 font-semibold">public RecID!:</span> string;</div>
                <div><span className="text-zinc-400">public Description?:</span> string;</div>
                <div><span className="text-cyan-400 font-semibold">public ImageURL!:</span> string;</div>
                <div><span className="text-cyan-400 font-bold">public ActorsRecID!:</span> string; <span className="text-[10px] text-zinc-500">// FK</span></div>
              </div>
            </div>

            {/* Table 3: Videos */}
            <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-purple-500/30">
              <div className="flex items-center justify-between font-bold text-purple-400 mb-1.5">
                <span>3. TABLE `videos`</span>
                <span className="px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 text-[10px]">
                  {allVideos.length} records
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mb-2 font-sans">VideoEntity (Video records linked by ActorsRecID)</p>
              <div className="p-2 rounded bg-black/40 border border-zinc-800 text-[11px] text-zinc-300 font-mono space-y-1">
                <div><span className="text-purple-400 font-semibold">public RecID!:</span> string;</div>
                <div><span className="text-purple-400 font-semibold">public Code!:</span> string;</div>
                <div><span className="text-purple-400 font-semibold">public Title!:</span> string;</div>
                <div><span className="text-zinc-400">public Description?:</span> string;</div>
                <div><span className="text-purple-400 font-semibold">public Years!:</span> number;</div>
                <div><span className="text-purple-400 font-semibold">public Duration!:</span> number;</div>
                <div><span className="text-purple-300 font-bold">public ActorsRecID?:</span> string; <span className="text-[10px] text-zinc-500">// FK</span></div>
              </div>
            </div>

            {/* Table 4: Social Links */}
            <div className="p-3.5 rounded-lg bg-zinc-900/80 border border-amber-500/30">
              <div className="flex items-center justify-between font-bold text-amber-400 mb-1.5">
                <span>4. TABLE `social_links`</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 text-[10px]">
                  {models.reduce((acc, m) => acc + (m.socialLinks?.length || 0), 0)} records
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mb-2 font-sans">SocialLinkEntity (Social links linked by ActorsRecID)</p>
              <div className="p-2 rounded bg-black/40 border border-zinc-800 text-[11px] text-zinc-300 font-mono space-y-1">
                <div><span className="text-amber-400 font-semibold">public RecID!:</span> string;</div>
                <div><span className="text-amber-400 font-bold">public ActorsRecID!:</span> string; <span className="text-[10px] text-zinc-500">// FK</span></div>
                <div><span className="text-amber-400 font-semibold">public Platform!:</span> string;</div>
                <div><span className="text-zinc-300 font-semibold">public Label!:</span> string;</div>
                <div><span className="text-zinc-400">public URL!:</span> string;</div>
                <div><span className="text-zinc-500">public CustomIcon?:</span> string;</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header with Mode indicator & Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className={`p-2 rounded-xl ${isEditMode ? 'bg-blue-500/10 text-blue-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
              <PlusCircle className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold text-zinc-100">
                  {isEditMode ? `Edit Profile: ${editingModel?.name || name || 'Performer'}` : 'Admin Media & Talent Studio'}
                </h1>
                {isEditMode && (
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[11px] font-bold">
                    Edit Mode
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                {isEditMode 
                  ? 'Update performer attributes and sync changes to models, photos, and videos database tables.'
                  : 'Create performer profiles and push data to 1. models table, 2. photos table (with modelId), and 3. videos table (with modelId).'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Quick Model Switcher Dropdown */}
          {models.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={editingModelId || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__new__') {
                    setEditingModelId(null);
                  } else {
                    setEditingModelId(val);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200 hover:border-zinc-500 outline-none cursor-pointer"
              >
                <option value="__new__">✨ + Create New Talent</option>
                <optgroup label="Select Performer to Edit">
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      👤 {m.name} ({m.photos?.length || 0} photos, {m.videos?.length || 0} vids)
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          )}

          {isEditMode && (
            <button
              type="button"
              onClick={() => setEditingModelId(null)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold border border-zinc-700 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Create New</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate(isEditMode && editingModelId ? 'model-detail' : 'models', editingModelId || undefined)}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold border border-zinc-700 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>
      </div>

      {notification && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Hidden Batch Video Upload inputs */}
      <input
        ref={batchVideoUploadRef}
        type="file"
        multiple
        accept="video/*"
        onChange={handleBatchVideoUpload}
        className="hidden"
      />
      <input
        ref={batchDbVideoUploadRef}
        type="file"
        multiple
        accept="video/*"
        onChange={handleBatchDbVideoUpload}
        className="hidden"
      />
      <input
        ref={batchPhotoUploadRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleBatchPhotoUpload}
        className="hidden"
      />

      {/* Hidden Avatar input */}
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const uploadedUrl = await uploadImageFileToProjectFolder(file, name);
            setAvatarUrl(uploadedUrl);
          } catch (err) {
            console.error('Failed uploading avatar:', err);
          } finally {
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Model Profile Attributes Section */}
        <div className="bg-zinc-950/60 border border-zinc-800 p-5 rounded-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-zinc-200 uppercase tracking-wider">
                1. Performer Profile Attributes (models Table)
              </h2>
            </div>
            <span className="text-[11px] text-zinc-500 font-mono">
              Model ID: {isEditMode && editingModel ? editingModel.id : 'Auto Generated'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Performer Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Muaymyb, Ai Xi"
                className={`w-full px-3 py-2 rounded-xl bg-zinc-900 border text-zinc-100 text-sm focus:outline-none transition-colors ${
                  nameMatches.duplicates.length > 0
                    ? 'border-rose-500/70 focus:border-rose-400'
                    : nameMatches.similar.length > 0
                    ? 'border-amber-500/60 focus:border-amber-400'
                    : 'border-zinc-700 focus:border-emerald-500'
                }`}
              />
            </div>

            {/* Role */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Role / Profession</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm focus:border-emerald-500 focus:outline-none transition-colors"
              >
                <option value="Actress">Actress</option>
                <option value="Actor">Actor</option>
                <option value="Model">Model</option>
                <option value="Creator">Content Creator</option>
              </select>
            </div>

            {/* Birth Year */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Birth Year</label>
              <input
                type="number"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value ? Number(e.target.value) : '')}
                placeholder="2000"
                min="1950"
                max="2030"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm focus:border-emerald-500 focus:outline-none transition-colors"
              />
            </div>

            {/* Nationality & Country Select */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Nationality & Country Flag
              </label>
              <CountrySelect
                value={nationality}
                onChange={setNationality}
                placeholder="Search Country (e.g. Japan, USA)..."
              />
            </div>

            {/* Studio */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Affiliated Studio</label>
              <select
                value={studioId}
                onChange={(e) => setStudioId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm focus:border-emerald-500 focus:outline-none transition-colors"
              >
                <option value="">No Studio Affiliation</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.country})
                  </option>
                ))}
              </select>
            </div>

            {/* Avatar URL / Local PC Path */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-zinc-400">Avatar Image URL or Local PC Path</label>
                <button
                  type="button"
                  onClick={handleBrowseAvatar}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>Browse Avatar...</span>
                </button>
              </div>
              <input
                type="text"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://... or C:\Users\..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm focus:border-emerald-500 focus:outline-none transition-colors font-mono"
              />
            </div>

            {/* Bio */}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Biography & Summary</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of achievements, roles, and media highlights..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm focus:border-emerald-500 focus:outline-none transition-colors resize-none"
              />
            </div>

            {/* Live Duplicate & Similar Model Name Checker */}
            {(nameMatches.duplicates.length > 0 || nameMatches.similar.length > 0 || lockedVaultExactCount > 0 || duplicateWarningError) && (
              <div className="sm:col-span-2 lg:col-span-3 space-y-2.5 pt-1">
                {duplicateWarningError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{duplicateWarningError}</span>
                  </div>
                )}

                {nameMatches.duplicates.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>Duplicate Model Detected ({nameMatches.duplicates.length})</span>
                      </span>
                      <span className="text-[11px] text-rose-300/90">
                        You can edit the existing model instead of creating a duplicate
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nameMatches.duplicates.map(({ model: m, reason }) => (
                        <div
                          key={m.id}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950/90 border border-rose-500/30"
                        >
                          <img
                            src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={m.name}
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-zinc-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-zinc-100 truncate">{m.name}</div>
                            <div className="text-[10px] text-rose-300/90 truncate">
                              {reason} • {m.photos?.length || 0} photos • {m.videos?.length || 0} videos
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingModelId(m.id)}
                              className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title={`Switch to edit ${m.name}`}
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('model-detail', m.id)}
                              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                              title={`View ${m.name}`}
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <label className="flex items-center gap-2 text-xs text-rose-200 cursor-pointer select-none pt-1">
                      <input
                        type="checkbox"
                        checked={confirmDuplicateSave}
                        onChange={(e) => {
                          setConfirmDuplicateSave(e.target.checked);
                          if (e.target.checked) setDuplicateWarningError(null);
                        }}
                        className="rounded border-rose-500/50 bg-zinc-950 text-rose-500 focus:ring-rose-500"
                      />
                      <span>Confirm: I want to save even though a duplicate model name exists</span>
                    </label>
                  </div>
                )}

                {nameMatches.similar.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Similar Model Names Found ({nameMatches.similar.length})</span>
                      </span>
                      <span className="text-[11px] text-amber-300/80">
                        Check if this performer is already in your directory
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {nameMatches.similar.slice(0, 6).map(({ model: m, similarity, reason }) => (
                        <div
                          key={m.id}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950/85 border border-amber-500/25"
                        >
                          <img
                            src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={m.name}
                            className="w-8 h-8 rounded-full object-cover shrink-0 border border-zinc-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-zinc-100 truncate">{m.name}</span>
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold shrink-0">
                                {similarity}%
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">{reason}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('model-detail', m.id)}
                            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-amber-300 shrink-0 cursor-pointer"
                            title={`Open ${m.name}`}
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lockedVaultExactCount > 0 && (
                  <div className="p-2.5 rounded-xl bg-zinc-900 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Matches {lockedVaultExactCount} protected model in locked Vault (unlock Vault to view).</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Media Catalog Section with Photos & Videos Tabs */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveMediaTab('videos')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
                  activeMediaTab === 'videos'
                    ? 'border-purple-500 text-purple-400 bg-purple-500/10'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Film className="w-4 h-4" />
                <span>3. Videos Table ({videoRows.filter(r => r.title || r.url).length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMediaTab('photos')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
                  activeMediaTab === 'photos'
                    ? 'border-cyan-500 text-cyan-400 bg-cyan-500/10'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>2. Photos Table ({photoRows.filter(r => r.url).length})</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 font-mono">
              <span>Automatic Foreign Key `modelId` linking</span>
            </div>
          </div>

          {/* TAB 1: PHOTOS TABLE */}
          {activeMediaTab === 'photos' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="overflow-x-auto rounded-none border border-zinc-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-950/80 border-b border-zinc-800 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-4 min-w-[340px]">Photo Image Link URL or Local PC Path (photos Table)</th>
                      <th className="py-2.5 px-3 w-32">Aspect Ratio</th>
                      <th className="py-2.5 px-4 min-w-[200px]">Description / Caption</th>
                      <th className="py-2.5 px-3 w-16 text-center">Preview</th>
                      <th className="py-2.5 px-3 w-14 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 bg-zinc-950/40 text-xs">
                    {photoRows.map((row, idx) => {
                      const isLocal = isLocalPcPath(row.url);
                      return (
                        <tr key={row.id} className="hover:bg-zinc-900/40 transition-colors">
                          <td className="py-2 px-3 text-center text-zinc-500 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-4">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={row.url}
                                onChange={(e) => updatePhotoRow(row.id, 'url', e.target.value)}
                                placeholder="https://... or E:\Photos\shoot.jpg or C:\..."
                                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 text-zinc-100 text-xs font-mono focus:border-cyan-500 focus:outline-none"
                              />
                              <input
                                ref={(el) => { rowPhotoFileRefs.current[row.id] = el; }}
                                type="file"
                                multiple
                                accept="image/*"
                                onChange={(e) => handleRowPhotoFile(row.id, e)}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => handleBrowsePhotoRow(row.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-400 border border-cyan-500/40 text-[11px] font-semibold flex items-center gap-1 flex-shrink-0 cursor-pointer shadow-sm"
                                title="Browse local photo file (Auto get full path)"
                              >
                                <Upload className="w-3 h-3" />
                                <span>Browse</span>
                              </button>
                            </div>
                            {isLocal && (
                              <div className="flex items-center gap-1 mt-1 text-[10px] text-cyan-400 font-mono">
                                <HardDrive className="w-3 h-3" />
                                <span>Local PC Path will be stored in database</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={row.aspectRatio || 'portrait'}
                              onChange={(e) => updatePhotoRow(row.id, 'aspectRatio', e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-cyan-500 focus:outline-none cursor-pointer"
                            >
                              <option value="portrait">Portrait (3:4)</option>
                              <option value="square">Square (1:1)</option>
                              <option value="landscape">Landscape (16:9)</option>
                            </select>
                          </td>
                          <td className="py-2 px-4">
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) => updatePhotoRow(row.id, 'description', e.target.value)}
                              placeholder="Studio portrait shoot, golden hour session..."
                              className="w-full px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-cyan-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            {row.url ? (
                              <img
                                src={resolveMediaUrl(row.url)}
                                alt="Preview"
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded object-cover mx-auto border border-zinc-700"
                              />
                            ) : (
                              <span className="text-[10px] text-zinc-600">None</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => removePhotoRow(row.id)}
                              className="p-1.5 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                              title="Remove Photo Row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={addPhotoRow}
                  className="flex items-center gap-1.5 px-4 py-2 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-cyan-400 stroke-[2.5]" />
                  <span>Add Photo Link</span>
                </button>

                <button
                  type="button"
                  onClick={handleBrowseAndAddPhoto}
                  className="flex items-center gap-1.5 px-4 py-2 bg-cyan-950/60 hover:bg-cyan-900/80 border border-cyan-500/40 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-cyan-400 stroke-[2.5]" />
                  <span>Browse & Add Photo from Local PC</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: VIDEOS TABLE */}
          {activeMediaTab === 'videos' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="overflow-x-auto rounded-none border border-zinc-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-950/80 border-b border-zinc-800 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      <th className="py-2.5 px-2 w-8 text-center">#</th>
                      <th className="py-2.5 px-2 min-w-[85px]">Code</th>
                      <th className="py-2.5 px-2 min-w-[140px]">Title</th>
                      <th className="py-2.5 px-2 w-28">Type</th>
                      <th className="py-2.5 px-1.5 w-16 text-center">Year</th>
                      <th className="py-2.5 px-1.5 w-16 text-center">Duration</th>
                      <th className="py-2.5 px-2 w-28">Resolution</th>
                      <th className="py-2.5 px-2 min-w-[140px]">Poster / Profile</th>
                      <th className="py-2.5 px-3 min-w-[260px]">Video URL or Local PC Path (videos Table)</th>
                      <th className="py-2.5 px-2 w-10 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 bg-zinc-950/40 text-xs">
                    {videoRows.map((row, idx) => {
                      const isDb = row.type === 'Database' || isDatabaseVideoUrl(row.url);
                      const isLocal = !isDb && isLocalPcPath(row.url);
                      return (
                        <tr key={row.id} className="hover:bg-zinc-900/40 transition-colors">
                          <td className="py-2 px-2 text-center text-zinc-500 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.code}
                              onChange={(e) => updateVideoRow(row.id, 'code', e.target.value)}
                              placeholder="AB-102"
                              className="w-full px-2 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-100 text-xs font-mono focus:border-purple-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.title}
                              onChange={(e) => updateVideoRow(row.id, 'title', e.target.value)}
                              placeholder="Episode or Title"
                              className="w-full px-2 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-purple-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <select
                              value={row.type}
                              onChange={(e) => updateVideoRow(row.id, 'type', e.target.value)}
                              className="w-full px-2 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-purple-500 focus:outline-none cursor-pointer font-semibold"
                            >
                              <option value="Database">PostgreSQL DB</option>
                              <option value="Local PC">Local PC File</option>
                              <option value="MP4">MP4 Video</option>
                              <option value="IF">IF (Iframe)</option>
                              <option value="M3U8">M3U8 (Stream)</option>
                            </select>
                          </td>
                          <td className="py-2 px-1.5 text-center">
                            <input
                              type="number"
                              value={row.year}
                              onChange={(e) => updateVideoRow(row.id, 'year', e.target.value)}
                              placeholder="2024"
                              className="w-14 px-1 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs text-center focus:border-purple-500 focus:outline-none font-mono"
                            />
                          </td>
                          <td className="py-2 px-1.5 text-center">
                            <input
                              type="text"
                              value={row.duration}
                              onChange={(e) => updateVideoRow(row.id, 'duration', e.target.value)}
                              placeholder="15:00"
                              className="w-14 px-1 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs text-center focus:border-purple-500 focus:outline-none font-mono"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <select
                              value={row.resolution || '4K Ultra HD'}
                              onChange={(e) => updateVideoRow(row.id, 'resolution', e.target.value)}
                              className="w-full px-2 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-purple-500 focus:outline-none cursor-pointer"
                            >
                              <option value="4K Ultra HD">4K Ultra HD</option>
                              <option value="1080p Full HD">1080p Full HD</option>
                              <option value="720p HD">720p HD</option>
                              <option value="2K QHD">2K QHD</option>
                              <option value="8K UHD">8K UHD</option>
                            </select>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={row.profileUrl}
                                onChange={(e) => updateVideoRow(row.id, 'profileUrl', e.target.value)}
                                placeholder="Poster URL..."
                                className="w-full px-2 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-purple-500 focus:outline-none font-mono"
                              />
                              <input
                                ref={(el) => { rowProfileFileRefs.current[row.id] = el; }}
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleRowProfileFile(row.id, e)}
                                className="hidden"
                              />
                              {row.url.trim() && (
                                <button
                                  type="button"
                                  disabled={row.capturingCover}
                                  onClick={() => handleCaptureRowCover(row.id)}
                                  className="p-1 rounded bg-emerald-950/70 hover:bg-emerald-900 text-emerald-400 border border-emerald-500/40 cursor-pointer flex-shrink-0 disabled:opacity-50"
                                  title="Get cover, title & duration from this video type"
                                >
                                  {row.capturingCover ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleBrowseVideoProfileRow(row.id)}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-purple-400 border border-zinc-700 cursor-pointer flex-shrink-0"
                                title="Browse Poster from Local PC (Auto get full path)"
                              >
                                <Upload className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={row.url}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateVideoRow(row.id, 'url', val);
                                  const clean = cleanPathOrUrl(val);
                                  if (isDatabaseVideoUrl(clean)) {
                                    updateVideoRow(row.id, 'type', 'Database');
                                  } else if (isLocalPcPath(clean)) {
                                    updateVideoRow(row.id, 'type', 'Local PC');
                                  }
                                }}
                                placeholder="e.g. /api/db-videos/..., E:\Vivamax\film.mp4, or https://..."
                                className="w-full px-2.5 py-1 rounded bg-zinc-900/90 border border-zinc-800 text-zinc-200 text-xs focus:border-purple-500 focus:outline-none font-mono"
                              />
                              <input
                                ref={(el) => { rowVideoFileRefs.current[row.id] = el; }}
                                type="file"
                                accept="video/*"
                                onChange={(e) => handleRowVideoFile(row.id, e)}
                                className="hidden"
                              />
                              {(row.type === 'Local PC' || row.type === 'Database') && (
                                <button
                                  type="button"
                                  disabled={row.uploadingDb}
                                  onClick={() => handleBrowseVideoRow(row.id)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 flex-shrink-0 cursor-pointer shadow-sm disabled:opacity-60 ${
                                    row.type === 'Database'
                                      ? 'bg-emerald-950/70 hover:bg-emerald-900/90 text-emerald-400 border border-emerald-500/40'
                                      : 'bg-purple-950/60 hover:bg-purple-900/80 text-purple-400 border border-purple-500/40'
                                  }`}
                                  title={row.type === 'Database' ? 'Upload Video File into PostgreSQL DB' : 'Browse Local PC Video (Copies to project /uploads folder)'}
                                >
                                  {row.uploadingDb ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : row.type === 'Database' ? (
                                    <Database className="w-3 h-3" />
                                  ) : (
                                    <Upload className="w-3 h-3" />
                                  )}
                                  <span>{row.uploadingDb ? 'Uploading...' : row.type === 'Database' ? 'Upload DB' : 'Browse'}</span>
                                </button>
                              )}
                            </div>
                            {isDb && (
                              <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-400 font-mono">
                                <Database className="w-3 h-3" />
                                <span>{row.url ? 'Stored in PostgreSQL DB (video_blobs)' : 'Click "Upload DB" to store video & auto-capture cover'}</span>
                              </div>
                            )}
                            {isLocal && (
                              <div className="flex items-center gap-1 mt-1 text-[10px] text-purple-400 font-mono">
                                <HardDrive className="w-3 h-3" />
                                <span>Local PC Path will be stored in database</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeVideoRow(row.id)}
                              className="p-1.5 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                              title="Remove Video Row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={addVideoRow}
                  className="flex items-center gap-1.5 px-4 py-2 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-purple-400 stroke-[2.5]" />
                  <span>Add Video Row</span>
                </button>

                <button
                  type="button"
                  disabled={isBatchUploadingDb}
                  onClick={() => batchDbVideoUploadRef.current?.click()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  title="Upload video files into PostgreSQL database and capture cover frames automatically"
                >
                  {isBatchUploadingDb ? (
                    <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
                  ) : (
                    <Database className="w-4 h-4 text-emerald-400 stroke-[2.5]" />
                  )}
                  <span>{isBatchUploadingDb ? 'Uploading to PostgreSQL DB...' : 'Upload Video(s) to DB'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBrowseAndAddVideo}
                  className="flex items-center gap-1.5 px-4 py-2 bg-purple-950/60 hover:bg-purple-900/80 border border-purple-500/40 text-purple-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-purple-400 stroke-[2.5]" />
                  <span>Browse & Add Video from Local PC</span>
                </button>

                <button
                  type="button"
                  onClick={() => batchVideoUploadRef.current?.click()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                  title="Upload multiple video files from your PC"
                >
                  <Upload className="w-4 h-4 text-purple-400 stroke-[2.5]" />
                  <span>Upload Files (Multi)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Form Footer Action: Save Changes / Create Button */}
        <div className="pt-6 border-t border-zinc-800 flex items-center justify-end gap-3">
          {isEditMode && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (editingModelId) {
                  navigate('model-detail', editingModelId);
                } else {
                  navigate('models');
                }
              }}
              className="px-6 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 font-semibold text-sm transition-all cursor-pointer"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isDbSaving}
            className="px-8 py-2.5 rounded-none bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm tracking-wide shadow-lg shadow-emerald-950 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting || isDbSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>Pushing to Database (models, photos, videos)...</span>
              </>
            ) : (
              <>
                {isEditMode ? <Save className="w-4 h-4 text-white" /> : <PlusCircle className="w-4 h-4 text-white" />}
                <span>{isEditMode ? 'Save Changes to Database' : 'Create & Push to Database'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
