import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Image as ImageIcon, 
  Users, 
  Filter, 
  Sparkles, 
  Heart, 
  Eye, 
  Database, 
  RefreshCw, 
  Upload, 
  HardDrive, 
  Search, 
  X, 
  Check, 
  Plus, 
  Link as LinkIcon, 
  FileImage, 
  Copy,
  FolderPlus,
  Loader2,
  Edit3,
  Trash2,
  Save,
  FileText,
  FolderOpen,
  Star,
  Shield,
  MoreVertical,
  Maximize2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Photo } from '../types';
import { ProjectUploadsModal } from '../components/ProjectUploadsModal';
import {
  resolveMediaUrl,
  isLocalPcPath,
  uploadImageFileToProjectFolder,
  uploadImageFileToPostgresDb,
  copyLocalFileToProjectFolderIfNeeded,
} from '../utils/helpers';

export const GalleryPage: React.FC = () => {
  const { 
    allPhotos, 
    models, 
    openLightbox, 
    blurMode, 
    refreshFromDatabase, 
    isDbLoading,
    addPhotosToModel,
    updatePhoto,
    deletePhoto,
    openConfirmDelete,
    togglePhotoFavorite,
    togglePhotoVault,
    vaultUnlocked,
    openVaultModal
  } = useApp();

  const [selectedModelFilter, setSelectedModelFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Local PC Importer Panel State
  const [showLocalPicker, setShowLocalPicker] = useState<boolean>(false);
  const [targetModelId, setTargetModelId] = useState<string>('');
  const [localPhotoPath, setLocalPhotoPath] = useState<string>('');
  const [photoDescription, setPhotoDescription] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isUploadingLocalFiles, setIsUploadingLocalFiles] = useState<boolean>(false);
  const [isUploadingDbPhotos, setIsUploadingDbPhotos] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedPathId, setCopiedPathId] = useState<string | null>(null);
  const [openMenuPhotoId, setOpenMenuPhotoId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuPhotoId) return;
    const handleClose = () => setOpenMenuPhotoId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuPhotoId(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuPhotoId]);

  // Photo Edit Modal State
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [editUrl, setEditUrl] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editModelId, setEditModelId] = useState<string>('');
  const [editAspectRatio, setEditAspectRatio] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [editLikes, setEditLikes] = useState<number>(0);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dbFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [projectFolderTarget, setProjectFolderTarget] = useState<'add' | 'edit' | null>(null);

  // Handle local file selection for new photo import (copies immediately to project /uploads folder)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const activeTargetId = targetModelId || (models.length > 0 ? models[0].id : '');
    const activeModel = models.find((m) => m.id === activeTargetId);

    setIsUploadingLocalFiles(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const uploadedUrl = await uploadImageFileToProjectFolder(file, activeModel?.name);
        uploadedUrls.push(uploadedUrl);
      }
      setSelectedFiles([]);
      setPreviewUrls((prev) => Array.from(new Set([...prev, ...uploadedUrls])));
      setLocalPhotoPath(uploadedUrls.join(', '));
    } catch (err) {
      console.error('Failed uploading local image(s) to project folder:', err);
    } finally {
      setIsUploadingLocalFiles(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleUploadDbPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploadingDbPhotos(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const uploaded = await uploadImageFileToPostgresDb(file);
        uploadedUrls.push(uploaded.url);
      }
      setPreviewUrls((prev) => Array.from(new Set([...prev, ...uploadedUrls])));
      setLocalPhotoPath(uploadedUrls.join(', '));
    } catch (err) {
      console.error('Failed uploading image(s) to PostgreSQL:', err);
    } finally {
      setIsUploadingDbPhotos(false);
      if (e.target) e.target.value = '';
    }
  };

  // Handle local file selection for editing an existing photo
  const handleEditFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetModel = models.find((m) => m.id === editModelId) || models.find((m) => m.id === editingPhoto?.modelId);
      const uploadedUrl = await uploadImageFileToProjectFolder(file, targetModel?.name);
      setEditUrl(uploadedUrl);
    } catch (err) {
      console.error('Failed uploading edit file:', err);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // Submit local photo(s) to model / gallery database (uploads multi-images to /uploads/models/{modelName}/images)
  const handleImportLocalPhotos = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeTargetId = targetModelId || (models.length > 0 ? models[0].id : '');
    if (!activeTargetId) return;

    const activeModel = models.find((m) => m.id === activeTargetId);
    const finalPaths: string[] = [];

    setIsSubmitting(true);
    try {
      if (selectedFiles.length > 0) {
        for (const file of selectedFiles) {
          const uploadedUrl = await uploadImageFileToProjectFolder(file, activeModel?.name);
          finalPaths.push(uploadedUrl);
        }
      } else {
        const rawEntries: string[] = [];
        if (previewUrls.length > 0) {
          previewUrls.forEach((url) => rawEntries.push(url));
        }
        if (localPhotoPath.trim() && !rawEntries.includes(localPhotoPath.trim())) {
          localPhotoPath
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((entry) => {
              if (!rawEntries.includes(entry)) rawEntries.push(entry);
            });
        }
        for (const entry of rawEntries) {
          const copiedOrUrl = await copyLocalFileToProjectFolderIfNeeded(entry, 'image', activeModel?.name);
          if (copiedOrUrl) finalPaths.push(copiedOrUrl);
        }
      }

      if (finalPaths.length === 0) return;

      const photosToAdd = finalPaths.map((pUrl, idx) => ({
        url: pUrl,
        description:
          photoDescription.trim() ||
          (selectedFiles[idx]?.name ? selectedFiles[idx].name.replace(/\.[^/.]+$/, '') : '') ||
          (finalPaths.length > 1 ? `Local photo ${idx + 1}` : 'Local PC photo capture'),
        aspectRatio: 'portrait' as const,
      }));

      await addPhotosToModel(activeTargetId, photosToAdd);

      // Reset form
      setLocalPhotoPath('');
      setPhotoDescription('');
      setSelectedFiles([]);
      setPreviewUrls([]);
      setShowLocalPicker(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error('Failed adding local PC photo:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal for a photo
  const openEditModal = (photo: Photo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingPhoto(photo);
    setEditUrl(photo.url || '');
    setEditDescription(photo.description || '');
    setEditModelId(photo.modelId || '');
    setEditAspectRatio(photo.aspectRatio || 'portrait');
    setEditLikes(photo.likes || 0);
  };

  // Save changes to edited photo
  const handleSavePhotoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhoto || !editUrl.trim()) return;

    setIsSavingEdit(true);
    try {
      const targetModel = models.find((m) => m.id === (editModelId || editingPhoto.modelId));
      const finalPhotoUrl = await copyLocalFileToProjectFolderIfNeeded(
        editUrl.trim(),
        'image',
        targetModel?.name
      );
      await updatePhoto(editingPhoto.id, editingPhoto.modelId, {
        url: finalPhotoUrl,
        description: editDescription.trim() || null,
        modelId: editModelId || editingPhoto.modelId,
        aspectRatio: editAspectRatio,
        likes: Number(editLikes) || 0,
      });

      setEditingPhoto(null);
    } catch (err) {
      console.error('Failed updating photo:', err);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete a photo directly
  const handleDeletePhoto = (photo: Photo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    openConfirmDelete({
      title: 'Delete Photo?',
      message: 'This will remove the photo from the gallery and delete its uploaded file from the project folder.',
      itemName: photo.description || photo.modelName || 'Gallery Photo',
      fileUrl: photo.url,
      onConfirm: async () => {
        try {
          await deletePhoto(photo.id, photo.modelId);
          if (editingPhoto?.id === photo.id) {
            setEditingPhoto(null);
          }
        } catch (err) {
          console.error('Failed deleting photo:', err);
        }
      },
    });
  };

  // Count local PC photos in total
  const localPcPhotosCount = useMemo(() => {
    return allPhotos.filter((p) => isLocalPcPath(p.url)).length;
  }, [allPhotos]);

  // Filtered photos based on selected tab / filter and search query
  const filteredPhotos = useMemo(() => {
    let list = allPhotos;

    if (selectedModelFilter === 'local-pc') {
      list = list.filter((p) => isLocalPcPath(p.url));
    } else if (selectedModelFilter !== 'all') {
      list = list.filter((p) => p.modelId === selectedModelFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.modelName && p.modelName.toLowerCase().includes(q)) ||
          (p.url && p.url.toLowerCase().includes(q))
      );
    }

    return list;
  }, [allPhotos, selectedModelFilter, searchQuery]);

  const handleCopyPath = (e: React.MouseEvent, photo: Photo) => {
    e.stopPropagation();
    navigator.clipboard.writeText(photo.url);
    setCopiedPathId(photo.id);
    setTimeout(() => setCopiedPathId(null), 2000);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <ImageIcon className="w-5 h-5" />
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-zinc-100 tracking-tight">
              Media Photo Gallery
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-xs font-bold text-cyan-300">
              {filteredPhotos.length} Photos
            </span>
            {localPcPhotosCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-xs font-bold text-amber-300 flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                <span>{localPcPhotosCount} Local PC</span>
              </span>
            )}
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 font-mono">
              <Database className="w-3 h-3 text-cyan-400" />
              <span>Collection:</span>
              <span className="text-cyan-400 font-bold">photos</span>
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Browse, edit, and manage high-resolution captures across the talent directory.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          {/* Add / View Local PC Photo Button */}
          <button
            onClick={() => setShowLocalPicker((prev) => !prev)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
              showLocalPicker
                ? 'bg-amber-500 text-zinc-950 shadow-amber-500/20 ring-2 ring-amber-400/50'
                : 'bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 text-amber-300 border border-amber-500/40 hover:border-amber-400'
            }`}
            title="Browse or add photo files directly from your local PC disk"
          >
            <FolderPlus className="w-4 h-4 text-amber-400" />
            <span>Load Local PC Photo</span>
          </button>

          {/* Sync DB Button */}
          <button
            onClick={() => refreshFromDatabase()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-cyan-400 border border-zinc-800 transition-all"
            title="Refresh photos directly from database collection"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isDbLoading ? 'animate-spin text-cyan-400' : ''}`} />
            <span>Sync DB</span>
          </button>
        </div>
      </div>

      {/* Collapsible Local PC Photo Importer Box */}
      {showLocalPicker && (
        <form 
          onSubmit={handleImportLocalPhotos}
          className="p-5 rounded-2xl bg-zinc-900/90 border border-amber-500/40 shadow-2xl space-y-4 animate-in slide-in-from-top-4 duration-300"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <HardDrive className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-zinc-100">Load Photos from Local PC</h3>
                <p className="text-[11px] text-zinc-400">Select local image files or enter local PC disk path (e.g. C:\Pictures\photo.jpg)</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowLocalPicker(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Target Model Selector */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Target Talent / Model <span className="text-amber-400">*</span>
              </label>
              <select
                value={targetModelId}
                onChange={(e) => setTargetModelId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-amber-400 outline-none"
              >
                <option value="">Select Talent Profile</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    👤 {m.name} ({m.photos?.length || 0} photos)
                  </option>
                ))}
              </select>
            </div>

            {/* Photo Description */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Photo Caption / Description
              </label>
              <input
                type="text"
                value={photoDescription}
                onChange={(e) => setPhotoDescription(e.target.value)}
                placeholder="e.g. Studio photoshoot 2026 capture"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-medium text-zinc-100 focus:border-amber-400 outline-none placeholder:text-zinc-600"
              />
            </div>
          </div>

          {/* Local File Selector & Direct Path Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-300">
              Select Image File(s) or Enter Local Disk Path:
            </label>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                type="file"
                ref={dbFileInputRef}
                accept="image/*"
                multiple
                onChange={handleUploadDbPhotos}
                className="hidden"
              />

              <button
                type="button"
                disabled={isUploadingLocalFiles}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-amber-300 border border-zinc-700 hover:border-amber-500/50 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              >
                {isUploadingLocalFiles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{isUploadingLocalFiles ? 'Uploading to /uploads...' : 'Browse File Explorer...'}</span>
              </button>

              <button
                type="button"
                disabled={isUploadingDbPhotos}
                onClick={() => dbFileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {isUploadingDbPhotos ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                <span>{isUploadingDbPhotos ? 'Uploading to DB...' : 'Upload Image(s) to DB...'}</span>
              </button>

              <button
                type="button"
                onClick={() => setProjectFolderTarget('add')}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-cyan-300 border border-zinc-700 hover:border-cyan-500/50 text-xs font-bold transition-all cursor-pointer"
                title="Browse or upload images stored in project /uploads folder"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Project Folder...</span>
              </button>

              <div className="flex-1 relative">
                <input
                  type="text"
                  value={localPhotoPath}
                  onChange={(e) => {
                    setLocalPhotoPath(e.target.value);
                    if (e.target.value.trim()) {
                      setPreviewUrls([e.target.value.trim()]);
                    }
                  }}
                  placeholder="Or paste local path: C:\Users\TUF\Pictures\actor.jpg"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-200 focus:border-amber-400 outline-none placeholder:text-zinc-600"
                />
              </div>
            </div>
          </div>

          {/* Image Preview Strip if files selected */}
          {previewUrls.length > 0 && (
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                <FileImage className="w-3.5 h-3.5" />
                <span>Preview selected photo(s) ({previewUrls.length}):</span>
              </span>
              <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-thin">
                {previewUrls.map((pUrl, idx) => (
                  <div key={idx} className="relative w-16 h-20 rounded-lg overflow-hidden border border-amber-500/40 flex-shrink-0 bg-zinc-900">
                    <img
                      src={resolveMediaUrl(pUrl)}
                      alt={`Preview ${idx}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={() => setShowLocalPicker(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (!localPhotoPath.trim() && previewUrls.length === 0)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold shadow-lg shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Adding Photo...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add Photo to Gallery</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Edit Photo Modal Dialog */}
      {editingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <form
            onSubmit={handleSavePhotoEdit}
            className="w-full max-w-lg p-6 rounded-3xl bg-zinc-900 border border-cyan-500/40 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  <Edit3 className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-zinc-100">Edit Photo Details</h3>
                  <p className="text-xs text-zinc-400 font-mono">Photo ID: {editingPhoto.id}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingPhoto(null)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Photo Preview Container */}
            <div className="relative w-full h-48 rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
              <img
                src={resolveMediaUrl(editUrl)}
                alt="Edit preview"
                className="max-h-full max-w-full object-contain"
              />
              <span className="absolute bottom-2 right-2 text-[10px] bg-zinc-900/90 text-cyan-400 px-2 py-0.5 rounded border border-zinc-700 font-mono">
                Live Preview
              </span>
            </div>

            {/* Inputs Grid */}
            <div className="space-y-4">
              {/* Photo URL / Local PC File Path Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-300">
                    Photo URL or Local PC Path <span className="text-cyan-400">*</span>
                  </label>

                  <input
                    type="file"
                    ref={editFileInputRef}
                    onChange={handleEditFileChange}
                    accept="image/*"
                    className="hidden"
                  />

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setProjectFolderTarget('edit')}
                      className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>Project Folder...</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Browse Local File...</span>
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  required
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  placeholder="e.g. C:\Pictures\photo.jpg or https://..."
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
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Enter photo description or caption..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 focus:border-cyan-400 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Assigned Performer Dropdown */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Assigned Talent / Model
                  </label>
                  <select
                    value={editModelId}
                    onChange={(e) => setEditModelId(e.target.value)}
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
                    value={editAspectRatio}
                    onChange={(e) => setEditAspectRatio(e.target.value as any)}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:border-cyan-400 outline-none"
                  >
                    <option value="portrait">Portrait (3:4)</option>
                    <option value="square">Square (1:1)</option>
                    <option value="landscape">Landscape (16:9)</option>
                  </select>
                </div>
              </div>

              {/* Likes Count */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Likes Count
                </label>
                <input
                  type="number"
                  value={editLikes}
                  onChange={(e) => setEditLikes(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 focus:border-cyan-400 outline-none"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => handleDeletePhoto(editingPhoto)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-400 hover:text-white text-xs font-bold transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Photo</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPhoto(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editUrl.trim()}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 text-xs font-bold shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition-all"
                >
                  {isSavingEdit ? (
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

      {/* Search and Category Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Model & Source Filter Pills Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none flex-1">
          <button
            onClick={() => setSelectedModelFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              selectedModelFilter === 'all'
                ? 'bg-cyan-500 text-zinc-950 shadow-md shadow-cyan-500/20 font-bold'
                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            All Talent ({allPhotos.length})
          </button>

          {/* Local PC Filter Pill */}
          <button
            onClick={() => setSelectedModelFilter('local-pc')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              selectedModelFilter === 'local-pc'
                ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20 font-bold'
                : 'bg-zinc-900 text-zinc-400 hover:text-amber-300 border border-zinc-800'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Local PC Photos</span>
            <span className="text-[10px] opacity-80 font-bold">({localPcPhotosCount})</span>
          </button>

          {/* Talent Filter Pills */}
          {models
            .filter((m) => (vaultUnlocked || !m.isVaulted) && m.photos && m.photos.some((p) => vaultUnlocked || !p.isVaulted))
            .map((m) => {
              const count = vaultUnlocked ? m.photos.length : m.photos.filter((p) => !p.isVaulted).length;
              return (
              <button
                key={m.id}
                onClick={() => setSelectedModelFilter(m.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedModelFilter === m.id
                    ? 'bg-cyan-500 text-zinc-950 shadow-md shadow-cyan-500/20 font-bold'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                <img
                  src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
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

        {/* Quick Search Input */}
        <div className="relative w-full sm:w-64 flex-shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search photos..."
            className="w-full pl-9 pr-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:border-cyan-500 outline-none placeholder:text-zinc-600"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Photo Grid */}
      {filteredPhotos.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {filteredPhotos.map((photo) => {
            const isLocal = isLocalPcPath(photo.url);
            const isMenuOpen = openMenuPhotoId === photo.id;
            return (
              <div
                key={photo.id}
                onClick={() => openLightbox(photo, selectedModelFilter !== 'all' ? selectedModelFilter : undefined)}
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
                  alt={photo.description || 'Media item'}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                    blurMode ? 'blur-active-media' : ''
                  }`}
                  loading="lazy"
                />

                {/* Top Badge Indicators & 3-Dot Action Menu */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {isLocal && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                        <HardDrive className="w-3 h-3" />
                        <span>Local PC</span>
                      </span>
                    )}
                    {photo.isFavorite && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-amber-400 text-[10px] font-bold shadow-md flex items-center">
                        <Star className="w-3 h-3 fill-amber-400" />
                      </span>
                    )}
                    {photo.isVaulted && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                        <Shield className="w-3 h-3 fill-emerald-400/20" />
                      </span>
                    )}
                  </div>

                  {/* Three-Dot Action Menu */}
                  <div className="pointer-events-auto relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuPhotoId((prev) => (prev === photo.id ? null : photo.id));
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
                            setOpenMenuPhotoId(null);
                            if (!vaultUnlocked) {
                              openVaultModal();
                            } else {
                              togglePhotoVault(photo.id, photo.modelId);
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
                            setOpenMenuPhotoId(null);
                            openLightbox(photo, selectedModelFilter !== 'all' ? selectedModelFilter : undefined);
                          }}
                          className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                          <span>View Fullscreen</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            setOpenMenuPhotoId(null);
                            openEditModal(photo, e);
                          }}
                          className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Edit Photo</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            handleCopyPath(e, photo);
                            setOpenMenuPhotoId(null);
                          }}
                          className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                        >
                          {copiedPathId === photo.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-zinc-400" />
                          )}
                          <span>{copiedPathId === photo.id ? 'Copied!' : 'Copy Image Path'}</span>
                        </button>

                        <div className="my-1 border-t border-zinc-800" />

                        <button
                          type="button"
                          onClick={(e) => {
                            setOpenMenuPhotoId(null);
                            handleDeletePhoto(photo, e);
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

                {/* Bottom Gradient Hover Info */}
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                  {photo.modelName && (
                    <div className="text-xs font-bold text-cyan-400">
                      {photo.modelName}
                    </div>
                  )}
                  {photo.description && (
                    <p className="text-xs text-zinc-300 font-medium line-clamp-2 mt-0.5">
                      {photo.description}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                    <span className="flex items-center gap-1 text-rose-400">
                      <Heart className="w-3.5 h-3.5 fill-rose-400" />
                      <span>{photo.likes || 240}</span>
                    </span>
                    <span className="text-[10px] bg-zinc-900/90 text-zinc-200 px-2 py-0.5 rounded border border-zinc-700 font-semibold">
                      Click to enlarge
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-zinc-200">No photos found</p>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
              {selectedModelFilter === 'local-pc'
                ? 'No photos loaded from your Local PC yet. Click "Load Local PC Photo" to browse image files from your computer!'
                : 'Try adjusting your search query or selecting a different talent filter.'}
            </p>
          </div>
          {selectedModelFilter === 'local-pc' && (
            <button
              onClick={() => setShowLocalPicker(true)}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold shadow-md shadow-amber-500/20 transition-all inline-flex items-center gap-2"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Load Local PC Photo Now</span>
            </button>
          )}
        </div>
      )}

      <ProjectUploadsModal
        isOpen={Boolean(projectFolderTarget)}
        onClose={() => setProjectFolderTarget(null)}
        mediaFilter="image"
        multiSelect={projectFolderTarget === 'add'}
        preferredModelName={
          models.find(
            (m) =>
              m.id ===
              (projectFolderTarget === 'edit' ? editModelId : targetModelId)
          )?.name
        }
        onSelectFiles={(picked) => {
          if (picked.length === 0) return;
          if (projectFolderTarget === 'edit') {
            setEditUrl(picked[0].url);
          } else {
            const urls = picked.map((f) => f.url);
            setSelectedFiles([]);
            setPreviewUrls((prev) => Array.from(new Set([...prev, ...urls])));
            setLocalPhotoPath(urls.join(', '));
          }
        }}
        title="Project Folder Photos (/uploads)"
      />
    </div>
  );
};
