import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  FolderOpen,
  Image as ImageIcon,
  Film,
  RefreshCw,
  Check,
  Search,
  HardDrive,
  Loader2,
  Trash2,
  Upload,
  FileCode2,
} from 'lucide-react';
import {
  deleteProjectUploadFile,
  fetchProjectUploads,
  ProjectRootEntry,
  ProjectUploadFile,
  uploadImageFileToProjectFolder,
  uploadVideoFileToProjectFolder,
} from '../utils/helpers';
import { useApp } from '../context/AppContext';

interface ProjectUploadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaFilter?: 'all' | 'image' | 'video';
  multiSelect?: boolean;
  preferredModelName?: string;
  onSelectFiles: (files: ProjectUploadFile[]) => void;
  title?: string;
}

export const ProjectUploadsModal: React.FC<ProjectUploadsModalProps> = ({
  isOpen,
  onClose,
  mediaFilter = 'all',
  multiSelect = false,
  preferredModelName,
  onSelectFiles,
  title = 'Project Folder & Media (/uploads)',
}) => {
  const { openConfirmDelete } = useApp();
  const [rootEntries, setRootEntries] = useState<ProjectRootEntry[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [files, setFiles] = useState<ProjectUploadFile[]>([]);
  const [projectRoot, setProjectRoot] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [activeType, setActiveType] = useState<'all' | 'image' | 'video'>(mediaFilter);
  const [search, setSearch] = useState('');
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);

  const imageUploadInputRef = useRef<HTMLInputElement>(null);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);

  const loadUploads = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchProjectUploads();
      setRootEntries(data.rootEntries || []);
      setFolders(data.folders);
      setFiles(data.files);
      setProjectRoot(data.projectRoot || '');
    } catch (err: any) {
      setError(err?.message || 'Failed to read project uploads folder');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveType(mediaFilter);
      setSelectedUrls([]);
      setSearch('');
      setSelectedFolder('all');
      loadUploads();
    }
  }, [isOpen, mediaFilter]);

  const preferredSlug = useMemo(() => {
    if (!preferredModelName) return '';
    return preferredModelName.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
  }, [preferredModelName]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (activeType !== 'all' && f.mediaType !== activeType) return false;
      if (selectedFolder !== 'all') {
        if (selectedFolder === '/uploads') {
          if (!f.relativePath.startsWith('/uploads/')) return false;
        } else if (selectedFolder === '/public') {
          if (!f.relativePath.startsWith('/public/')) return false;
        } else if (f.folder !== selectedFolder && !f.folder.startsWith(`${selectedFolder}/`)) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !f.name.toLowerCase().includes(q) &&
          !f.relativePath.toLowerCase().includes(q) &&
          !f.modelFolder.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [files, activeType, selectedFolder, search]);

  if (!isOpen) return null;

  const activeUploadModelTarget = (() => {
    const match = selectedFolder.match(/^\/uploads\/models\/([^/]+)/);
    if (match && match[1]) return match[1];
    return preferredModelName;
  })();

  const handleDirectImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked: File[] = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setIsUploading(true);
    setError(null);
    try {
      for (const file of picked) {
        await uploadImageFileToProjectFolder(file, activeUploadModelTarget);
      }
      if (activeType === 'video') setActiveType('image');
      if (selectedFolder === '/public') setSelectedFolder('all');
      await loadUploads();
    } catch (err: any) {
      setError(err?.message || 'Failed uploading image(s) to project folder');
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleDirectVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked: File[] = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setIsUploading(true);
    setError(null);
    try {
      for (const file of picked) {
        await uploadVideoFileToProjectFolder(file, activeUploadModelTarget);
      }
      if (activeType === 'image') setActiveType('video');
      if (selectedFolder === '/public' || selectedFolder.endsWith('/images')) {
        setSelectedFolder('all');
      }
      await loadUploads();
    } catch (err: any) {
      setError(err?.message || 'Failed uploading video(s) to project folder');
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleDeleteProjectFile = (e: React.MouseEvent, file: ProjectUploadFile) => {
    e.stopPropagation();
    if (!file.relativePath.startsWith('/uploads/')) return;
    openConfirmDelete({
      title: 'Delete Project File?',
      message: 'This will permanently delete this image or video file from the project /uploads directory.',
      itemName: file.name,
      fileUrl: file.url,
      confirmLabel: 'Delete File',
      onConfirm: async () => {
        const res = await deleteProjectUploadFile(file.url);
        if (res.success) {
          setSelectedUrls((prev) => prev.filter((u) => u !== file.url));
          await loadUploads();
        }
      },
    });
  };

  const toggleSelect = (file: ProjectUploadFile) => {
    if (!multiSelect) {
      onSelectFiles([file]);
      onClose();
      return;
    }
    setSelectedUrls((prev) =>
      prev.includes(file.url) ? prev.filter((u) => u !== file.url) : [...prev, file.url]
    );
  };

  const handleConfirmMulti = () => {
    const picked = files.filter((f) => selectedUrls.includes(f.url));
    if (picked.length > 0) {
      onSelectFiles(picked);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <FolderOpen className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">{title}</h3>
              <p className="text-xs text-zinc-400 font-mono">
                Project Root: {projectRoot || '/'} • {folders.length} folder(s) • {files.length} media file(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="file"
              ref={imageUploadInputRef}
              onChange={handleDirectImageUpload}
              accept="image/*"
              multiple
              className="hidden"
            />
            <input
              type="file"
              ref={videoUploadInputRef}
              onChange={handleDirectVideoUpload}
              accept="video/*"
              multiple
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageUploadInputRef.current?.click()}
              disabled={isUploading || isLoading}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 border border-emerald-500/30 cursor-pointer disabled:opacity-50"
              title="Upload image(s) directly into project /uploads folder"
            >
              {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>Upload Image</span>
            </button>
            <button
              type="button"
              onClick={() => videoUploadInputRef.current?.click()}
              disabled={isUploading || isLoading}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold flex items-center gap-1.5 border border-amber-500/30 cursor-pointer disabled:opacity-50"
              title="Upload video(s) directly into project /uploads folder"
            >
              {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
              <span>Upload Video</span>
            </button>
            <button
              type="button"
              onClick={loadUploads}
              disabled={isLoading || isUploading}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 border border-zinc-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-zinc-800/80 bg-zinc-950/30 flex flex-wrap items-center gap-3">
          {/* Type Tabs */}
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
            {(['all', 'image', 'video'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveType(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeType === t
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t === 'all' ? 'All Files' : t === 'image' ? 'Images' : 'Videos'}
              </button>
            ))}
          </div>

          {/* Folder Selector */}
          <select
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:border-emerald-500 outline-none max-w-xs"
          >
            <option value="all">All Media Folders (/uploads & /public)</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
                {preferredSlug && folder.includes(`/models/${preferredSlug}/`) ? ' (Current Model)' : ''}
              </option>
            ))}
          </select>

          {/* Search */}
          <div className="flex-1 min-w-[180px] relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by file name or folder..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        {/* Project Root Structure Strip */}
        {rootEntries.length > 0 && (
          <div className="px-4 py-2 border-b border-zinc-800/80 bg-zinc-950/70 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
            <span className="text-[10px] font-mono font-semibold text-zinc-500 uppercase tracking-wider flex-shrink-0 mr-1">
              Project Root:
            </span>
            {rootEntries.map((entry) => {
              const isMediaRoot = entry.type === 'dir' && (entry.name === 'uploads' || entry.name === 'public');
              const rootTarget = `/${entry.name}`;
              const isActive = isMediaRoot && selectedFolder === rootTarget;
              return isMediaRoot ? (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => setSelectedFolder(isActive ? 'all' : rootTarget)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-mono whitespace-nowrap border transition-colors cursor-pointer flex items-center gap-1 ${
                    isActive
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-900 border-emerald-500/30 text-emerald-300/90 hover:border-emerald-400'
                  }`}
                >
                  <FolderOpen className="w-3 h-3 text-emerald-400" />
                  <span>{entry.name}/</span>
                </button>
              ) : (
                <span
                  key={entry.name}
                  className="px-2 py-0.5 rounded-md text-[11px] font-mono whitespace-nowrap border border-zinc-800/80 bg-zinc-900/50 text-zinc-500 flex items-center gap-1"
                >
                  {entry.type === 'dir' ? (
                    <FolderOpen className="w-3 h-3 text-zinc-600" />
                  ) : (
                    <FileCode2 className="w-3 h-3 text-zinc-600" />
                  )}
                  <span>{entry.type === 'dir' ? `${entry.name}/` : entry.name}</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Subfolders Quick Navigation */}
        {folders.length > 0 && (
          <div className="px-4 py-2 border-b border-zinc-800/80 bg-zinc-950/50 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
            <span className="text-[10px] font-mono font-semibold text-zinc-500 uppercase tracking-wider flex-shrink-0 mr-1">
              Media Folders:
            </span>
            {folders.map((folder) => {
              const active = selectedFolder === folder;
              return (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(active ? 'all' : folder)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono whitespace-nowrap border transition-colors cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-semibold'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <FolderOpen className="w-3 h-3 text-emerald-400/80" />
                  <span>{folder}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* File Grid */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-zinc-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <span>Scanning project /uploads & /public directories...</span>
            </div>
          ) : error ? (
            <div className="py-12 text-center text-rose-400 text-xs">{error}</div>
          ) : filteredFiles.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs text-center">
              <HardDrive className="w-8 h-8 text-zinc-700" />
              <p className="font-semibold text-zinc-300">No media files found in this folder view</p>
              <p>Use Upload Image or Upload Video above to save files inside /uploads/...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredFiles.map((file) => {
                const isSelected = selectedUrls.includes(file.url);
                const canDelete = file.relativePath.startsWith('/uploads/');
                return (
                  <div
                    key={file.relativePath}
                    onClick={() => toggleSelect(file)}
                    className={`group relative rounded-xl overflow-hidden border bg-zinc-950 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                        : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div className="aspect-square bg-zinc-900 flex items-center justify-center overflow-hidden relative">
                      {file.mediaType === 'image' ? (
                        <img
                          src={file.url}
                          alt={file.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          loading="lazy"
                        />
                      ) : file.mediaType === 'video' ? (
                        <div className="w-full h-full relative bg-zinc-950 flex items-center justify-center">
                          <video
                            src={file.url}
                            muted
                            preload="metadata"
                            className="w-full h-full object-cover opacity-80"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <Film className="w-7 h-7 text-amber-400" />
                          </span>
                        </div>
                      ) : (
                        <ImageIcon className="w-7 h-7 text-zinc-600" />
                      )}

                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-zinc-200 border border-zinc-700">
                        {file.mediaType.toUpperCase()}
                      </span>

                      <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
                        {canDelete && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteProjectFile(e, file)}
                            className="w-6 h-6 rounded-md bg-zinc-950/90 hover:bg-rose-600 border border-zinc-700 hover:border-rose-500 text-zinc-300 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-md cursor-pointer"
                            title="Delete file from project /uploads folder"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}

                        {multiSelect && (
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                              isSelected
                                ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                                : 'bg-black/60 border-zinc-600 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-2 space-y-0.5">
                      <p className="text-[11px] font-semibold text-zinc-200 truncate" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-[10px] font-mono text-zinc-500 truncate" title={file.relativePath}>
                        {file.folder}
                      </p>
                      <p className="text-[10px] text-emerald-400/90 font-mono">{file.sizeFormatted}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-400 font-mono truncate">
            {selectedFolder !== 'all' ? selectedFolder : folders[0] || '/uploads'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            >
              Close
            </button>
            {multiSelect && (
              <button
                type="button"
                disabled={selectedUrls.length === 0}
                onClick={handleConfirmMulti}
                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-bold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Use Selected ({selectedUrls.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
