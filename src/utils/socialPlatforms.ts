import { SocialLink } from '../types';

export interface PlatformMeta {
  id: string;
  label: string;
  defaultLabel: string;
  isCustom?: boolean;
  domains?: string[];
  aliases?: string[];
}

export const BUILT_IN_PLATFORMS: PlatformMeta[] = [
  { id: 'custom', label: 'Official Custom Logo / Brand', defaultLabel: 'Official Hub', domains: [] },
  { id: 'instagram', label: 'Instagram', defaultLabel: 'Instagram', domains: ['instagram.com', 'instagr.am'], aliases: ['ig'] },
  { id: 'twitter', label: 'Twitter / X', defaultLabel: 'Twitter / X', domains: ['twitter.com', 'x.com', 't.co'], aliases: ['x', 'twitter / x'] },
  { id: 'onlyfans', label: 'OnlyFans VIP', defaultLabel: 'OnlyFans VIP', domains: ['onlyfans.com'], aliases: ['onlyfans', 'of'] },
  { id: 'fansly', label: 'Fansly VIP', defaultLabel: 'Fansly VIP', domains: ['fansly.com'], aliases: ['fansly'] },
  { id: 'tiktok', label: 'TikTok', defaultLabel: 'TikTok', domains: ['tiktok.com', 'vm.tiktok.com'], aliases: ['tik tok'] },
  { id: 'youtube', label: 'YouTube Channel', defaultLabel: 'YouTube Channel', domains: ['youtube.com', 'youtu.be'], aliases: ['youtube', 'yt'] },
  { id: 'patreon', label: 'Patreon', defaultLabel: 'Patreon', domains: ['patreon.com'] },
  { id: 'twitch', label: 'Twitch Stream', defaultLabel: 'Twitch Stream', domains: ['twitch.tv'], aliases: ['twitch'] },
  { id: 'reddit', label: 'Reddit', defaultLabel: 'Reddit', domains: ['reddit.com', 'redd.it'] },
  { id: 'discord', label: 'Discord Server', defaultLabel: 'Discord Server', domains: ['discord.gg', 'discord.com', 'discordapp.com'], aliases: ['discord'] },
  { id: 'telegram', label: 'Telegram Channel', defaultLabel: 'Telegram Channel', domains: ['t.me', 'telegram.me', 'telegram.org'], aliases: ['telegram', 'tg'] },
  { id: 'facebook', label: 'Facebook', defaultLabel: 'Facebook', domains: ['facebook.com', 'fb.com', 'fb.me'], aliases: ['fb'] },
  { id: 'website', label: 'Official Website', defaultLabel: 'Official Website', domains: [], aliases: ['web', 'site', 'homepage'] },
];

const CUSTOM_PLATFORMS_STORAGE_KEY = 'nexus_custom_social_platforms_v1';

const GENERIC_LABELS = new Set([
  'official hub',
  'official link',
  'official website',
  'website',
  'link',
  'custom',
  'my link',
  'vip club',
  'official page',
]);

export function isGenericPlatformLabel(label: string, modelName?: string): boolean {
  const normalized = label.trim().toLowerCase();
  if (!normalized || normalized.length < 2) return true;
  if (GENERIC_LABELS.has(normalized)) return true;
  if (modelName && normalized === `${modelName.trim().toLowerCase()} official hub`) return true;
  return false;
}

export function slugifyPlatformId(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'custom';
}

export function formatPlatformDisplayName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'Custom';
  // Preserve mixed-case brand input if user explicitly typed capitals (e.g. JavDB, IMDb, LINE)
  if (/[A-Z]/.test(trimmed)) return trimmed;
  return trimmed
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function loadSavedCustomPlatforms(): PlatformMeta[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PLATFORMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === 'string' && typeof p.label === 'string');
  } catch {
    return [];
  }
}

