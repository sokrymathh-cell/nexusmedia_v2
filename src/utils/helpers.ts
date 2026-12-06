export interface CountryOption {
  name: string;
  flag: string;
  code: string;
}

export const COUNTRY_LIST: CountryOption[] = [
  { name: 'Japan', flag: '🇯🇵', code: 'JP' },
  { name: 'United States', flag: '🇺🇸', code: 'US' },
  { name: 'South Korea', flag: '🇰🇷', code: 'KR' },
  { name: 'Khmer', flag: 'KH', code: 'KH' },
  { name: 'Thailand', flag: '🇹🇭', code: 'TH' },
  { name: 'China', flag: '🇨🇳', code: 'CN' },
  { name: 'United Kingdom', flag: '🇬🇧', code: 'GB' },
  { name: 'Philippines', flag: '🇵🇭', code: 'PH' },
  { name: 'Vietnam', flag: '🇻🇳', code: 'VN' },
  { name: 'Taiwan', flag: '🇹🇼', code: 'TW' },
  { name: 'France', flag: '🇫🇷', code: 'FR' },
  { name: 'Germany', flag: '🇩🇪', code: 'DE' },
  { name: 'Italy', flag: '🇮🇹', code: 'IT' },
  { name: 'Spain', flag: '🇪🇸', code: 'ES' },
  { name: 'Russia', flag: '🇷🇺', code: 'RU' },
  { name: 'Canada', flag: '🇨🇦', code: 'CA' },
  { name: 'Australia', flag: '🇦🇺', code: 'AU' },
  { name: 'Brazil', flag: '🇧🇷', code: 'BR' },
  { name: 'Mexico', flag: '🇲🇽', code: 'MX' },
  { name: 'Indonesia', flag: '🇮🇩', code: 'ID' },
  { name: 'Malaysia', flag: '🇲🇾', code: 'MY' },
  { name: 'Singapore', flag: '🇸🇬', code: 'SG' },
  { name: 'India', flag: '🇮🇳', code: 'IN' },
  { name: 'Hong Kong', flag: '🇭🇰', code: 'HK' },
  { name: 'Hong Kong', flag: '🇭🇰', code: 'HK' },
  { name: 'Sweden', flag: '🇸🇪', code: 'SE' },
  { name: 'Netherlands', flag: '🇳🇱', code: 'NL' },
  { name: 'Ukraine', flag: '🇺🇦', code: 'UA' },
  { name: 'Poland', flag: '🇵🇱', code: 'PL' },
  { name: 'Czech Republic', flag: '🇨🇿', code: 'CZ' },
  { name: 'Hungary', flag: '🇭🇺', code: 'HU' },
  { name: 'Colombia', flag: '🇨🇴', code: 'CO' },
  { name: 'Argentina', flag: '🇦🇷', code: 'AR' },
  { name: 'Switzerland', flag: '🇨🇭', code: 'CH' },
  { name: 'Norway', flag: '🇳🇴', code: 'NO' },
  { name: 'Denmark', flag: '🇩🇰', code: 'DK' },
  { name: 'Finland', flag: '🇫🇮', code: 'FI' },
  { name: 'New Zealand', flag: '🇳🇿', code: 'NZ' },
  { name: 'Portugal', flag: '🇵🇹', code: 'PT' },
  { name: 'Belgium', flag: '🇧🇪', code: 'BE' },
  { name: 'Austria', flag: '🇦🇹', code: 'AT' },
  { name: 'Ireland', flag: '🇮🇪', code: 'IE' },
  { name: 'Greece', flag: '🇬🇷', code: 'GR' },
  { name: 'Turkey', flag: '🇹🇷', code: 'TR' },
  { name: 'Romania', flag: '🇷🇴', code: 'RO' },
  { name: 'Israel', flag: '🇮🇱', code: 'IL' },
  { name: 'Chile', flag: '🇨🇱', code: 'CL' },
  { name: 'Peru', flag: '🇵🇪', code: 'PE' },
  { name: 'South Africa', flag: '🇿🇦', code: 'ZA' },
];

