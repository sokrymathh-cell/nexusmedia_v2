import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Save, Sparkles, Plus, Trash2, Link as LinkIcon, Globe, Loader2, Edit3, Upload, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SocialLink } from '../types';
import { CountrySelect } from './CountrySelect';
import { saveModelSocialLinksToDb } from '../lib/api';
import { resolveMediaUrl, uploadImageFileToProjectFolder } from '../utils/helpers';
import { findModelNameMatches } from '../utils/modelSimilarity';
import {
  BUILT_IN_PLATFORMS,
  PlatformMeta,
  loadSavedCustomPlatforms,
  saveCustomPlatformOption,
  mergePlatformOptions,
  findPlatformByText,
  parseWebsiteUrl,
  isGenericPlatformLabel,
  slugifyPlatformId,
  formatPlatformDisplayName,
  isImageIconValue,
  isAutoFaviconUrl,
  fetchWebsiteIconMetadata,
} from '../utils/socialPlatforms';

export const EditModelDialog: React.FC = () => {
  const { editModelModal, closeEditModel, updateModel, studios, models, vaultUnlocked } = useApp();

  const [formData, setFormData] = useState({
    name: '',
    role: 'Actress',
    birthYear: 2000,
    nationality: '',
    studioId: '',
    avatarUrl: '',
    bannerUrl: '',
    bio: '',
  });

  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [savedCustomPlatforms, setSavedCustomPlatforms] = useState<PlatformMeta[]>(() =>
    loadSavedCustomPlatforms()
  );
  const [draftPlatform, setDraftPlatform] = useState<PlatformMeta | null>(null);
  const [newSocialPlatform, setNewSocialPlatform] = useState<string>('custom');
  const [newSocialLabel, setNewSocialLabel] = useState<string>('Official Hub');
  const [newSocialUrl, setNewSocialUrl] = useState<string>('');
  const [newSocialIcon, setNewSocialIcon] = useState<string>('');
  const [isFetchingIcon, setIsFetchingIcon] = useState<boolean>(false);
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState<boolean>(false);
  const [confirmDuplicateSave, setConfirmDuplicateSave] = useState<boolean>(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  const nameMatches = useMemo(
    () =>
      findModelNameMatches(formData.name, models, {
        excludeId: editModelModal?.id,
        includeVaulted: vaultUnlocked,
      }),
    [formData.name, models, editModelModal?.id, vaultUnlocked]
  );

  useEffect(() => {
    setConfirmDuplicateSave(false);
    setDuplicateError(null);
  }, [formData.name, editModelModal?.id]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingAvatar(true);
      const url = await uploadImageFileToProjectFolder(file, formData.name || editModelModal?.name);
      setFormData((prev) => ({ ...prev, avatarUrl: url }));
    } catch (err: any) {
      console.error('Failed uploading avatar:', err);
      alert(err?.message || 'Failed to upload image file to project folder');
    } finally {
      setUploadingAvatar(false);
      if (avatarFileInputRef.current) avatarFileInputRef.current.value = '';
    }
  };

  const platformLockedRef = useRef(false);
  const labelEditedRef = useRef(false);
  const latestUrlRef = useRef('');
  const urlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allPlatformOptions = useMemo(() => {
    const merged = mergePlatformOptions(savedCustomPlatforms, socialLinks);
    return draftPlatform ? mergePlatformOptions(merged, [], draftPlatform) : merged;
  }, [savedCustomPlatforms, socialLinks, draftPlatform]);

  useEffect(() => {
    if (editModelModal) {
      setFormData({
        name: editModelModal.name || '',
        role: editModelModal.role || 'Actress',
        birthYear: editModelModal.birthYear || 2000,
        nationality: editModelModal.nationality || '',
        studioId: editModelModal.studioId || '',
        avatarUrl: editModelModal.avatarUrl || '',
        bannerUrl: editModelModal.bannerUrl || '',
        bio: editModelModal.bio || '',
      });
      setSocialLinks(editModelModal.socialLinks ? JSON.parse(JSON.stringify(editModelModal.socialLinks)) : []);
      setSavedCustomPlatforms(loadSavedCustomPlatforms());
      setDraftPlatform(null);
      setNewSocialPlatform('custom');
      setNewSocialLabel('Official Hub');
      setNewSocialUrl('');
      setNewSocialIcon('');
      setEditingSocialId(null);
      platformLockedRef.current = false;
      labelEditedRef.current = false;
      latestUrlRef.current = '';
    }
  }, [editModelModal]);

  useEffect(() => {
    return () => {
      if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
    };
  }, []);

  if (!editModelModal) return null;

  const persistIfCustomPlatform = (id: string, label: string) => {
    const cleanId = slugifyPlatformId(id || label);
    const cleanLabel = formatPlatformDisplayName(label || id);
    if (!cleanId || cleanId === 'custom' || cleanId === 'website') return;
    if (BUILT_IN_PLATFORMS.some((b) => b.id.toLowerCase() === cleanId.toLowerCase())) return;
    if (isGenericPlatformLabel(cleanLabel, editModelModal.name)) return;
    setSavedCustomPlatforms(
      saveCustomPlatformOption({ id: cleanId, label: cleanLabel, defaultLabel: cleanLabel, isCustom: true })
    );
  };

  const handleSocialLabelInput = (value: string, commit = false) => {
    setNewSocialLabel(value);
    const trimmed = value.trim();
    labelEditedRef.current = Boolean(trimmed) && !isGenericPlatformLabel(trimmed, editModelModal.name);

    if (!trimmed || isGenericPlatformLabel(trimmed, editModelModal.name)) {
      setDraftPlatform(null);
      return;
    }

    const existing = findPlatformByText(trimmed, mergePlatformOptions(savedCustomPlatforms, socialLinks));
    if (existing && existing.id !== 'custom') {
      setDraftPlatform(null);
      setNewSocialPlatform(existing.id);
      return;
    }

    if (
      (!platformLockedRef.current || newSocialPlatform === 'custom' || newSocialPlatform === 'website' || !BUILT_IN_PLATFORMS.some((b) => b.id === newSocialPlatform)) &&
      trimmed.length >= 2
    ) {
      const pid = slugifyPlatformId(trimmed);
      const display = formatPlatformDisplayName(trimmed);
      const option: PlatformMeta = { id: pid, label: display, defaultLabel: display, isCustom: true };
      setDraftPlatform(option);
      setNewSocialPlatform(pid);
      if (commit) {
        persistIfCustomPlatform(pid, display);
        setDraftPlatform(null);
      }
    }
  };

  const handleSocialUrlInput = (value: string, immediate = false) => {
    setNewSocialUrl(value);
    latestUrlRef.current = value;
    const urlInfo = parseWebsiteUrl(value);
    if (!urlInfo) return;

    if (urlInfo.matchedBuiltIn) {
      if (!platformLockedRef.current || newSocialPlatform === 'custom' || newSocialPlatform === 'website') {
        setDraftPlatform(null);
        setNewSocialPlatform(urlInfo.matchedBuiltIn.id);
      }
      if (!labelEditedRef.current || isGenericPlatformLabel(newSocialLabel, editModelModal.name)) {
        setNewSocialLabel(urlInfo.matchedBuiltIn.defaultLabel);
      }
    } else {
      if (!platformLockedRef.current || newSocialPlatform === 'custom' || newSocialPlatform === 'website') {
        const existing = findPlatformByText(urlInfo.platformId, mergePlatformOptions(savedCustomPlatforms, socialLinks));
        if (existing) {
          setDraftPlatform(null);
          setNewSocialPlatform(existing.id);
        } else {
          const option: PlatformMeta = {
            id: urlInfo.platformId,
            label: urlInfo.brandName,
            defaultLabel: urlInfo.brandName,
            isCustom: true,
          };
          setDraftPlatform(option);
          setNewSocialPlatform(urlInfo.platformId);
          if (immediate) {
            persistIfCustomPlatform(option.id, option.label);
            setDraftPlatform(null);
          }
        }
      }
      if (!labelEditedRef.current || isGenericPlatformLabel(newSocialLabel, editModelModal.name)) {
        setNewSocialLabel(urlInfo.brandName);
      }
    }

    if (!newSocialIcon.trim() || isAutoFaviconUrl(newSocialIcon)) {
      setNewSocialIcon(urlInfo.instantFaviconUrl);
    }

    if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
    const runFetch = async () => {
      setIsFetchingIcon(true);
      try {
        const meta = await fetchWebsiteIconMetadata(urlInfo.normalizedUrl);
        if (meta && latestUrlRef.current.trim() === value.trim()) {
          setNewSocialIcon((prev) => (!prev.trim() || isAutoFaviconUrl(prev) ? meta.iconUrl : prev));
        }
      } finally {
        setIsFetchingIcon(false);
      }
    };

    if (immediate) {
      runFetch();
    } else {
      urlTimerRef.current = setTimeout(runFetch, 400);
    }
  };

  const resetSocialInputs = () => {
    setEditingSocialId(null);
    setNewSocialPlatform('custom');
    setNewSocialLabel('Official Hub');
    setNewSocialUrl('');
    setNewSocialIcon('');
    setDraftPlatform(null);
    platformLockedRef.current = false;
    labelEditedRef.current = false;
    latestUrlRef.current = '';
  };

  const handleAddOrUpdateSocial = () => {
    if (!newSocialUrl.trim()) return;
    const cleanUrl = newSocialUrl.trim().startsWith('http') ? newSocialUrl.trim() : `https://${newSocialUrl.trim()}`;
    const urlInfo = parseWebsiteUrl(cleanUrl);
    const resolvedPlatform =
      newSocialPlatform === 'custom' && !isGenericPlatformLabel(newSocialLabel, editModelModal.name)
        ? slugifyPlatformId(newSocialLabel)
        : newSocialPlatform;

    if (resolvedPlatform !== 'custom' && !BUILT_IN_PLATFORMS.some((b) => b.id === resolvedPlatform)) {
      persistIfCustomPlatform(resolvedPlatform, newSocialLabel.trim() || resolvedPlatform);
    }

    const resolvedIcon = newSocialIcon.trim() || urlInfo?.instantFaviconUrl || '';

    if (editingSocialId) {
      setSocialLinks((prev) =>
        prev.map((s) =>
          s.id === editingSocialId
            ? {
                ...s,
                platform: resolvedPlatform,
                label: newSocialLabel.trim() || 'Link',
                url: cleanUrl,
                customIcon: resolvedIcon,
              }
            : s
        )
      );
    } else {
      setSocialLinks((prev) => [
        ...prev,
        {
          id: `soc-${editModelModal.id}-${Date.now()}`,
          actorsRecId: editModelModal.id,
          platform: resolvedPlatform,
          label: newSocialLabel.trim() || 'Link',
          url: cleanUrl,
          customIcon: resolvedIcon,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    resetSocialInputs();
  };

  const handleStartEditSocial = (sl: SocialLink) => {
    setEditingSocialId(sl.id);
    setNewSocialPlatform(sl.platform || 'custom');
    setNewSocialLabel(sl.label || '');
    setNewSocialUrl(sl.url || '');
    setNewSocialIcon(sl.customIcon || '');
    latestUrlRef.current = sl.url || '';
    labelEditedRef.current = Boolean(sl.label);
    platformLockedRef.current = BUILT_IN_PLATFORMS.some(
      (b) => b.id === sl.platform && b.id !== 'custom' && b.id !== 'website'
    );
    if (!sl.customIcon && sl.url) {
      handleSocialUrlInput(sl.url, true);
    }
  };

  const handleRemoveSocial = (id: string) => {
    if (editingSocialId === id) resetSocialInputs();
    setSocialLinks(socialLinks.filter((s) => s.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameMatches.duplicates.length > 0 && !confirmDuplicateSave) {
      setDuplicateError(
        `Duplicate model "${nameMatches.duplicates[0].model.name}" already exists. Tick the confirmation box below to save anyway.`
      );
      return;
    }
    setDuplicateError(null);

    let finalSocials = [...socialLinks];
    if (newSocialUrl.trim()) {
      const cleanUrl = newSocialUrl.trim().startsWith('http') ? newSocialUrl.trim() : `https://${newSocialUrl.trim()}`;
      const urlInfo = parseWebsiteUrl(cleanUrl);
      const resolvedPlatform =
        newSocialPlatform === 'custom' && !isGenericPlatformLabel(newSocialLabel, editModelModal.name)
          ? slugifyPlatformId(newSocialLabel)
          : newSocialPlatform;
      if (resolvedPlatform !== 'custom' && !BUILT_IN_PLATFORMS.some((b) => b.id === resolvedPlatform)) {
        persistIfCustomPlatform(resolvedPlatform, newSocialLabel.trim() || resolvedPlatform);
      }
      const resolvedIcon = newSocialIcon.trim() || urlInfo?.instantFaviconUrl || '';

      if (editingSocialId) {
        finalSocials = finalSocials.map((s) =>
          s.id === editingSocialId
            ? { ...s, platform: resolvedPlatform, label: newSocialLabel.trim() || 'Official Link', url: cleanUrl, customIcon: resolvedIcon }
            : s
        );
      } else {
        finalSocials.push({
          id: `soc-${editModelModal.id}-${Date.now()}`,
          actorsRecId: editModelModal.id,
          platform: resolvedPlatform,
          label: newSocialLabel.trim() || 'Official Link',
          url: cleanUrl,
          customIcon: resolvedIcon,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // 1. Save social links directly to database
    await saveModelSocialLinksToDb(editModelModal.id, finalSocials);

    // 2. Update model in state & database
    await updateModel(editModelModal.id, {
      name: formData.name,
      role: formData.role,
      birthYear: Number(formData.birthYear) || null,
      nationality: formData.nationality,
      studioId: formData.studioId || null,
      avatarUrl: formData.avatarUrl,
      bannerUrl: formData.bannerUrl,
      bio: formData.bio,
      socialLinks: finalSocials,
    });

    closeEditModel();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={closeEditModel} />

      <div className="relative z-10 w-full max-w-xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl shadow-black/80 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Sparkles className="w-4 h-4" />
            </span>
            <h2 className="font-bold text-base text-zinc-100">
              Edit Performer Profile
            </h2>
          </div>
          <button
            onClick={closeEditModel}
            className="p-1.5 rounded-full bg-zinc-800 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Performer Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border text-zinc-100 text-sm outline-none transition-colors ${
                  nameMatches.duplicates.length > 0
                    ? 'border-rose-500/70 focus:border-rose-400'
                    : nameMatches.similar.length > 0
                    ? 'border-amber-500/60 focus:border-amber-400'
                    : 'border-zinc-800 focus:border-emerald-500'
                }`}
                placeholder="e.g. Melanie Marie"
              />

              {duplicateError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{duplicateError}</span>
                </div>
              )}

              {nameMatches.duplicates.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2">
                  <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>Duplicate model name exists: {nameMatches.duplicates.map((d) => d.model.name).join(', ')}</span>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-rose-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmDuplicateSave}
                      onChange={(e) => {
                        setConfirmDuplicateSave(e.target.checked);
                        if (e.target.checked) setDuplicateError(null);
                      }}
                      className="rounded border-rose-500/50 bg-zinc-950 text-rose-500"
                    />
                    <span>Confirm: Save duplicate name anyway</span>
                  </label>
                </div>
              )}

              {nameMatches.similar.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Similar model name(s) in catalog:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {nameMatches.similar.slice(0, 5).map(({ model: m, similarity }) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-950/90 border border-amber-500/30 text-[11px] text-zinc-200"
                      >
                        <span>{m.name}</span>
                        <span className="text-amber-300 font-mono text-[10px]">{similarity}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Role */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Role / Profession *
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-sm focus:border-emerald-500 outline-none transition-colors"
              >
                <option value="Actress">Actress</option>
                <option value="Actor">Actor</option>
                <option value="Model">Model</option>
                <option value="Creator">Content Creator</option>
              </select>
            </div>

            {/* Birth Year */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Birth Year
              </label>
              <input
                type="number"
                min="1940"
                max="2026"
                value={formData.birthYear}
                onChange={(e) => setFormData({ ...formData, birthYear: parseInt(e.target.value) || 2000 })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-sm focus:border-emerald-500 outline-none transition-colors"
              />
            </div>

            {/* Nationality */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Nationality & Flag
              </label>
              <CountrySelect
                value={formData.nationality}
                onChange={(val) => setFormData({ ...formData, nationality: val })}
                placeholder="Select country..."
              />
            </div>

            {/* Studio */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Affiliated Studio
              </label>
              <select
                value={formData.studioId}
                onChange={(e) => setFormData({ ...formData, studioId: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-sm focus:border-emerald-500 outline-none transition-colors"
              >
                <option value="">None / Independent</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Avatar URL */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-zinc-400">
                  Avatar Image URL
                </label>
                <button
                  type="button"
                  onClick={() => avatarFileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {uploadingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploadingAvatar ? 'Uploading...' : 'Upload Image to Project Folder'}</span>
                </button>
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.avatarUrl}
                  onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-sm focus:border-emerald-500 outline-none transition-colors"
                  placeholder="https://... or /uploads/..."
                />
                {formData.avatarUrl && (
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-700 flex-shrink-0">
                    <img src={resolveMediaUrl(formData.avatarUrl)} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            </div>

            {/* Bio */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Bio & Background
              </label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-sm focus:border-emerald-500 outline-none transition-colors resize-none"
                placeholder="Performer biography and awards..."
              />
            </div>

            {/* Social Media & Official Links */}
            <div className="sm:col-span-2 pt-2 border-t border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Social Media & Official Links ({socialLinks.length})</span>
                </label>
              </div>

              {/* Existing links list */}
              {socialLinks.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {socialLinks.map((sl) => {
                    const hasImg = isImageIconValue(sl.customIcon);
                    const urlFallback = sl.url ? parseWebsiteUrl(sl.url)?.instantFaviconUrl : '';
                    const thumbSrc = hasImg ? resolveMediaUrl(sl.customIcon) : urlFallback;

                    return (
                      <div
                        key={sl.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-950 border text-xs ${
                          editingSocialId === sl.id ? 'border-amber-500/60' : 'border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate min-w-0">
                          {thumbSrc && (
                            <img
                              src={thumbSrc}
                              alt={sl.label}
                              className="w-4 h-4 rounded-sm object-contain shrink-0"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                          <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-bold text-amber-400 uppercase shrink-0">
                            {sl.platform}
                          </span>
                          <span className="font-semibold text-zinc-200 shrink-0">{sl.label}</span>
                          <span className="text-zinc-500 font-mono truncate text-[11px]">{sl.url}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditSocial(sl)}
                            className="p-1 text-zinc-400 hover:text-amber-400 transition-colors"
                            title="Edit link"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSocial(sl.id)}
                            className="p-1 text-zinc-500 hover:text-rose-400 transition-colors"
                            title="Remove link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add / Edit Link Inputs */}
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 space-y-2">
                {editingSocialId && (
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-semibold">
                    <span>Editing existing link</span>
                    <button
                      type="button"
                      onClick={resetSocialInputs}
                      className="text-zinc-400 hover:text-zinc-200 underline"
                    >
                      Cancel Edit
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-zinc-400 block mb-1">Platform Type</label>
                    <select
                      value={newSocialPlatform}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSocialPlatform(val);
                        setDraftPlatform(null);
                        platformLockedRef.current = BUILT_IN_PLATFORMS.some(
                          (b) => b.id === val && b.id !== 'custom' && b.id !== 'website'
                        );
                        const opt = allPlatformOptions.find((o) => o.id === val);
                        if (opt && !labelEditedRef.current) {
                          setNewSocialLabel(opt.defaultLabel);
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:border-amber-500 outline-none"
                    >
                      {allPlatformOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.isCustom ? `${opt.label} (Auto)` : opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-zinc-400 block mb-1">Pill Label</label>
                    <input
                      type="text"
                      value={newSocialLabel}
                      onChange={(e) => handleSocialLabelInput(e.target.value, false)}
                      onBlur={(e) => handleSocialLabelInput(e.target.value, true)}
                      placeholder="e.g. Threads, Official Page"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:border-amber-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-zinc-400 block mb-1">Destination URL</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newSocialUrl}
                        onChange={(e) => handleSocialUrlInput(e.target.value, false)}
                        onBlur={(e) => handleSocialUrlInput(e.target.value, true)}
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:border-amber-500 outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddOrUpdateSocial}
                        disabled={!newSocialUrl.trim()}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0"
                        title={editingSocialId ? 'Update link in list' : 'Add link to list'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{editingSocialId ? 'Update' : 'Add'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Auto Website Icon Preview / Override */}
                <div className="flex items-center gap-2 pt-1">
                  {newSocialIcon && (
                    <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 overflow-hidden">
                      {isImageIconValue(newSocialIcon) ? (
                        <img
                          src={resolveMediaUrl(newSocialIcon)}
                          alt="Website icon"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs">{newSocialIcon}</span>
                      )}
                    </div>
                  )}
                  <input
                    type="text"
                    value={newSocialIcon}
                    onChange={(e) => setNewSocialIcon(e.target.value)}
                    placeholder="Auto-fetched website icon URL (or custom icon URL)"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 focus:border-amber-500 outline-none font-mono"
                  />
                  {parseWebsiteUrl(newSocialUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewSocialIcon('');
                        handleSocialUrlInput(newSocialUrl, true);
                      }}
                      disabled={isFetchingIcon}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-400 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                      title="Auto-get icon from website"
                    >
                      {isFetchingIcon ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
                      <span>Auto Icon</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeEditModel}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02]"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
