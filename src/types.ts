export interface Studio {
  id: string;
  name: string;
  role?: string;
  description?: string;
  logoUrl?: string;
  country?: string;
  foundedYear?: number;
  modelsCount?: number;
  videosCount?: number;
  createdAt?: string;
}

export interface Photo {
  id: string;
  url: string;
  description?: string | null;
  modelId: string;
  modelName?: string;
  modelAvatar?: string;
  aspectRatio?: 'square' | 'portrait' | 'landscape';
  likes?: number;
  isVaulted?: boolean;
  isFavorite?: boolean;
  createdAt?: string;
}

export interface Video {
  id: string;
  code?: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  videoType?: 'IF' | 'M3U8' | 'Local PC' | 'MP4' | 'Database' | string;
  duration?: string;
  year?: number;
  resolution?: string;
  modelId: string;
  modelName?: string;
  modelAvatar?: string;
  views?: number;
  tags?: string[];
  description?: string;
  isVaulted?: boolean;
  isFavorite?: boolean;
  createdAt?: string;
}

export interface SocialLink {
  id: string;
  recId?: string;
  actorsRecId?: string;
  platform: 
    | 'instagram' 
    | 'twitter' 
    | 'onlyfans' 
    | 'fansly' 
    | 'tiktok' 
    | 'youtube' 
    | 'patreon' 
    | 'twitch' 
    | 'reddit' 
    | 'discord' 
    | 'telegram' 
    | 'facebook' 
    | 'website' 
    | 'custom' 
    | string;
  label: string;
  url: string;
  customIcon?: string;
  badgeColor?: string;
  createdAt?: string;
}

export interface Model {
  id: string;
  name: string;
  role: 'Actress' | 'Actor' | 'Model' | string;
  birthYear?: number | null;
  nationality?: string;
  studioId?: string | null;
  studio?: Studio | null;
  avatarUrl?: string;
  bannerUrl?: string;
  bio?: string;
  socialLinks?: SocialLink[];
  photos: Photo[];
  videos: Video[];
  rating?: number;
  tags?: string[];
  viewsCount?: number;
  isVaulted?: boolean;
  isFavorite?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type NavRoute = 'home' | 'videos' | 'models' | 'model-detail' | 'studios' | 'gallery' | 'reels' | 'admin' | 'vault' | 'favorites';

export interface AppSettings {
  appPin?: string;
  vaultPin?: string;
  lockTimeoutMinutes: number;
}

export interface FilterOptions {
  searchQuery: string;
  role: string;
  nationality: string;
  studioId: string;
  sortBy: 'latest' | 'name' | 'birthYear' | 'videosCount' | 'photosCount';
}