// Flag and Nationality helper
export const getCountryFlag = (nationality?: string): string => {
  if (!nationality) return '🌐';
  const nat = nationality.toLowerCase().trim();

  // Direct match from Country List
  const found = COUNTRY_LIST.find(
    (c) => c.name.toLowerCase() === nat || c.code.toLowerCase() === nat
  );
  if (found) return found.flag;

  if (nat.includes('thailand') || nat.includes('thai')) return '🇹🇭';
  if (nat.includes('japan') || nat.includes('japanese')) return '🇯🇵';
  if (nat.includes('american') || nat.includes('usa') || nat.includes('united states') || nat.includes('us')) return '🇺🇸';
  if (nat.includes('british') || nat.includes('uk') || nat.includes('united kingdom') || nat.includes('england') || nat.includes('english')) return '🇬🇧';
  if (nat.includes('korean') || nat.includes('korea') || nat.includes('south korea')) return '🇰🇷';
  if (nat.includes('china') || nat.includes('chinese')) return '🇨🇳';
  if (nat.includes('philippines') || nat.includes('filipino') || nat.includes('pinoy')) return '🇵🇭';
  if (nat.includes('vietnam') || nat.includes('vietnamese')) return '🇻🇳';
  if (nat.includes('taiwan') || nat.includes('taiwanese')) return '🇹🇼';
  if (nat.includes('russia') || nat.includes('russian')) return '🇷🇺';
  if (nat.includes('spanish') || nat.includes('spain')) return '🇪🇸';
  if (nat.includes('french') || nat.includes('france')) return '🇫🇷';
  if (nat.includes('german') || nat.includes('germany')) return '🇩🇪';
  if (nat.includes('italian') || nat.includes('italy')) return '🇮🇹';
  if (nat.includes('canada') || nat.includes('canadian')) return '🇨🇦';
  if (nat.includes('australia') || nat.includes('australian')) return '🇦🇺';
  if (nat.includes('brazil') || nat.includes('brazilian')) return '🇧🇷';
  if (nat.includes('mexico') || nat.includes('mexican')) return '🇲🇽';
  if (nat.includes('indonesia') || nat.includes('indonesian')) return '🇮🇩';
  if (nat.includes('malaysia') || nat.includes('malaysian')) return '🇲🇾';
  if (nat.includes('singapore') || nat.includes('singaporean')) return '🇸🇬';
  if (nat.includes('india') || nat.includes('indian')) return '🇮🇳';
  if (nat.includes('hong kong') || nat.includes('hk')) return '🇭🇰';
  if (nat.includes('sweden') || nat.includes('swedish')) return '🇸🇪';
  if (nat.includes('netherlands') || nat.includes('dutch')) return '🇳🇱';
  if (nat.includes('ukraine') || nat.includes('ukrainian')) return '🇺🇦';
  if (nat.includes('poland') || nat.includes('polish')) return '🇵🇱';
  if (nat.includes('czech')) return '🇨🇿';
  if (nat.includes('hungary') || nat.includes('hungarian')) return '🇭🇺';
  if (nat.includes('colombia') || nat.includes('colombian')) return '🇨🇴';
  if (nat.includes('argentina') || nat.includes('argentinian')) return '🇦🇷';
  if (nat.includes('switzerland') || nat.includes('swiss')) return '🇨🇭';
  if (nat.includes('norway') || nat.includes('norwegian')) return '🇳🇴';
  if (nat.includes('denmark') || nat.includes('danish')) return '🇩🇰';
  if (nat.includes('finland') || nat.includes('finnish')) return '🇫🇮';
  if (nat.includes('new zealand') || nat.includes('kiwi')) return '🇳🇿';
  if (nat.includes('portugal') || nat.includes('portuguese')) return '🇵🇹';
  if (nat.includes('belgium') || nat.includes('belgian')) return '🇧🇪';
  if (nat.includes('austria') || nat.includes('austrian')) return '🇦🇹';
  if (nat.includes('ireland') || nat.includes('irish')) return '🇮🇪';
  if (nat.includes('greece') || nat.includes('greek')) return '🇬🇷';
  if (nat.includes('turkey') || nat.includes('turkish')) return '🇹🇷';
  if (nat.includes('romania') || nat.includes('romanian')) return '🇷🇴';
  if (nat.includes('israel') || nat.includes('israeli')) return '🇮🇱';
  if (nat.includes('chile') || nat.includes('chilean')) return '🇨🇱';
  if (nat.includes('peru') || nat.includes('peruvian')) return '🇵🇪';
  if (nat.includes('south africa')) return '🇿🇦';

  return '🌐';
};

