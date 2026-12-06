import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Globe,
  Instagram,
  Twitter,
  Edit3,
  Plus,
  Trash2,
  X,
  Check,
  Sparkles,
  ExternalLink,
  Flame,
  CheckCircle2,
  Database,
  Youtube,
  Music,
  Heart,
  Tv,
  MessageSquare,
  Send,
  Facebook,
  Link as LinkIcon,
  ChevronUp,
  ChevronDown,
  Upload,
  SlidersHorizontal,
  Loader2,
  Wand2
} from 'lucide-react';
import { Model, SocialLink } from '../types';
import { useApp } from '../context/AppContext';
import { saveModelSocialLinksToDb } from '../lib/api';
import { resolveMediaUrl, pickLocalFileViaNativeDialog, readFileAsDataUrl } from '../utils/helpers';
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

interface ModelSocialLinksBarProps {
  model: Model;
  className?: string;
}

const ICON_MAP: Record<string, React.ElementType> = {
  custom: LinkIcon,
  instagram: Instagram,
  twitter: Twitter,
  onlyfans: Flame,
  fansly: Sparkles,
  tiktok: Music,
  youtube: Youtube,
  patreon: Heart,
  twitch: Tv,
  reddit: MessageSquare,
  discord: MessageSquare,
  telegram: Send,
  facebook: Facebook,
  website: Globe,
};

export const PLATFORM_OPTIONS = BUILT_IN_PLATFORMS.map((p) => ({
  ...p,
  icon: ICON_MAP[p.id] || LinkIcon,
}));

export const PRESET_CUSTOM_LOGOS = [
  { icon: '👑', label: 'VIP Crown' },
  { icon: '⭐', label: 'Star' },
  { icon: '💎', label: 'Diamond' },
  { icon: '🎬', label: 'Cinema' },
  { icon: '🌐', label: 'Official Web' },
  { icon: '🔥', label: 'Hot / Flame' },
  { icon: '📸', label: 'Studio' },
  { icon: '⚡', label: 'Lightning' },
  { icon: '🛡️', label: 'Verified' },
  { icon: '🎵', label: 'Music' },
  { icon: '✨', label: 'Sparkle' },
];

interface SocialPillIconProps {
  customIcon?: string;
  linkUrl?: string;
  platform: string;
  label: string;
  FallbackIcon: React.ElementType;
  fallbackColorClass: string;
}

const SocialPillIcon: React.FC<SocialPillIconProps> = ({
  customIcon,
  linkUrl,
  platform,
  label,
  FallbackIcon,
  fallbackColorClass,
}) => {
  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'failed'>('primary');

  useEffect(() => {
    setImgStage('primary');
  }, [customIcon, linkUrl]);

  const isBuiltinSocial = BUILT_IN_PLATFORMS.some(
    (b) => b.id !== 'custom' && b.id !== 'website' && b.id === platform
  );
  const urlInfo = linkUrl ? parseWebsiteUrl(linkUrl) : null;

  // Determine image source: explicit customIcon image, or auto-site-favicon for custom/website links
  const explicitIsImage = isImageIconValue(customIcon);
  const autoSiteSrc = !customIcon && !isBuiltinSocial && urlInfo ? urlInfo.instantFaviconUrl : '';

  const primarySrc = explicitIsImage ? resolveMediaUrl(customIcon) : autoSiteSrc;
  const fallbackSrc = urlInfo?.fallbackFaviconUrl || '';

  if (primarySrc && imgStage !== 'failed') {
    const activeSrc = imgStage === 'fallback' && fallbackSrc && fallbackSrc !== primarySrc ? fallbackSrc : primarySrc;
    return (
      <img
        src={activeSrc}
        alt={label}
        className="w-3.5 h-3.5 object-contain rounded-sm flex-shrink-0"
        onError={() => {
          if (imgStage === 'primary' && fallbackSrc && fallbackSrc !== primarySrc) {
            setImgStage('fallback');
          } else {
            setImgStage('failed');
          }
        }}
      />
    );
  }

  if (customIcon && customIcon.trim().length <= 4 && !explicitIsImage) {
    return <span className="text-xs leading-none flex-shrink-0">{customIcon}</span>;
  }

  return <FallbackIcon className={`w-3.5 h-3.5 ${fallbackColorClass} flex-shrink-0 transition-transform`} />;
};

