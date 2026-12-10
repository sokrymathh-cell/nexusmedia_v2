import React, { useMemo, useState, useEffect } from 'react';
import {
  Play,
  Users,
  Image as ImageIcon,
  Heart,
  Clock,
  Star,
  Shield,
  MoreVertical,
  Maximize2,
  Copy,
  Check,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveMediaUrl, resolveVideoCoverUrl } from '../utils/helpers';
import { Photo, Video } from '../types';

export const HomePage: React.FC = () => {
  const {
    allVideos,
    allPhotos,
    navigate,
    openVideoPlayer,
    openLightbox,
    blurMode,
    vaultUnlocked,
    openVaultModal,
    toggleVideoFavorite,
    toggleVideoVault,
    togglePhotoFavorite,
    togglePhotoVault,
    deleteVideo,
    deletePhoto,
    openConfirmDelete,
  } = useApp();

  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuKey) return;
    const handleClose = () => setOpenMenuKey(null);
    window.addEventListener('click', handleClose);
    return () => window.removeEventListener('click', handleClose);
  }, [openMenuKey]);

  const handleCopyPath = (e: React.MouseEvent, key: string, value: string) => {
    e.stopPropagation();
    if (value) {
      navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const featuredVideo = allVideos[0];

  // Merged Media (Images & Videos) in one unified list
  const mergedMedia = useMemo(() => {
    const list: Array<
      | { kind: 'video'; item: Video; id: string }
      | { kind: 'photo'; item: Photo; id: string }
    > = [];
    const maxLen = Math.max(allVideos.length, allPhotos.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < allVideos.length) list.push({ kind: 'video', item: allVideos[i], id: `vid-${allVideos[i].id}` });
      if (i < allPhotos.length) list.push({ kind: 'photo', item: allPhotos[i], id: `pho-${allPhotos[i].id}` });
    }
    return list;
  }, [allVideos, allPhotos]);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      {/* Featured Spotlight Banner */}
      {featuredVideo && (
        <div className="relative rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800/80 shadow-2xl group">
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] md:aspect-[21/9] min-h-[260px] sm:min-h-[300px] md:min-h-[380px] bg-zinc-950 overflow-hidden">
            <img
              src={resolveVideoCoverUrl(featuredVideo)}
              alt={featuredVideo.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-60 group-hover:scale-105 group-hover:opacity-75 transition-all duration-700"
            />
            {/* Gradient Overlays */}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/40 to-transparent" />

            {/* Banner Content */}
            <div className="absolute inset-0 p-4 sm:p-6 md:p-10 flex flex-col justify-end max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-2.5 sm:mb-3">
                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-zinc-950 text-[10px] sm:text-xs font-black tracking-wide uppercase shadow-md shadow-orange-500/20">
                  Featured Premiere
                </span>
                {/* Clickable ID Badge */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openVideoPlayer(featuredVideo);
                  }}
                  className="px-2.5 py-1 rounded-full bg-zinc-950/90 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/50 font-mono text-[11px] sm:text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  title={`Click ID to play ${featuredVideo.code || featuredVideo.id}`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{featuredVideo.code || `ID-${featuredVideo.id.substring(0, 6)}`}</span>
                </button>
                {featuredVideo.resolution && (
                  <span className="px-2.5 py-0.5 rounded-full bg-zinc-900/80 border border-zinc-700 text-zinc-300 text-[11px] sm:text-xs font-semibold">
                    {featuredVideo.resolution}
                  </span>
                )}
                {featuredVideo.year && (
                  <span className="text-xs text-zinc-300 font-semibold">
                    {featuredVideo.year}
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl md:text-4xl font-extrabold text-white tracking-tight line-clamp-2 drop-shadow-md">
                {featuredVideo.title}
              </h1>

              {featuredVideo.modelName && (
                <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm md:text-base text-zinc-300 flex items-center gap-2">
                  <span>Featuring</span>
                  <button
                    onClick={() => {
                      if (featuredVideo.modelId) navigate('model-detail', featuredVideo.modelId);
                    }}
                    className="font-bold text-amber-400 hover:text-amber-300 underline underline-offset-4"
                  >
                    {featuredVideo.modelName}
                  </button>
                </p>
              )}

              {/* Action Buttons */}
              <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  onClick={() => openVideoPlayer(featuredVideo)}
                  className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs sm:text-sm shadow-xl shadow-emerald-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
                  <span>Watch Now</span>
                </button>

                {featuredVideo.modelId && (
                  <button
                    onClick={() => navigate('model-detail', featuredVideo.modelId)}
                    className="flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-zinc-900/80 hover:bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700/80 font-semibold text-xs sm:text-sm transition-all whitespace-nowrap"
                  >
                    <Users className="w-4 h-4" />
                    <span>View Performer</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video & Media Releases Grid Section */}
      <section className="space-y-5">

        {/* Unified Grid (Videos & Photos Merged in One Div) */}
        {mergedMedia.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {mergedMedia.map((media) => {
              if (media.kind === 'video') {
                const video = media.item;
                const isMenuOpen = openMenuKey === media.id;
                return (
                  <div
                    key={media.id}
                    onClick={() => openVideoPlayer(video)}
                    className={`group relative rounded-2xl bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                      isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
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
                      className={`w-full h-full rounded-2xl object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                        blurMode ? 'blur-active-media' : ''
                      }`}
                      loading="lazy"
                    />

                    {/* Top Badges & 3-Dot Action Menu */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-20">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-amber-400 border border-amber-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm truncate">
                          <Play className="w-3 h-3 fill-amber-400 shrink-0" />
                          <span className="truncate">{video.code || 'VIDEO'}</span>
                        </span>
                        {video.resolution && (
                          <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-md border border-zinc-700/60 text-[10px] font-bold text-zinc-300 shadow-sm">
                            {video.resolution}
                          </span>
                        )}
                        {video.isFavorite && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/60 text-amber-400 text-[10px] font-bold shadow-md flex items-center">
                            <Star className="w-3 h-3 fill-amber-400" />
                          </span>
                        )}
                        {video.isVaulted && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold shadow-md flex items-center">
                            <Shield className="w-3 h-3 fill-emerald-400/20" />
                          </span>
                        )}
                      </div>

                      {/* Three-Dot Action Menu */}
                      <div className="pointer-events-auto relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuKey((prev) => (prev === media.id ? null : media.id));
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
                                toggleVideoFavorite(video.id, video.modelId);
                                setOpenMenuKey(null);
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
                                setOpenMenuKey(null);
                                if (!vaultUnlocked) {
                                  openVaultModal();
                                } else {
                                  toggleVideoVault(video.id, video.modelId);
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
                                setOpenMenuKey(null);
                                openVideoPlayer(video);
                              }}
                              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
                              <span>Play Video</span>
                            </button>

                            {video.modelId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuKey(null);
                                  navigate('model-detail', video.modelId);
                                }}
                                className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                              >
                                <Users className="w-3.5 h-3.5 text-cyan-400" />
                                <span>View Performer</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                handleCopyPath(e, media.id, video.url);
                                setOpenMenuKey(null);
                              }}
                              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                            >
                              {copiedKey === media.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                              )}
                              <span>{copiedKey === media.id ? 'Copied!' : 'Copy Video URL'}</span>
                            </button>

                            <div className="my-1 border-t border-zinc-800" />

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuKey(null);
                                openConfirmDelete({
                                  title: 'Delete Video?',
                                  message: 'This will remove the video from the catalog and delete its uploaded file from the project folder.',
                                  itemName: video.title,
                                  fileUrl: video.url,
                                  onConfirm: () => deleteVideo(video.id, video.modelId),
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

                    {/* Duration badge bottom-right */}
                    {video.duration && (
                      <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-zinc-950/90 backdrop-blur-md border border-zinc-700/60 text-[11px] font-bold text-zinc-200 flex items-center gap-1 shadow-sm pointer-events-none z-10">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        <span>{video.duration}</span>
                      </div>
                    )}

                    {/* Centre Play button on hover */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-14 h-14 rounded-full bg-amber-500/90 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-500/40 backdrop-blur-sm transition-all duration-300 transform scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100">
                        <Play className="w-6 h-6 fill-zinc-950 ml-0.5" />
                      </div>
                    </div>

                    {/* Bottom gradient info on hover */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                      {video.modelName && (
                        <div className="text-xs font-bold text-amber-400">{video.modelName}</div>
                      )}
                      <p className="text-xs text-zinc-200 font-semibold line-clamp-2 mt-0.5">{video.title}</p>
                      <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                        {video.year && <span className="text-zinc-400">{video.year}</span>}
                        <span className="text-[10px] bg-zinc-900/90 text-zinc-200 px-2 py-0.5 rounded border border-zinc-700 font-semibold ml-auto">
                          Click to play
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }

              const photo = media.item;
              const isMenuOpen = openMenuKey === media.id;
              return (
                <div
                  key={media.id}
                  onClick={() => openLightbox(photo, photo.modelId)}
                  className={`group relative rounded-2xl bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                    isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
                  } ${
                    photo.isVaulted
                      ? 'border-emerald-500/60 hover:border-emerald-400'
                      : 'border-zinc-800/80 hover:border-cyan-500/50'
                  }`}
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt={photo.description || photo.modelName || 'Performer Photo'}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full rounded-2xl object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                      blurMode ? 'blur-active-media' : ''
                    }`}
                    loading="lazy"
                  />

                  {/* Top Badge Row & 3-Dot Action Menu */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-20">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-cyan-400 border border-cyan-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm">
                        <ImageIcon className="w-3 h-3" />
                        <span>PHOTO</span>
                      </span>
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
                    <div className="pointer-events-auto relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuKey((prev) => (prev === media.id ? null : media.id));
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
                              setOpenMenuKey(null);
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
                              setOpenMenuKey(null);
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
                              setOpenMenuKey(null);
                              openLightbox(photo, photo.modelId);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                            <span>View Fullscreen</span>
                          </button>

                          {photo.modelId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuKey(null);
                                navigate('model-detail', photo.modelId);
                              }}
                              className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                            >
                              <Users className="w-3.5 h-3.5 text-cyan-400" />
                              <span>View Performer</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              handleCopyPath(e, media.id, photo.url);
                              setOpenMenuKey(null);
                            }}
                            className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedKey === media.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span>{copiedKey === media.id ? 'Copied!' : 'Copy Image Path'}</span>
                          </button>

                          <div className="my-1 border-t border-zinc-800" />

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuKey(null);
                              openConfirmDelete({
                                title: 'Delete Photo?',
                                message: 'This will remove the photo from the gallery and delete its uploaded file from the project folder if stored locally.',
                                itemName: photo.description || photo.modelName || 'Photo',
                                fileUrl: photo.url,
                                onConfirm: () => deletePhoto(photo.id, photo.modelId),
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

                  {/* Bottom Gradient Hover Info */}
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                    {photo.modelName && (
                      <div className="text-xs font-bold text-cyan-400">{photo.modelName}</div>
                    )}
                    {photo.description && (
                      <p className="text-xs text-zinc-300 font-medium line-clamp-2 mt-0.5">
                        {photo.description}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                      <span className="flex items-center gap-1 text-rose-400">
                        <Heart className="w-3.5 h-3.5 fill-rose-400" />
                        <span>{photo.likes || 120}</span>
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
          <div className="py-12 text-center text-zinc-500 text-sm">
            No media releases available matching this filter.
          </div>
        )}
      </section>
    </div>
  );
};