export const getCountryCode = (nationality?: string): string => {
  if (!nationality) return '';
  const nat = nationality.toLowerCase().trim();

  // Direct match from Country List
  const found = COUNTRY_LIST.find(
    (c) => c.name.toLowerCase() === nat || c.code.toLowerCase() === nat
  );
  if (found) return found.code;

  if (nat.includes('thailand') || nat.includes('thai')) return 'TH';
  if (nat.includes('japan') || nat.includes('japanese')) return 'JP';
  if (nat.includes('american') || nat.includes('usa') || nat.includes('united states') || nat.includes('us')) return 'US';
  if (nat.includes('british') || nat.includes('uk') || nat.includes('united kingdom') || nat.includes('england') || nat.includes('english')) return 'GB';
  if (nat.includes('korean') || nat.includes('korea') || nat.includes('south korea')) return 'KR';
  if (nat.includes('khmer') || nat.includes('cambodia')) return 'KH';
  if (nat.includes('china') || nat.includes('chinese')) return 'CN';
  if (nat.includes('philippines') || nat.includes('filipino') || nat.includes('pinoy')) return 'PH';
  if (nat.includes('vietnam') || nat.includes('vietnamese')) return 'VN';
  if (nat.includes('taiwan') || nat.includes('taiwanese')) return 'TW';
  if (nat.includes('russia') || nat.includes('russian')) return 'RU';
  if (nat.includes('spanish') || nat.includes('spain')) return 'ES';
  if (nat.includes('french') || nat.includes('france')) return 'FR';
  if (nat.includes('german') || nat.includes('germany')) return 'DE';
  if (nat.includes('italian') || nat.includes('italy')) return 'IT';
  if (nat.includes('canada') || nat.includes('canadian')) return 'CA';
  if (nat.includes('australia') || nat.includes('australian')) return 'AU';
  if (nat.includes('brazil') || nat.includes('brazilian')) return 'BR';
  if (nat.includes('mexico') || nat.includes('mexican')) return 'MX';
  if (nat.includes('indonesia') || nat.includes('indonesian')) return 'ID';
  if (nat.includes('malaysia') || nat.includes('malaysian')) return 'MY';
  if (nat.includes('singapore') || nat.includes('singaporean')) return 'SG';
  if (nat.includes('india') || nat.includes('indian')) return 'IN';
  if (nat.includes('hong kong') || nat.includes('hk')) return 'HK';
  if (nat.includes('sweden') || nat.includes('swedish')) return 'SE';
  if (nat.includes('netherlands') || nat.includes('dutch')) return 'NL';
  if (nat.includes('ukraine') || nat.includes('ukrainian')) return 'UA';
  if (nat.includes('poland') || nat.includes('polish')) return 'PL';
  if (nat.includes('czech')) return 'CZ';
  if (nat.includes('hungary') || nat.includes('hungarian')) return 'HU';
  if (nat.includes('colombia') || nat.includes('colombian')) return 'CO';
  if (nat.includes('argentina') || nat.includes('argentinian')) return 'AR';
  if (nat.includes('switzerland') || nat.includes('swiss')) return 'CH';
  if (nat.includes('norway') || nat.includes('norwegian')) return 'NO';
  if (nat.includes('denmark') || nat.includes('danish')) return 'DK';
  if (nat.includes('finland') || nat.includes('finnish')) return 'FI';
  if (nat.includes('new zealand') || nat.includes('kiwi')) return 'NZ';
  if (nat.includes('portugal') || nat.includes('portuguese')) return 'PT';
  if (nat.includes('belgium') || nat.includes('belgian')) return 'BE';
  if (nat.includes('austria') || nat.includes('austrian')) return 'AT';
  if (nat.includes('ireland') || nat.includes('irish')) return 'IE';
  if (nat.includes('greece') || nat.includes('greek')) return 'GR';
  if (nat.includes('turkey') || nat.includes('turkish')) return 'TR';
  if (nat.includes('romania') || nat.includes('romanian')) return 'RO';
  if (nat.includes('israel') || nat.includes('israeli')) return 'IL';
  if (nat.includes('chile') || nat.includes('chilean')) return 'CL';
  if (nat.includes('peru') || nat.includes('peruvian')) return 'PE';
  if (nat.includes('south africa')) return 'ZA';

  return '';
};

export const calculateAge = (birthYear?: number | null): number | null => {
  if (!birthYear || birthYear < 1900 || birthYear > 2026) return null;
  return 2026 - birthYear;
};

export const formatNumber = (num?: number): string => {
  if (!num && num !== 0) return '0';
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
};

