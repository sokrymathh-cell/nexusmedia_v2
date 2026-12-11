/**
 * PostgreSQL Database Provider & ORM Entity Adapter
 * (Migrated from Firebase to PostgreSQL: localhost:5432/nexusmedia)
 */
import { Model, Photo, Video, SocialLink, Studio } from '../types';
export * from './api';

export const MODELS_COLLECTION = 'models';
export const PHOTOS_COLLECTION = 'photos';
export const VIDEOS_COLLECTION = 'videos';
export const SOCIAL_LINKS_COLLECTION = 'social_links';
export const STUDIOS_COLLECTION = 'studios';
export const SETTINGS_COLLECTION = 'settings';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export class ModelEntity {
  public RecID!: string;
  public Name!: string;
  public ActorsProfile?: string;
  public Description?: string;
  public Role!: 'Actor' | 'Actress';
  public BirthYear!: number;
  public Nationality?: string;
  public StudioRecID?: string;
  public BannerUrl?: string;
  public Rating?: number;
  public Tags?: string[];
  public ViewsCount?: number;
  public CreatedAt?: string;
  public UpdatedAt?: string;
}

export class PhotoEntity {
  public RecID!: string;
  public Description?: string;
  public ImageURL!: string;
  public ActorsRecID!: string;
  public AspectRatio?: 'square' | 'portrait' | 'landscape';
  public Likes?: number;
  public CreatedAt?: string;
}

export class VideoEntity {
  public RecID!: string;
  public Code!: string;
  public Title!: string;
  public Description?: string;
  public MovieProfile?: string;
  public Years!: number;
  public Duration!: number;
  public ActorsRecID?: string;
  public StudioRecID?: string;
  public VideoType?: string;
  public URL?: string;
  public Resolution?: string;
  public Views?: number;
  public CreatedAt?: string;
}

export class SocialLinkEntity {
  public RecID!: string;
  public ActorsRecID!: string;
  public Platform!: string;
  public Label!: string;
  public URL!: string;
  public CustomIcon?: string;
  public CreatedAt?: string;
}