export const ModelSocialLinksBar: React.FC<ModelSocialLinksBarProps> = ({ model, className = '' }) => {
  const { updateModel } = useApp();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [savedSuccessMsg, setSavedSuccessMsg] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const links: SocialLink[] = model.socialLinks || [];

  // Dynamic platform registry state (built-in + saved custom + existing model links + live draft)
  const [savedCustomPlatforms, setSavedCustomPlatforms] = useState<PlatformMeta[]>(() =>
    loadSavedCustomPlatforms()
  );
  const [draftAddPlatform, setDraftAddPlatform] = useState<PlatformMeta | null>(null);
  const [draftRowPlatforms, setDraftRowPlatforms] = useState<Record<string, PlatformMeta | null>>({});

  // Local state for editing modal
  const [editableLinks, setEditableLinks] = useState<SocialLink[]>([]);
  const [newPlatform, setNewPlatform] = useState<string>('custom');
  const [customPlatformName, setCustomPlatformName] = useState<string>('');
  const [newLabel, setNewLabel] = useState<string>('Official Hub');
  const [newUrl, setNewUrl] = useState<string>('');
  const [newCustomIcon, setNewCustomIcon] = useState<string>('');
  const [isFetchingNewIcon, setIsFetchingNewIcon] = useState<boolean>(false);
  const [fetchingRowIcons, setFetchingRowIcons] = useState<Record<string, boolean>>({});

  // Tracking refs for smart auto-platform & auto-icon behavior without overwriting explicit user choices
  const platformLockedByUserRef = useRef<boolean>(false);
  const labelEditedByUserRef = useRef<boolean>(false);
  const iconManualRef = useRef<boolean>(false);
  const newUrlFetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const newUrlLatestRef = useRef<string>('');

  const rowManualIconRef = useRef<Record<string, boolean>>({});
  const rowAutoPlatformRef = useRef<Record<string, boolean>>({});
  const rowFetchTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const rowLatestUrlsRef = useRef<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editRowFileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const allPlatformOptions = useMemo(() => {
    const activeDrafts: PlatformMeta[] = [];
    if (draftAddPlatform) activeDrafts.push(draftAddPlatform);
    Object.keys(draftRowPlatforms).forEach((key) => {
      const d = draftRowPlatforms[key];
      if (d) activeDrafts.push(d);
    });

    let merged = mergePlatformOptions(savedCustomPlatforms, editableLinks);
    for (const draft of activeDrafts) {
      merged = mergePlatformOptions(merged, [], draft);
    }
    return merged;
  }, [savedCustomPlatforms, editableLinks, draftAddPlatform, draftRowPlatforms]);

  // Sync state whenever model.socialLinks changes
  useEffect(() => {
    if (model?.socialLinks) {
      setEditableLinks(JSON.parse(JSON.stringify(model.socialLinks)));
    }
  }, [model?.socialLinks]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (newUrlFetchTimerRef.current) clearTimeout(newUrlFetchTimerRef.current);
      Object.keys(rowFetchTimersRef.current).forEach((key) => {
        clearTimeout(rowFetchTimersRef.current[key]);
      });
    };
  }, []);

  const persistPlatformIfCustom = (id: string, label: string) => {
    const cleanId = slugifyPlatformId(id || label);
    const cleanLabel = formatPlatformDisplayName(label || id);
    if (!cleanId || cleanId === 'custom' || cleanId === 'website') return;
    if (BUILT_IN_PLATFORMS.some((b) => b.id.toLowerCase() === cleanId.toLowerCase())) return;
    if (isGenericPlatformLabel(cleanLabel, model.name)) return;

    const updated = saveCustomPlatformOption({
      id: cleanId,
      label: cleanLabel,
      defaultLabel: cleanLabel,
      isCustom: true,
    });
    setSavedCustomPlatforms(updated);
  };

  const resetNewLinkForm = () => {
    setNewPlatform('custom');
    setCustomPlatformName('');
    setNewLabel('Official Hub');
    setNewUrl('');
    setNewCustomIcon('');
    setDraftAddPlatform(null);
    setIsFetchingNewIcon(false);
    platformLockedByUserRef.current = false;
    labelEditedByUserRef.current = false;
    iconManualRef.current = false;
    newUrlLatestRef.current = '';
  };

  // Sync state whenever modal opens
  const openModal = () => {
    const currentLinks: SocialLink[] = model.socialLinks
      ? JSON.parse(JSON.stringify(model.socialLinks))
      : [];
    setEditableLinks(currentLinks);
    setSavedCustomPlatforms(loadSavedCustomPlatforms());
    setDraftRowPlatforms({});
    rowManualIconRef.current = {};
    rowAutoPlatformRef.current = {};
    rowLatestUrlsRef.current = {};
    currentLinks.forEach((l) => {
      rowLatestUrlsRef.current[l.id] = l.url || '';
      if (l.customIcon && !isAutoFaviconUrl(l.customIcon)) {
        rowManualIconRef.current[l.id] = true;
      }
      if (!BUILT_IN_PLATFORMS.some((b) => b.id === l.platform) || l.platform === 'custom' || l.platform === 'website') {
        rowAutoPlatformRef.current[l.id] = true;
      }
    });
    resetNewLinkForm();
    setConfirmClearAll(false);
    setIsEditModalOpen(true);
  };

  // 1-Click quick remove directly from the main bar when in manage mode
  const handleQuickRemove = async (linkId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updatedLinks = links.filter((l) => l.id !== linkId);
    setEditableLinks(updatedLinks);
    await saveModelSocialLinksToDb(model.id, updatedLinks);
    await updateModel(model.id, { socialLinks: updatedLinks });
  };

  // Trigger website icon fetch for Add New Link
  const triggerNewUrlIconFetch = async (rawUrl: string, force = false) => {
    const urlInfo = parseWebsiteUrl(rawUrl);
    if (!urlInfo) return;

    if (!force && iconManualRef.current && newCustomIcon.trim() && !isAutoFaviconUrl(newCustomIcon)) {
      return;
    }

    // Immediate instant favicon preview
    setNewCustomIcon((prev) => {
      if (!force && iconManualRef.current && prev.trim() && !isAutoFaviconUrl(prev)) return prev;
      return urlInfo.instantFaviconUrl;
    });

    setIsFetchingNewIcon(true);
    try {
      const meta = await fetchWebsiteIconMetadata(urlInfo.normalizedUrl);
      if (meta && newUrlLatestRef.current.trim() === rawUrl.trim()) {
        setNewCustomIcon((prev) => {
          if (!force && iconManualRef.current && prev.trim() && !isAutoFaviconUrl(prev)) return prev;
          return meta.iconUrl;
        });
      }
    } finally {
      setIsFetchingNewIcon(false);
    }
  };

  // Trigger website icon fetch for Edit Row
  const triggerRowIconFetch = async (rowId: string, rawUrl: string, force = false) => {
    const urlInfo = parseWebsiteUrl(rawUrl);
    if (!urlInfo) return;

    if (!force && rowManualIconRef.current[rowId]) {
      return;
    }

    // Immediate instant favicon preview
    setEditableLinks((prev) =>
      prev.map((l) => {
        if (l.id !== rowId) return l;
        if (!force && rowManualIconRef.current[rowId] && l.customIcon && !isAutoFaviconUrl(l.customIcon)) {
          return l;
        }
        return { ...l, customIcon: urlInfo.instantFaviconUrl };
      })
    );

    setFetchingRowIcons((prev) => ({ ...prev, [rowId]: true }));
    try {
      const meta = await fetchWebsiteIconMetadata(urlInfo.normalizedUrl);
      if (meta && (rowLatestUrlsRef.current[rowId] || '').trim() === rawUrl.trim()) {
        setEditableLinks((prev) =>
          prev.map((l) => {
            if (l.id !== rowId) return l;
            if (!force && rowManualIconRef.current[rowId] && l.customIcon && !isAutoFaviconUrl(l.customIcon)) {
              return l;
            }
            return { ...l, customIcon: meta.iconUrl };
          })
        );
      }
    } finally {
      setFetchingRowIcons((prev) => ({ ...prev, [rowId]: false }));
    }
  };

  // Handle Pill Label change in Add New Link (Auto-adds missing Platform Type!)
  const handleNewLabelChange = (value: string, commitToStorage = false) => {
    setNewLabel(value);
    const trimmed = value.trim();
    labelEditedByUserRef.current = Boolean(trimmed) && !isGenericPlatformLabel(trimmed, model.name);

    if (!trimmed || isGenericPlatformLabel(trimmed, model.name)) {
      setDraftAddPlatform(null);
      return;
    }

    // 1. Check if label matches an existing built-in or saved platform
    const existingMatch = findPlatformByText(trimmed, mergePlatformOptions(savedCustomPlatforms, editableLinks));
    if (existingMatch && existingMatch.id !== 'custom') {
      setDraftAddPlatform(null);
      setNewPlatform(existingMatch.id);
      return;
    }

    // 2. If not in Platform Type list and user hasn't locked a specific built-in platform, auto-add & select!
    const shouldAutoAssign =
      !platformLockedByUserRef.current ||
      newPlatform === 'custom' ||
      newPlatform === 'website' ||
      !BUILT_IN_PLATFORMS.some((b) => b.id === newPlatform);

    if (shouldAutoAssign && trimmed.length >= 2) {
      const pid = slugifyPlatformId(trimmed);
      const display = formatPlatformDisplayName(trimmed);
      const option: PlatformMeta = {
        id: pid,
        label: display,
        defaultLabel: display,
        isCustom: true,
      };
      setDraftAddPlatform(option);
      setNewPlatform(pid);

      if (commitToStorage) {
        persistPlatformIfCustom(pid, display);
        setDraftAddPlatform(null);
      }
    }
  };

  // Handle Destination URL change in Add New Link (Auto-detect platform, auto-add custom platform, auto-fetch icon)
  const handleNewUrlChange = (value: string, immediateFetch = false) => {
    setNewUrl(value);
    newUrlLatestRef.current = value;

    const urlInfo = parseWebsiteUrl(value);
    if (!urlInfo) return;

    // Auto-detect or auto-add Platform Type from website URL
    if (urlInfo.matchedBuiltIn) {
      if (!platformLockedByUserRef.current || newPlatform === 'custom' || newPlatform === 'website') {
        setDraftAddPlatform(null);
        setNewPlatform(urlInfo.matchedBuiltIn.id);
      }
      if (!labelEditedByUserRef.current || isGenericPlatformLabel(newLabel, model.name)) {
        setNewLabel(urlInfo.matchedBuiltIn.defaultLabel);
      }
    } else {
      const shouldAutoPlatform =
        !platformLockedByUserRef.current ||
        newPlatform === 'custom' ||
        newPlatform === 'website';

      if (shouldAutoPlatform) {
        const existing = findPlatformByText(
          urlInfo.platformId,
          mergePlatformOptions(savedCustomPlatforms, editableLinks)
        );
        if (existing) {
          setDraftAddPlatform(null);
          setNewPlatform(existing.id);
        } else {
          const option: PlatformMeta = {
            id: urlInfo.platformId,
            label: urlInfo.brandName,
            defaultLabel: urlInfo.brandName,
            isCustom: true,
          };
          setDraftAddPlatform(option);
          setNewPlatform(urlInfo.platformId);
          if (immediateFetch) {
            persistPlatformIfCustom(option.id, option.label);
            setDraftAddPlatform(null);
          }
        }
      }

      if (!labelEditedByUserRef.current || isGenericPlatformLabel(newLabel, model.name)) {
        setNewLabel(urlInfo.brandName);
      }
    }

    // Auto-fetch website icon (debounced while typing, immediate on blur)
    if (newUrlFetchTimerRef.current) clearTimeout(newUrlFetchTimerRef.current);
    if (immediateFetch) {
      triggerNewUrlIconFetch(value, false);
    } else {
      // Set instant Google favicon preview right away if icon isn't locked manually
      if (!iconManualRef.current || !newCustomIcon.trim() || isAutoFaviconUrl(newCustomIcon)) {
        setNewCustomIcon(urlInfo.instantFaviconUrl);
      }
      newUrlFetchTimerRef.current = setTimeout(() => {
        triggerNewUrlIconFetch(value, false);
      }, 400);
    }
  };

  // Explicit helper to add/commit current label into Platform Type dropdown
  const handlePromoteLabelToPlatform = () => {
    const trimmed = newLabel.trim();
    if (!trimmed || isGenericPlatformLabel(trimmed, model.name)) return;
    const pid = slugifyPlatformId(trimmed);
    const display = formatPlatformDisplayName(trimmed);
    persistPlatformIfCustom(pid, display);
    setDraftAddPlatform(null);
    setNewPlatform(pid);
    platformLockedByUserRef.current = false;
  };

  // Save changes (from modal) to AppContext and PostgreSQL
  const handleSaveLinks = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingDb(true);

    try {
      let allLinksToSave = [...editableLinks];

      // Persist any custom platforms from edited rows
      allLinksToSave.forEach((l) => {
        if (l.platform && !BUILT_IN_PLATFORMS.some((b) => b.id === l.platform)) {
          persistPlatformIfCustom(l.platform, l.label || l.platform);
        }
      });

      // Include pending new link if user typed a URL
      if (newUrl.trim()) {
        const cleanPendingUrl = newUrl.trim().startsWith('http') ? newUrl.trim() : `https://${newUrl.trim()}`;
        const targetPlatform =
          newPlatform === 'custom'
            ? customPlatformName.trim()
              ? slugifyPlatformId(customPlatformName)
              : !isGenericPlatformLabel(newLabel, model.name)
                ? slugifyPlatformId(newLabel)
                : 'custom'
            : newPlatform;

        if (targetPlatform !== 'custom' && !BUILT_IN_PLATFORMS.some((b) => b.id === targetPlatform)) {
          persistPlatformIfCustom(targetPlatform, customPlatformName.trim() || newLabel.trim() || targetPlatform);
        }

        const urlInfo = parseWebsiteUrl(cleanPendingUrl);
        const resolvedIcon = newCustomIcon.trim() || urlInfo?.instantFaviconUrl || '';

        const pendingLink: SocialLink = {
          id: `soc-${model.id}-${Date.now()}`,
          actorsRecId: model.id,
          platform: targetPlatform,
          label: newLabel.trim() || 'Official Link',
          url: cleanPendingUrl,
          customIcon: resolvedIcon,
          createdAt: new Date().toISOString(),
        };
        allLinksToSave.push(pendingLink);
        resetNewLinkForm();
      }

      const formattedLinks: SocialLink[] = allLinksToSave
        .filter((l) => l && l.url && String(l.url).trim().length > 0)
        .map((l, idx) => {
          const rawUrl = String(l.url).trim();
          const cleanUrl = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
          const linkId = l.id && !l.id.startsWith('temp-') ? l.id : `soc-${model.id}-${idx}-${Date.now()}`;
          return {
            id: linkId,
            recId: linkId,
            actorsRecId: model.id,
            platform: l.platform || 'custom',
            label: (l.label ? String(l.label).trim() : '') || 'Official Link',
            url: cleanUrl,
            customIcon: l.customIcon ? String(l.customIcon).trim() : '',
            badgeColor: l.badgeColor || '',
            createdAt: l.createdAt || new Date().toISOString(),
          };
        });

      await saveModelSocialLinksToDb(model.id, formattedLinks);
      await updateModel(model.id, { socialLinks: formattedLinks });

      setEditableLinks(formattedLinks);
      setSavedSuccessMsg(true);
      setTimeout(() => {
        setSavedSuccessMsg(false);
        setIsEditModalOpen(false);
      }, 700);
    } catch (err: any) {
      console.error('Failed saving social links:', err);
      alert(`Could not save social links: ${err?.message || 'Database error'}`);
    } finally {
      setIsSavingDb(false);
    }
  };

  // Add new link to local list
  const handleAddLink = () => {
    if (!newLabel.trim() || !newUrl.trim()) return;
    const cleanUrl = newUrl.trim().startsWith('http') ? newUrl.trim() : `https://${newUrl.trim()}`;
    const targetPlatform =
      newPlatform === 'custom'
        ? customPlatformName.trim()
          ? slugifyPlatformId(customPlatformName)
          : !isGenericPlatformLabel(newLabel, model.name)
            ? slugifyPlatformId(newLabel)
            : 'custom'
        : newPlatform;

    if (targetPlatform !== 'custom' && !BUILT_IN_PLATFORMS.some((b) => b.id === targetPlatform)) {
      persistPlatformIfCustom(targetPlatform, customPlatformName.trim() || newLabel.trim() || targetPlatform);
    }

    const urlInfo = parseWebsiteUrl(cleanUrl);
    const resolvedIcon = newCustomIcon.trim() || urlInfo?.instantFaviconUrl || '';

    const newLink: SocialLink = {
      id: `soc-${model.id}-${Date.now()}`,
      actorsRecId: model.id,
      platform: targetPlatform,
      label: newLabel.trim(),
      url: cleanUrl,
      customIcon: resolvedIcon,
      createdAt: new Date().toISOString(),
    };

    setEditableLinks((prev) => [...prev, newLink]);
    resetNewLinkForm();
  };

  // Remove individual link in modal
  const handleRemoveLink = (id: string) => {
    setEditableLinks(editableLinks.filter((l) => l.id !== id));
  };

  // Clear / Remove ALL links in modal
  const handleClearAllLinks = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    setEditableLinks([]);
    setConfirmClearAll(false);
  };

  // Update specific field in editable link (supports auto-platform + auto-icon in Edit mode!)
  const handleLinkChange = (
    id: string,
    field: 'label' | 'url' | 'platform' | 'customIcon',
    value: string,
    commitCustomPlatform = false
  ) => {
    if (field === 'platform') {
      rowAutoPlatformRef.current[id] = value === 'custom' || value === 'website' || !BUILT_IN_PLATFORMS.some((b) => b.id === value);
      setDraftRowPlatforms((prev) => ({ ...prev, [id]: null }));
      setEditableLinks((prev) => prev.map((l) => (l.id === id ? { ...l, platform: value } : l)));
      return;
    }

    if (field === 'customIcon') {
      if (value.trim() === '') {
        rowManualIconRef.current[id] = false;
      } else if (!isAutoFaviconUrl(value)) {
        rowManualIconRef.current[id] = true;
      }
      setEditableLinks((prev) => prev.map((l) => (l.id === id ? { ...l, customIcon: value } : l)));
      return;
    }

    if (field === 'label') {
      const trimmed = value.trim();
      let nextPlatform: string | undefined;

      if (trimmed && !isGenericPlatformLabel(trimmed, model.name)) {
        const match = findPlatformByText(trimmed, mergePlatformOptions(savedCustomPlatforms, editableLinks));
        if (match && match.id !== 'custom') {
          nextPlatform = match.id;
          setDraftRowPlatforms((prev) => ({ ...prev, [id]: null }));
        } else if (trimmed.length >= 2) {
          const currentRow = editableLinks.find((l) => l.id === id);
          const canAutoPlatform =
            rowAutoPlatformRef.current[id] ||
            !currentRow?.platform ||
            currentRow.platform === 'custom' ||
            currentRow.platform === 'website' ||
            !BUILT_IN_PLATFORMS.some((b) => b.id === currentRow.platform);

          if (canAutoPlatform) {
            const pid = slugifyPlatformId(trimmed);
            const display = formatPlatformDisplayName(trimmed);
            nextPlatform = pid;
            rowAutoPlatformRef.current[id] = true;
            setDraftRowPlatforms((prev) => ({
              ...prev,
              [id]: { id: pid, label: display, defaultLabel: display, isCustom: true },
            }));
            if (commitCustomPlatform) {
              persistPlatformIfCustom(pid, display);
              setDraftRowPlatforms((prev) => ({ ...prev, [id]: null }));
            }
          }
        }
      }

      setEditableLinks((prev) =>
        prev.map((l) =>
          l.id === id ? { ...l, label: value, ...(nextPlatform ? { platform: nextPlatform } : {}) } : l
        )
      );
      return;
    }

    if (field === 'url') {
      rowLatestUrlsRef.current[id] = value;
      const urlInfo = parseWebsiteUrl(value);

      setEditableLinks((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l;
          const updated: SocialLink = { ...l, url: value };

          if (urlInfo) {
            if (urlInfo.matchedBuiltIn) {
              if (rowAutoPlatformRef.current[id] || l.platform === 'custom' || l.platform === 'website') {
                updated.platform = urlInfo.matchedBuiltIn.id;
              }
              if (isGenericPlatformLabel(l.label, model.name)) {
                updated.label = urlInfo.matchedBuiltIn.defaultLabel;
              }
            } else {
              if (rowAutoPlatformRef.current[id] || l.platform === 'custom' || l.platform === 'website') {
                const pid = urlInfo.platformId;
                updated.platform = pid;
                setDraftRowPlatforms((d) => ({
                  ...d,
                  [id]: { id: pid, label: urlInfo.brandName, defaultLabel: urlInfo.brandName, isCustom: true },
                }));
              }
              if (isGenericPlatformLabel(l.label, model.name)) {
                updated.label = urlInfo.brandName;
              }
            }

            // Instant favicon preview if icon not manually locked
            if (!rowManualIconRef.current[id] || !l.customIcon || isAutoFaviconUrl(l.customIcon)) {
              updated.customIcon = urlInfo.instantFaviconUrl;
            }
          }
          return updated;
        })
      );

      if (urlInfo) {
        if (rowFetchTimersRef.current[id]) clearTimeout(rowFetchTimersRef.current[id]);
        if (commitCustomPlatform) {
          if (!urlInfo.matchedBuiltIn && rowAutoPlatformRef.current[id]) {
            persistPlatformIfCustom(urlInfo.platformId, urlInfo.brandName);
            setDraftRowPlatforms((prev) => ({ ...prev, [id]: null }));
          }
          triggerRowIconFetch(id, value, false);
        } else {
          rowFetchTimersRef.current[id] = setTimeout(() => {
            triggerRowIconFetch(id, value, false);
          }, 400);
        }
      }
    }
  };

  // Move link up or down in list
  const handleMoveLink = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= editableLinks.length) return;
    const updated = [...editableLinks];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setEditableLinks(updated);
  };

  // Browse local image for new link
  const handleBrowseNewLogo = async () => {
    try {
      const res = await pickLocalFileViaNativeDialog({
        type: 'image',
        title: 'Select Custom Logo / Icon Image',
      });
      if (res.success && res.filePath) {
        iconManualRef.current = true;
        setNewCustomIcon(res.filePath);
      } else {
        fileInputRef.current?.click();
      }
    } catch {
      fileInputRef.current?.click();
    }
  };

  // Browse local image for existing row
  const handleBrowseRowLogo = async (id: string) => {
    try {
      const res = await pickLocalFileViaNativeDialog({
        type: 'image',
        title: 'Select Custom Logo / Icon Image',
      });
      if (res.success && res.filePath) {
        rowManualIconRef.current[id] = true;
        handleLinkChange(id, 'customIcon', res.filePath);
      } else {
        editRowFileInputRefs.current[id]?.click();
      }
    } catch {
      editRowFileInputRefs.current[id]?.click();
    }
  };

  // Fallback file input change
  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>, rowId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (rowId) {
        rowManualIconRef.current[rowId] = true;
        handleLinkChange(rowId, 'customIcon', dataUrl);
      } else {
        iconManualRef.current = true;
        setNewCustomIcon(dataUrl);
      }
    } catch (err) {
      console.warn('File read error:', err);
    }
  };

  // Render individual pill badge with custom logo / auto website icon support
  const renderLinkPill = (link: SocialLink) => {
    const platform = (link.platform || 'custom').toLowerCase();

    let pillStyle = '';
    let fallbackIcon = LinkIcon;
    let fallbackColor = 'text-amber-400';

    switch (platform) {
      case 'instagram':
        pillStyle = 'bg-[#2a1223]/90 hover:bg-[#3d1732] border-[#e11d74]/50 hover:border-[#f43f8e] text-[#f43f8e] hover:text-[#fb71a3] shadow-pink-950/40';
        fallbackIcon = Instagram;
        fallbackColor = 'text-[#f43f8e] group-hover:rotate-6';
        break;
      case 'twitter':
      case 'x':
        pillStyle = 'bg-[#092135]/90 hover:bg-[#0e304d] border-[#0ea5e9]/50 hover:border-[#38bdf8] text-[#38bdf8] hover:text-[#7dd3fc] shadow-sky-950/40';
        fallbackIcon = Twitter;
        fallbackColor = 'text-[#38bdf8] group-hover:rotate-6';
        break;
      case 'onlyfans':
        pillStyle = 'bg-[#072433]/90 hover:bg-[#0c354b] border-[#06b6d4]/50 hover:border-[#22d3ee] text-[#22d3ee] hover:text-[#67e8f9] shadow-cyan-950/40';
        fallbackIcon = Flame;
        fallbackColor = 'text-[#22d3ee] group-hover:scale-110';
        break;
      case 'fansly':
        pillStyle = 'bg-[#131238]/90 hover:bg-[#1d1b54] border-[#6366f1]/50 hover:border-[#818cf8] text-[#818cf8] hover:text-[#a5b4fc] shadow-indigo-950/40';
        fallbackIcon = Sparkles;
        fallbackColor = 'text-[#818cf8] group-hover:rotate-12';
        break;
      case 'tiktok':
        pillStyle = 'bg-[#1f1624]/90 hover:bg-[#2d1f35] border-[#ff0050]/50 hover:border-[#ff437a] text-[#ff437a] hover:text-[#ff759f] shadow-rose-950/40';
        fallbackIcon = Music;
        fallbackColor = 'text-[#ff437a] group-hover:rotate-12';
        break;
      case 'youtube':
        pillStyle = 'bg-[#2e1010]/90 hover:bg-[#401616] border-[#ef4444]/50 hover:border-[#f87171] text-[#f87171] hover:text-[#fca5a5] shadow-red-950/40';
        fallbackIcon = Youtube;
        fallbackColor = 'text-[#f87171] group-hover:scale-110';
        break;
      case 'patreon':
        pillStyle = 'bg-[#2e150d]/90 hover:bg-[#421d12] border-[#f97316]/50 hover:border-[#fb923c] text-[#fb923c] hover:text-[#fdba74] shadow-orange-950/40';
        fallbackIcon = Heart;
        fallbackColor = 'text-[#fb923c] group-hover:scale-110';
        break;
      case 'twitch':
        pillStyle = 'bg-[#231138]/90 hover:bg-[#341852] border-[#a855f7]/50 hover:border-[#c084fc] text-[#c084fc] hover:text-[#e9d5ff] shadow-purple-950/40';
        fallbackIcon = Tv;
        fallbackColor = 'text-[#c084fc] group-hover:rotate-6';
        break;
      case 'reddit':
        pillStyle = 'bg-[#2d130a]/90 hover:bg-[#421c0e] border-[#ff4500]/50 hover:border-[#ff6a2e] text-[#ff6a2e] hover:text-[#ff986a] shadow-orange-950/40';
        fallbackIcon = MessageSquare;
        fallbackColor = 'text-[#ff6a2e] group-hover:scale-110';
        break;
      case 'discord':
        pillStyle = 'bg-[#171936]/90 hover:bg-[#20234a] border-[#5865f2]/50 hover:border-[#7983f5] text-[#7983f5] hover:text-[#a5acfc] shadow-indigo-950/40';
        fallbackIcon = MessageSquare;
        fallbackColor = 'text-[#7983f5] group-hover:rotate-6';
        break;
      case 'telegram':
        pillStyle = 'bg-[#0b2438]/90 hover:bg-[#0f3452] border-[#0088cc]/50 hover:border-[#33a3dc] text-[#33a3dc] hover:text-[#70c3ec] shadow-sky-950/40';
        fallbackIcon = Send;
        fallbackColor = 'text-[#33a3dc] group-hover:-translate-y-0.5 group-hover:translate-x-0.5';
        break;
      case 'facebook':
        pillStyle = 'bg-[#0d2038]/90 hover:bg-[#122e52] border-[#1877f2]/50 hover:border-[#4794f5] text-[#4794f5] hover:text-[#7bb4f8] shadow-blue-950/40';
        fallbackIcon = Facebook;
        fallbackColor = 'text-[#4794f5] group-hover:scale-110';
        break;
      case 'website':
        pillStyle = 'bg-[#072c1c]/90 hover:bg-[#0c3e28] border-[#10b981]/50 hover:border-[#34d399] text-[#34d399] hover:text-[#6ee7b7] shadow-emerald-950/40';
        fallbackIcon = Globe;
        fallbackColor = 'text-[#34d399] group-hover:rotate-12';
        break;
      default:
        pillStyle = 'bg-gradient-to-r from-[#2a1a08]/95 via-[#38220a]/95 to-[#2a1a08]/95 hover:from-[#3e270d] hover:to-[#4a2e0e] border-[#f59e0b]/50 hover:border-[#fbbf24] text-[#fbbf24] hover:text-[#fde68a] shadow-amber-950/50';
        fallbackIcon = LinkIcon;
        fallbackColor = 'text-[#fbbf24] group-hover:rotate-12';
        break;
    }

    return (
      <div key={link.id} className="relative group flex items-center">
        <a
          href={manageMode ? undefined : link.url}
          target={manageMode ? undefined : '_blank'}
          rel="noopener noreferrer"
          onClick={manageMode ? (e) => e.preventDefault() : undefined}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-sm group active:scale-95 ${
            manageMode ? 'cursor-default ring-1 ring-amber-500/30' : 'hover:scale-105 cursor-pointer'
          } ${pillStyle}`}
          title={manageMode ? `${link.label} (${link.url})` : `Open: ${link.label} • ${link.url}`}
        >
          <SocialPillIcon
            customIcon={link.customIcon}
            linkUrl={link.url}
            platform={platform}
            label={link.label}
            FallbackIcon={fallbackIcon}
            fallbackColorClass={fallbackColor}
          />
          <span className="truncate max-w-[140px] sm:max-w-[180px]">{link.label}</span>
          {!manageMode && (
            <ExternalLink className="w-2.5 h-2.5 opacity-40 group-hover:opacity-100 transition-opacity ml-0.5" />
          )}
        </a>

        {manageMode && (
          <button
            type="button"
            onClick={(e) => handleQuickRemove(link.id, e)}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95 z-10"
            title={`Remove ${link.label}`}
          >
            <X className="w-3 h-3 stroke-[3]" />
          </button>
        )}
      </div>
    );
  };

  const canPromoteNewLabel =
    Boolean(newLabel.trim()) &&
    !isGenericPlatformLabel(newLabel, model.name) &&
    !allPlatformOptions.some(
      (o) =>
        o.id.toLowerCase() === slugifyPlatformId(newLabel) ||
        o.label.toLowerCase() === newLabel.trim().toLowerCase()
    );

  return (
    <>
      {/* Hidden file input for logo uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileInputChange(e)}
        className="hidden"
      />

      {/* The Styled Social Media & Official Custom Logo Links Bar */}
      <div
        id={`model-social-bar-${model.id}`}
        className={`w-full p-3.5 sm:p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800/90 flex flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-xl shadow-black/40 backdrop-blur-md transition-all hover:border-zinc-700/80 ${className}`}
      >
        {/* Left Side: Website Logo & Title */}
        <div className="flex items-center gap-2.5 flex-shrink-0 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-400 p-0.5 shadow-md shadow-orange-500/20 flex items-center justify-center flex-shrink-0">
            <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center overflow-hidden">
              <img
                src="/favicon.svg"
                alt="Website Logo"
                className="w-4 h-4 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm md:text-base font-bold text-zinc-100 tracking-tight block">
                Social Media & Official Custom Logo Links
              </span>
              {links.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold">
                  {links.length} Connected
                </span>
              )}
            </div>
            <span className="text-[11px] text-zinc-500 font-mono flex items-center gap-1.5 mt-0.5 flex-wrap">
              <span>Linked Table:</span>
              <span className="text-amber-400/90 font-semibold">social_links</span>
              <span>•</span>
              <span className={links.length > 0 ? 'text-zinc-400' : 'text-zinc-600'}>
                {links.length > 0 ? `${links.length} Active Records` : 'No default links set'}
              </span>
            </span>
          </div>
        </div>

        {/* Right Side: Interactive Styled Badge Pills & Actions */}
        <div className="flex items-center gap-2 md:gap-2.5 flex-wrap">
          {links.length > 0 ? (
            links.map((link) => renderLinkPill(link))
          ) : (
            <div className="flex items-center gap-2 text-xs text-zinc-500 italic py-1 px-2.5 rounded-xl bg-zinc-950/60 border border-zinc-800/60">
              <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
              <span>No links added yet. Click &quot;Add Links&quot; to configure.</span>
            </div>
          )}

          {links.length > 0 && (
            <button
              type="button"
              onClick={() => setManageMode(!manageMode)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                manageMode
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm shadow-amber-950'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
              title={manageMode ? 'Exit Quick Remove Mode' : 'Toggle 1-Click Quick Remove Mode'}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{manageMode ? 'Done' : 'Quick Remove'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={openModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 hover:border-amber-500/50 text-amber-400 hover:text-amber-300 text-xs font-semibold transition-all shadow-sm ml-1 active:scale-95"
            title="Add, Update or Remove Social Media & Custom Logo Links"
          >
            {links.length === 0 ? (
              <>
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400 font-bold">+ Add Links</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Links</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Edit Links Interactive Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-400 p-0.5 shadow-md shadow-orange-500/20 flex items-center justify-center flex-shrink-0">
                  <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center overflow-hidden">
                    <img
                      src="/favicon.svg"
                      alt="Website Logo"
                      className="w-5 h-5 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-zinc-100 flex items-center gap-2 flex-wrap">
                    <span className="truncate">Manage Links: {model.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 text-[11px] font-mono">
                      {editableLinks.length} items
                    </span>
                  </h3>
                  <p className="text-[11px] sm:text-xs text-zinc-400 font-mono truncate">
                    Direct sync with <span className="text-amber-400 font-semibold">`social_links`</span> • Model ID: <span className="text-zinc-300">{model.id}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-2 rounded-xl bg-zinc-800/80 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Configured Links List (Edit Mode) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                  <span>Configured Links ({editableLinks.length})</span>
                  {editableLinks.length === 0 && (
                    <span className="text-zinc-500 font-normal lowercase">(no records)</span>
                  )}
                </label>

                {editableLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllLinks}
                    className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all ${
                      confirmClearAll
                        ? 'bg-rose-950 border-rose-500 text-rose-200 animate-pulse font-bold'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-rose-400 hover:border-rose-900'
                    }`}
                    title="Remove all links at once"
                  >
                    <Trash2 className="w-3 h-3 text-rose-400" />
                    <span>{confirmClearAll ? 'Confirm Remove All?' : 'Remove All'}</span>
                  </button>
                )}
              </div>

              {editableLinks.length === 0 ? (
                <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/40 border border-zinc-800/60 text-center space-y-2">
                  <p className="text-sm text-zinc-400 font-medium">No links configured for this performer.</p>
                  <p className="text-xs text-zinc-500">
                    Use the form below to add official social media channels, websites, or custom logo links.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {editableLinks.map((link, index) => {
                    const rowIsImage = isImageIconValue(link.customIcon);
                    const rowFetching = Boolean(fetchingRowIcons[link.id]);

                    return (
                      <div
                        key={link.id}
                        className="p-3 sm:p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/90 space-y-3 transition-colors hover:border-zinc-700/80"
                      >
                        <input
                          ref={(el) => {
                            editRowFileInputRefs.current[link.id] = el;
                          }}
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileInputChange(e, link.id)}
                          className="hidden"
                        />

                        {/* Row Top Header: Platform selector, Reorder & Remove Button */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <select
                              value={link.platform || 'custom'}
                              onChange={(e) => handleLinkChange(link.id, 'platform', e.target.value)}
                              className="max-w-full min-w-0 px-2.5 py-1 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-amber-400 font-semibold focus:outline-none focus:border-amber-500"
                            >
                              {allPlatformOptions.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.isCustom ? `${opt.label} (Custom)` : opt.label}
                                </option>
                              ))}
                              {link.platform &&
                                !allPlatformOptions.some((o) => o.id.toLowerCase() === link.platform.toLowerCase()) && (
                                  <option value={link.platform}>
                                    {formatPlatformDisplayName(link.platform)} (Custom)
                                  </option>
                                )}
                            </select>

                            <div className="flex items-center gap-0.5 bg-zinc-900 rounded-lg p-0.5 border border-zinc-800 shrink-0">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => handleMoveLink(index, 'up')}
                                className="p-1 rounded text-zinc-400 hover:text-zinc-200 disabled:opacity-20"
                                title="Move link up"
                              >
                                <ChevronUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={index === editableLinks.length - 1}
                                onClick={() => handleMoveLink(index, 'down')}
                                className="p-1 rounded text-zinc-400 hover:text-zinc-200 disabled:opacity-20"
                                title="Move link down"
                              >
                                <ChevronDown className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveLink(link.id)}
                            className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 rounded-lg hover:bg-rose-950/40 border border-transparent hover:border-rose-900/60 flex items-center gap-1 transition-all shrink-0"
                            title="Remove this link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>

                        {/* Row Fields: Label, URL, Custom Icon */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="min-w-0">
                            <label className="text-[10px] text-zinc-400 block mb-1 font-semibold uppercase tracking-wider">
                              Button / Pill Label
                            </label>
                            <input
                              type="text"
                              value={link.label}
                              onChange={(e) => handleLinkChange(link.id, 'label', e.target.value, false)}
                              onBlur={(e) => handleLinkChange(link.id, 'label', e.target.value, true)}
                              placeholder="e.g. Official Twitter, Threads, VIP Club"
                              className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/50"
                            />
                          </div>

                          <div className="min-w-0">
                            <label className="text-[10px] text-zinc-400 block mb-1 font-semibold uppercase tracking-wider">
                              Destination URL
                            </label>
                            <input
                              type="text"
                              value={link.url}
                              onChange={(e) => handleLinkChange(link.id, 'url', e.target.value, false)}
                              onBlur={(e) => handleLinkChange(link.id, 'url', e.target.value, true)}
                              placeholder="https://..."
                              className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/50 font-mono"
                            />
                          </div>

                          {/* Custom Logo / Icon URL with Auto-Fetch & Browse */}
                          <div className="sm:col-span-2 min-w-0">
                            <label className="text-[10px] text-zinc-400 flex items-center justify-between gap-2 mb-1 font-semibold uppercase tracking-wider">
                              <span>Official Custom Logo / Icon (Optional)</span>
                              <span className="text-[10px] text-zinc-500 font-normal lowercase hidden sm:inline">
                                auto website icon, image URL, file, or emoji
                              </span>
                            </label>
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              {link.customIcon && (
                                <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                  {rowIsImage ? (
                                    <img
                                      src={resolveMediaUrl(link.customIcon)}
                                      alt="Logo preview"
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <span className="text-sm">{link.customIcon}</span>
                                  )}
                                </div>
                              )}

                              <input
                                type="text"
                                value={link.customIcon || ''}
                                onChange={(e) => handleLinkChange(link.id, 'customIcon', e.target.value)}
                                placeholder="Auto-fetched website icon, URL, local path, or ⭐"
                                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/50 font-mono"
                              />

                              <div className="flex items-center gap-1.5 shrink-0">
                                {parseWebsiteUrl(link.url) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      rowManualIconRef.current[link.id] = false;
                                      triggerRowIconFetch(link.id, link.url, true);
                                    }}
                                    disabled={rowFetching}
                                    className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-400 text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                                    title="Auto-get icon from destination website"
                                  >
                                    {rowFetching ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Globe className="w-3 h-3" />
                                    )}
                                    <span>Auto Icon</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleBrowseRowLogo(link.id)}
                                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-400 text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                                  title="Browse image file from local PC"
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>Browse...</span>
                                </button>

                                {link.customIcon && (
                                  <button
                                    type="button"
                                    onClick={() => handleLinkChange(link.id, 'customIcon', '')}
                                    className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-300"
                                    title="Clear logo"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add New Link Section */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Add New Link Record</span>
                </span>
                <span className="text-[10px] text-zinc-500">
                  Auto-adds missing platform &amp; fetches website icon
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Platform Selection (Selector 1) */}
                <div className="min-w-0">
                  <label className="text-[10px] text-zinc-400 block mb-1 font-semibold uppercase tracking-wider">
                    Platform Type
                  </label>
                  <select
                    value={newPlatform}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPlatform(val);
                      setDraftAddPlatform(null);
                      const isBuiltInSocial = BUILT_IN_PLATFORMS.some(
                        (b) => b.id === val && b.id !== 'custom' && b.id !== 'website'
                      );
                      platformLockedByUserRef.current = isBuiltInSocial;
                      const opt = allPlatformOptions.find((o) => o.id === val);
                      if (opt && !labelEditedByUserRef.current) {
                        if (val === 'custom') {
                          setNewLabel(`${model.name} Official Hub`);
                        } else {
                          setNewLabel(opt.defaultLabel);
                        }
                      }
                    }}
                    className="w-full min-w-0 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  >
                    {allPlatformOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.isCustom ? `${opt.label} (Auto)` : opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pill Label (Selector 2) */}
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">
                      Pill Label
                    </label>
                    {canPromoteNewLabel && (
                      <button
                        type="button"
                        onClick={handlePromoteLabelToPlatform}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-0.5 cursor-pointer"
                        title="Add this label as a Platform Type"
                      >
                        <Wand2 className="w-2.5 h-2.5" />
                        <span>+ Platform</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => handleNewLabelChange(e.target.value, false)}
                    onBlur={(e) => handleNewLabelChange(e.target.value, true)}
                    placeholder="e.g. Threads, Kick, Official VIP Club"
                    className="w-full min-w-0 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                {/* Destination URL (Selector 3) */}
                <div className="min-w-0">
                  <label className="text-[10px] text-zinc-400 block mb-1 font-semibold uppercase tracking-wider">
                    Destination URL
                  </label>
                  <input
                    type="text"
                    value={newUrl}
                    onChange={(e) => handleNewUrlChange(e.target.value, false)}
                    onBlur={(e) => handleNewUrlChange(e.target.value, true)}
                    placeholder="https://..."
                    className="w-full min-w-0 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50 font-mono"
                  />
                </div>

                {/* Custom Platform Name if Custom */}
                {newPlatform === 'custom' && (
                  <div className="sm:col-span-3 min-w-0">
                    <label className="text-[10px] text-zinc-400 block mb-1 font-semibold uppercase tracking-wider">
                      Custom Category / Platform Tag
                    </label>
                    <input
                      type="text"
                      value={customPlatformName}
                      onChange={(e) => setCustomPlatformName(e.target.value)}
                      onBlur={() => {
                        if (customPlatformName.trim()) {
                          const pid = slugifyPlatformId(customPlatformName);
                          const display = formatPlatformDisplayName(customPlatformName);
                          persistPlatformIfCustom(pid, display);
                          setNewPlatform(pid);
                          if (isGenericPlatformLabel(newLabel, model.name)) {
                            setNewLabel(display);
                          }
                          setCustomPlatformName('');
                        }
                      }}
                      placeholder="e.g. Threads, Substack, Agency, Line, Snapchat, Fansite..."
                      className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                )}

                {/* Custom Logo / Icon URL for New Link */}
                <div className="sm:col-span-3 min-w-0">
                  <label className="text-[10px] text-zinc-400 flex items-center justify-between gap-2 mb-1 font-semibold uppercase tracking-wider">
                    <span>Official Custom Logo / Icon (Auto or Custom)</span>
                    <span className="text-[10px] text-zinc-500 lowercase hidden sm:inline">
                      auto from website, preset, or local image
                    </span>
                  </label>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    {newCustomIcon && (
                      <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {isImageIconValue(newCustomIcon) ? (
                          <img
                            src={resolveMediaUrl(newCustomIcon)}
                            alt="Logo preview"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-sm">{newCustomIcon}</span>
                        )}
                      </div>
                    )}

                    <input
                      type="text"
                      value={newCustomIcon}
                      onChange={(e) => {
                        const v = e.target.value;
                        iconManualRef.current = Boolean(v.trim()) && !isAutoFaviconUrl(v);
                        setNewCustomIcon(v);
                      }}
                      placeholder="Auto-fetched from URL, image path, or emoji..."
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500/50 font-mono"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      {parseWebsiteUrl(newUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            iconManualRef.current = false;
                            triggerNewUrlIconFetch(newUrl, true);
                          }}
                          disabled={isFetchingNewIcon}
                          className="px-2.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-cyan-400 text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                          title="Auto-get icon from website"
                        >
                          {isFetchingNewIcon ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Globe className="w-3.5 h-3.5" />
                          )}
                          <span>Auto Icon</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleBrowseNewLogo}
                        className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-400 text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                        title="Browse image file from local PC"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Browse...</span>
                      </button>

                      {newCustomIcon && (
                        <button
                          type="button"
                          onClick={() => {
                            iconManualRef.current = false;
                            setNewCustomIcon('');
                          }}
                          className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                          title="Clear icon"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Preset Icon Clickers */}
                  <div className="flex items-center gap-1.5 flex-wrap mt-2">
                    <span className="text-[10px] text-zinc-500 mr-1">Quick Presets:</span>
                    {PRESET_CUSTOM_LOGOS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          iconManualRef.current = true;
                          setNewCustomIcon(p.icon);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-xs transition-colors border ${
                          newCustomIcon === p.icon
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                        }`}
                        title={p.label}
                      >
                        {p.icon}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Append Button */}
              <button
                type="button"
                onClick={handleAddLink}
                disabled={!newLabel.trim() || !newUrl.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 disabled:opacity-40 text-xs font-bold transition-all border border-emerald-500/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>Append Link Record to List</span>
              </button>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-zinc-800">
              <span className="text-[11px] text-zinc-500 font-mono flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Sync with PostgreSQL `social_links` table</span>
              </span>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingDb}
                  onClick={() => handleSaveLinks()}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer active:scale-95"
                >
                  {savedSuccessMsg ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-950" />
                      <span>Saved!</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{isSavingDb ? 'Saving to Database...' : 'Save & Push to Database'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