/**
 * Clean path or URL string:
 * - Strips all surrounding double/single quotes (e.g. '""E:\path\video.mp4""' -> 'E:\path\video.mp4')
 * - Strips file:// or file:/// protocol
 * - Normalizes Windows drive letter missing colon (e.g. 'E\path' -> 'E:\path')
 * - Normalizes leading slashes before drive letters (e.g. '/E:/path' -> 'E:/path')
 */
export const cleanPathOrUrl = (input?: string | null): string => {
  if (!input) return '';
  let cleaned = input.trim().replace(/^["']+|["']+$/g, '').trim();

  // Strip file protocol
  if (cleaned.startsWith('file:///')) {
    cleaned = cleaned.slice(8);
  } else if (cleaned.startsWith('file://')) {
    cleaned = cleaned.slice(7);
  }

  // Fix Windows drive missing colon (e.g. "C\path" -> "C:\path" or "E\path" -> "E:\path")
  if (/^[a-zA-Z][\\/][^:]/.test(cleaned)) {
    cleaned = cleaned[0] + ':\\' + cleaned.slice(2);
  }

  // Fix leading slash before Windows drive (e.g. "/C:/Users" -> "C:/Users" or "/E:/Videos" -> "E:/Videos")
  if (/^\/[a-zA-Z]:/.test(cleaned)) {
    cleaned = cleaned.slice(1);
  }

  // Strip any internal or trailing quote artifacts
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();

  return cleaned;
};

export const getDbVideoIdFromUrl = (url?: string | null): string | null => {
  if (!url) return null;
  const clean = cleanPathOrUrl(url);
  const match = clean.match(/^\/api\/db-videos\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
};

export const isDatabaseVideoUrl = (url?: string | null): boolean => {
  return Boolean(getDbVideoIdFromUrl(url));
};

export const resolveMediaUrl = (url?: string | null): string => {
  if (!url) return '';
  const cleanUrl = cleanPathOrUrl(url);
  if (!cleanUrl) return '';

  // Remote HTTP / HTTPS, Blob / Data URLs, or backend media endpoints
  if (
    cleanUrl.startsWith('http://') ||
    cleanUrl.startsWith('https://') ||
    cleanUrl.startsWith('blob:') ||
    cleanUrl.startsWith('data:') ||
    cleanUrl.startsWith('/uploads/') ||
    cleanUrl.startsWith('/api/db-videos') ||
    cleanUrl.startsWith('/api/video') ||
    cleanUrl.startsWith('/api/media')
  ) {
    return cleanUrl;
  }

  // Local PC File path (e.g. E:\..., C:\..., D:\..., or paths with backslashes)
  const isWindowsDrive = /^[a-zA-Z]:[\\/]/.test(cleanUrl);
  const isLocalDiskPath = isWindowsDrive || cleanUrl.startsWith('/') || cleanUrl.includes('\\');

  if (isLocalDiskPath) {
    return `/api/video?path=${encodeURIComponent(cleanUrl)}`;
  }

  return cleanUrl;
};

export const isLocalPcPath = (url?: string | null): boolean => {
  if (!url) return false;
  const clean = cleanPathOrUrl(url);
  if (!clean) return false;

  // PostgreSQL DB video URLs and Web URLs are NOT local PC paths
  if (clean.startsWith('/api/db-videos')) {
    return false;
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return false;
  }

  if (clean.startsWith('blob:') || clean.startsWith('file:')) return true;
  if (/^[a-zA-Z]:[\\/]/.test(clean)) return true;
  if (/^[a-zA-Z][\\/]/.test(clean)) return true;
  if (clean.includes('\\')) return true;
  if (clean.startsWith('/api/video') || clean.startsWith('/api/media') || clean.startsWith('/uploads/')) return true;

  // Unix absolute paths
  if (clean.startsWith('/') && (clean.includes('/Users/') || clean.includes('/home/') || clean.includes('/Videos/') || clean.includes('/Pictures/'))) {
    return true;
  }

  return false;
};

export const readFileAsDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if ((file as any).path) {
      resolve((file as any).path);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        resolve(e.target.result as string);
      } else {
        reject(new Error('Failed reading file'));
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

export interface NativePickResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  directory?: string;
  sizeBytes?: number;
  sizeFormatted?: string;
  mimeType?: string;
  cancelled?: boolean;
  error?: string;
}

/**
 * Open Native Windows File Explorer Dialog via local backend to get 100% accurate full path
 * (e.g. E:\Zin Xii\Vivamax\Azi Acosta\Huwad - Khflix.mp4)
 */
export async function pickLocalFileViaNativeDialog(options?: {
  type?: 'video' | 'image' | 'all';
  title?: string;
  initialDir?: string;
}): Promise<NativePickResult> {
  try {
    const lastDir = localStorage.getItem('nexus_last_pc_dir') || '';
    const initialDir = options?.initialDir || lastDir || '';

    const res = await fetch('/api/video/pick-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initialDir,
        title: options?.title || 'Select Video File from Local PC',
        type: options?.type || 'video',
      }),
    });

    if (!res.ok) {
      throw new Error(`Picker endpoint returned status ${res.status}`);
    }

    const data: NativePickResult = await res.json();
    if (data.success && data.filePath) {
      if (data.directory) {
        localStorage.setItem('nexus_last_pc_dir', data.directory);
      }
    }
    return data;
  } catch (err: any) {
    console.warn('Native file picker call failed:', err);
    return {
      success: false,
      error: err?.message || 'Native picker error',
    };
  }
}