export function saveCustomPlatformOption(option: PlatformMeta): PlatformMeta[] {
  const current = loadSavedCustomPlatforms();
  const idLower = option.id.toLowerCase();
  if (BUILT_IN_PLATFORMS.some((b) => b.id.toLowerCase() === idLower)) {
    return current;
  }

  const existingIdx = current.findIndex((p) => p.id.toLowerCase() === idLower);
  const nextItem: PlatformMeta = {
    id: option.id,
    label: option.label.trim(),
    defaultLabel: option.defaultLabel.trim() || option.label.trim(),
    isCustom: true,
  };

  let nextList: PlatformMeta[];
  if (existingIdx >= 0) {
    nextList = [...current];
    nextList[existingIdx] = nextItem;
  } else {
    nextList = [...current, nextItem];
  }

  try {
    localStorage.setItem(CUSTOM_PLATFORMS_STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage quota errors
  }
  return nextList;
}

export function mergePlatformOptions(
  savedCustom: PlatformMeta[],
  links: SocialLink[] = [],
  draftOption?: PlatformMeta | null
): PlatformMeta[] {
  const map = new Map<string, PlatformMeta>();

  for (const b of BUILT_IN_PLATFORMS) {
    map.set(b.id.toLowerCase(), b);
  }
  for (const c of savedCustom) {
    const key = c.id.toLowerCase();
    if (!map.has(key)) {
      map.set(key, { ...c, isCustom: true });
    }
  }
  for (const link of links) {
    const pid = (link.platform || '').trim();
    if (!pid) continue;
    const key = pid.toLowerCase();
    if (!map.has(key)) {
      const display = formatPlatformDisplayName(link.label || pid);
      map.set(key, {
        id: pid,
        label: display,
        defaultLabel: display,
        isCustom: true,
      });
    }
  }
  if (draftOption && draftOption.id) {
    const key = draftOption.id.toLowerCase();
    if (!map.has(key)) {
      map.set(key, { ...draftOption, isCustom: true });
    }
  }

  return Array.from(map.values());
}

export function findPlatformByText(text: string, options: PlatformMeta[]): PlatformMeta | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;

  // Exact match on id, label, defaultLabel, or aliases
  for (const opt of options) {
    if (
      opt.id.toLowerCase() === q ||
      opt.label.toLowerCase() === q ||
      opt.defaultLabel.toLowerCase() === q ||
      opt.aliases?.some((a) => a.toLowerCase() === q)
    ) {
      return opt;
    }
  }

  // Partial word match against built-in popular platforms (e.g. "Jane's Instagram" -> instagram)
  for (const opt of BUILT_IN_PLATFORMS) {
    if (opt.id === 'custom' || opt.id === 'website') continue;
    if (q.includes(opt.id) || q.includes(opt.label.toLowerCase())) {
      return opt;
    }
  }

  return null;
}

export interface WebsiteUrlInfo {
  normalizedUrl: string;
  hostname: string;
  brandName: string;
  platformId: string;
  matchedBuiltIn: PlatformMeta | null;
  instantFaviconUrl: string;
  fallbackFaviconUrl: string;
}

export function parseWebsiteUrl(rawUrl: string): WebsiteUrlInfo | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes(' ') || !trimmed.includes('.')) return null;

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const parts = hostname.split('.');
  const tld = parts[parts.length - 1] || '';
  if (parts.length < 2 || tld.length < 2) return null;

  // Match known built-in domain
  let matchedBuiltIn: PlatformMeta | null = null;
  for (const opt of BUILT_IN_PLATFORMS) {
    if (opt.domains?.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
      matchedBuiltIn = opt;
      break;
    }
  }

  // Extract clean brand name from domain (e.g. threads.net -> Threads, bsky.app -> Bsky)
  const coreDomain = parts.length >= 3 && ['co', 'com', 'org', 'net'].includes(parts[parts.length - 2])
    ? parts[parts.length - 3]
    : parts[parts.length - 2];

  const brandName = matchedBuiltIn
    ? matchedBuiltIn.defaultLabel
    : formatPlatformDisplayName(coreDomain);

  const platformId = matchedBuiltIn ? matchedBuiltIn.id : slugifyPlatformId(coreDomain);
  const fullHost = parsed.hostname.toLowerCase();

  return {
    normalizedUrl: parsed.toString(),
    hostname: fullHost,
    brandName,
    platformId,
    matchedBuiltIn,
    instantFaviconUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(fullHost)}&sz=128`,
    fallbackFaviconUrl: `https://icons.duckduckgo.com/ip3/${encodeURIComponent(fullHost)}.ico`,
  };
}

export function isImageIconValue(val?: string | null): boolean {
  if (!val) return false;
  const v = val.trim();
  return (
    v.startsWith('http://') ||
    v.startsWith('https://') ||
    v.startsWith('data:') ||
    v.startsWith('blob:') ||
    v.startsWith('/') ||
    v.includes('\\') ||
    /^[a-zA-Z]:[\\/]/.test(v) ||
    /\.(png|jpe?g|svg|webp|gif|ico|avif)(\?.*)?$/i.test(v)
  );
}

export function isAutoFaviconUrl(val?: string | null): boolean {
  if (!val) return false;
  return (
    val.includes('google.com/s2/favicons') ||
    val.includes('icons.duckduckgo.com/ip3/') ||
    val.includes('/favicon.') ||
    val.includes('apple-touch-icon')
  );
}

export async function fetchWebsiteIconMetadata(rawUrl: string): Promise<{
  iconUrl: string;
  fallbackIconUrl: string;
  domain: string;
  siteName: string;
} | null> {
  const info = parseWebsiteUrl(rawUrl);
  if (!info) return null;

  try {
    const res = await fetch(`/api/site-icon?url=${encodeURIComponent(info.normalizedUrl)}`);
    if (!res.ok) {
      return {
        iconUrl: info.instantFaviconUrl,
        fallbackIconUrl: info.fallbackFaviconUrl,
        domain: info.hostname,
        siteName: '',
      };
    }
    const data = await res.json();
    if (data?.success && data.iconUrl) {
      return {
        iconUrl: data.iconUrl,
        fallbackIconUrl: data.fallbackIconUrl || info.fallbackFaviconUrl,
        domain: data.domain || info.hostname,
        siteName: data.siteName || '',
      };
    }
  } catch {
    // Fall back to direct favicon URL
  }

  return {
    iconUrl: info.instantFaviconUrl,
    fallbackIconUrl: info.fallbackFaviconUrl,
    domain: info.hostname,
    siteName: '',
  };
}