// Automatic Video Engine Detector
export type VideoEngineType = 'IF' | 'M3U8' | 'Local PC' | 'MP4' | 'Database';

export function detectVideoEngine(
  video?: { videoType?: string; url?: string } | null,
  customUrl?: string | null
): VideoEngineType {
  const rawUrl = (customUrl !== undefined && customUrl !== null ? customUrl : (video?.url || ''));
  const url = cleanPathOrUrl(rawUrl);
  const rawType = (video?.videoType || '').trim().toUpperCase();

  // 0. PostgreSQL Database Video
  if (
    rawType === 'DATABASE' ||
    rawType === 'DB' ||
    rawType.includes('POSTGRES') ||
    isDatabaseVideoUrl(url)
  ) {
    return 'Database';
  }

  // 1. First priority: Check explicit M3U8 type or .m3u8 / .m3u / hls in URL
  if (
    rawType === 'M3U8' ||
    rawType === 'HLS' ||
    rawType.includes('M3U8') ||
    url.includes('.m3u8') ||
    url.includes('.m3u') ||
    url.includes('/hls/') ||
    rawUrl.includes('.m3u8') ||
    url.includes('application/x-mpegURL') ||
    url.includes('application/vnd.apple.mpegurl')
  ) {
    return 'M3U8';
  }

  // 2. Second priority: Iframe or Embed code
  if (
    rawType === 'IF' ||
    rawType === 'IFRAME' ||
    rawType === 'EMBED' ||
    url.includes('<iframe') ||
    rawUrl.includes('<iframe')
  ) {
    return 'IF';
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    if (
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      url.includes('vimeo.com') ||
      url.includes('dailymotion.com') ||
      url.includes('rumble.com') ||
      url.includes('bilibili.com') ||
      url.includes('/embed/')
    ) {
      return 'IF';
    }
    return 'MP4';
  }

  // 3. Local PC File path (e.g. E:\..., C:\..., blob:, /uploads/, /api/video)
  if (isLocalPcPath(url) || rawType === 'LOCAL PC' || rawType === 'LOCAL' || rawType === 'FILE') {
    return 'Local PC';
  }

  return 'MP4';
}

export const formatVideoDuration = (seconds?: number | null): string => {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

/**
 * Extracts a JPEG cover frame and duration from a video File or streamable URL.
 * Resolves safely with empty strings if the browser cannot decode the video codec.
 */
export async function captureVideoCoverAndDuration(
  source: File | string
): Promise<{ coverDataUrl: string; duration: string }> {
  if (typeof document === 'undefined') {
    return { coverDataUrl: '', duration: '' };
  }

  let objectUrl: string | null = null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    let src = '';
    if (typeof source === 'string') {
      src = resolveMediaUrl(source);
      if (src.startsWith('http://') || src.startsWith('https://')) {
        video.crossOrigin = 'anonymous';
      }
    } else {
      objectUrl = URL.createObjectURL(source);
      src = objectUrl;
    }

    if (!src) return { coverDataUrl: '', duration: '' };

    return await new Promise<{ coverDataUrl: string; duration: string }>((resolve) => {
      let settled = false;
      const finish = (coverDataUrl: string, duration: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        video.removeAttribute('src');
        video.load();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        resolve({ coverDataUrl, duration });
      };

      const timeoutId = setTimeout(() => {
        const dur = formatVideoDuration(video.duration);
        finish('', dur);
      }, 8000);

      let capturedDuration = '';

      const drawFrame = () => {
        try {
          const w = video.videoWidth;
          const h = video.videoHeight;
          if (!w || !h) {
            finish('', capturedDuration);
            return;
          }
          const maxW = 960;
          const scale = w > maxW ? maxW / w : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish('', capturedDuration);
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          finish(dataUrl, capturedDuration);
        } catch {
          finish('', capturedDuration);
        }
      };

      video.onloadedmetadata = () => {
        capturedDuration = formatVideoDuration(video.duration);
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        const seekTarget = dur > 2 ? Math.min(1.5, dur * 0.15) : Math.min(0.25, dur * 0.5);
        if (seekTarget > 0.05) {
          try {
            video.currentTime = seekTarget;
          } catch {
            if (video.readyState >= 2) drawFrame();
          }
        } else if (video.readyState >= 2) {
          drawFrame();
        }
      };

      video.onseeked = () => {
        drawFrame();
      };

      video.onloadeddata = () => {
        if (!settled && video.currentTime === 0 && (!Number.isFinite(video.duration) || video.duration <= 0.1)) {
          drawFrame();
        }
      };

      video.onerror = () => {
        finish('', capturedDuration);
      };

      video.src = src;
    });
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return { coverDataUrl: '', duration: '' };
  }
}

export interface DbVideoUploadResult {
  id: string;
  url: string;
  coverUrl: string;
  coverDataUrl: string;
  duration: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Captures a video cover frame & duration from a File, uploads the raw video
 * binary directly into PostgreSQL `video_blobs`, and persists the cover image.
 */
export async function uploadVideoFileToPostgresDb(file: File): Promise<DbVideoUploadResult> {
  const { coverDataUrl, duration } = await captureVideoCoverAndDuration(file);

  const params = new URLSearchParams({
    fileName: file.name,
    mimeType: file.type || 'video/mp4',
  });
  if (duration) {
    params.set('duration', duration);
  }

  const uploadRes = await fetch(`/api/db-videos/upload?${params.toString()}`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  const data = await uploadRes.json();
  if (!uploadRes.ok || !data?.success) {
    throw new Error(data?.error || `Upload failed with status ${uploadRes.status}`);
  }

  let finalCoverUrl = '';
  if (coverDataUrl) {
    try {
      const coverRes = await fetch(`/api/db-videos/${data.id}/cover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverDataUrl, duration: duration || undefined }),
      });
      if (coverRes.ok) {
        finalCoverUrl = `/api/db-videos/${data.id}/cover`;
      } else {
        finalCoverUrl = coverDataUrl;
      }
    } catch {
      finalCoverUrl = coverDataUrl;
    }
  }

  return {
    id: data.id,
    url: data.url,
    coverUrl: finalCoverUrl,
    coverDataUrl,
    duration: duration || data.duration || '',
    fileName: data.fileName || file.name,
    mimeType: data.mimeType || file.type || 'video/mp4',
    sizeBytes: data.sizeBytes || file.size,
  };
}

/**
 * Saves an extracted cover frame back to PostgreSQL if the video URL is a DB video,
 * otherwise returns the JPEG data URL directly.
 */
export async function persistCoverForVideoSource(
  videoUrl: string,
  coverDataUrl: string,
  duration?: string
): Promise<string> {
  const dbId = getDbVideoIdFromUrl(videoUrl);
  if (dbId && coverDataUrl) {
    try {
      const res = await fetch(`/api/db-videos/${dbId}/cover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverDataUrl, duration: duration || undefined }),
      });
      if (res.ok) {
        return `/api/db-videos/${dbId}/cover?t=${Date.now()}`;
      }
    } catch {
      // Fallback to inline dataUrl if cover endpoint fails
    }
  }
  return coverDataUrl;
}

export const resolveVideoCoverUrl = (
  video?: { thumbnailUrl?: string; url?: string; videoType?: string } | null
): string => {
  if (!video) return DEFAULT_THUMBNAIL;
  const thumb = resolveMediaUrl(video.thumbnailUrl);
  if (thumb) return thumb;
  const dbId = getDbVideoIdFromUrl(video.url);
  if (dbId) return `/api/db-videos/${dbId}/cover`;
  return DEFAULT_THUMBNAIL;
};

export const formatFileSize = (bytes?: number | null): string => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

export const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80';
export const DEFAULT_BANNER = 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80';
export const DEFAULT_THUMBNAIL = 'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&auto=format&fit=crop&q=80';



