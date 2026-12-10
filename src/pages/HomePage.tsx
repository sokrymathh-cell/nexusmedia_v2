import React, { useMemo } from 'react';
import { Play, Users, Image as ImageIcon, Heart, Clock, Star, Shield } from 'lucide-react';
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
  } = useApp();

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
                return (
                  <div
                    key={media.id}
                    onClick={() => openVideoPlayer(video)}
                    className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                      video.isVaulted
                        ? 'border-emerald-500/60 hover:border-emerald-400'
                        : 'border-zinc-800/80 hover:border-amber-500/50'
                    }`}
                  >
                    <img
                      src={resolveVideoCoverUrl(video)}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                        blurMode ? 'blur-active-media' : ''
                      }`}
                      loading="lazy"
                    />

                    {/* Top Badges & Quick Star/Vault Actions */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-10">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-amber-400 border border-amber-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm truncate">
                          <Play className="w-3 h-3 fill-amber-400 shrink-0" />
                          <span className="truncate">{video.code || 'VIDEO'}</span>
                        </span>
                        {video.resolution && (
                          <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-md border border-zinc-700/60 text-[10px] font-bold text-zinc-300 shadow-sm">
                            {video.resolution}
                          </span>
                        )}
                      </div>

                      <div className="pointer-events-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVideoFavorite(video.id, video.modelId);
                          }}
                          className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                            video.isFavorite
                              ? 'bg-amber-950/90 border-amber-500/60 text-amber-400 opacity-100'
                              : 'bg-zinc-950/90 hover:bg-amber-500 border-zinc-700/80 hover:border-amber-400 text-zinc-300 hover:text-zinc-950 opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
                          }`}
                          title={video.isFavorite ? 'Remove video from Favorites' : 'Add video to Favorites'}
                        >
                          <Star className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!vaultUnlocked) {
                              openVaultModal();
                            } else {
                              toggleVideoVault(video.id, video.modelId);
                            }
                          }}
                          className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                            video.isVaulted
                              ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-400 opacity-100'
                              : 'bg-zinc-950/90 hover:bg-emerald-500 border-zinc-700/80 hover:border-emerald-400 text-zinc-300 hover:text-zinc-950 opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
                          }`}
                          title={!vaultUnlocked ? 'Unlock Vault' : video.isVaulted ? 'Remove video from Vault' : 'Add video to Vault'}
                        >
                          <Shield className={`w-3.5 h-3.5 ${video.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : ''}`} />
                        </button>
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
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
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
              return (
                <div
                  key={media.id}
                  onClick={() => openLightbox(photo, photo.modelId)}
                  className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 ${
                    photo.isVaulted
                      ? 'border-emerald-500/60 hover:border-emerald-400'
                      : 'border-zinc-800/80 hover:border-cyan-500/50'
                  }`}
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt={photo.description || photo.modelName || 'Performer Photo'}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                      blurMode ? 'blur-active-media' : ''
                    }`}
                    loading="lazy"
                  />

                  {/* Top Badge Row & Star/Vault Actions */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-10">
                    <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-cyan-400 border border-cyan-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm">
                      <ImageIcon className="w-3 h-3" />
                      <span>PHOTO</span>
                    </span>

                    <div className="pointer-events-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePhotoFavorite(photo.id, photo.modelId);
                        }}
                        className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                          photo.isFavorite
                            ? 'bg-amber-950/90 border-amber-500/60 text-amber-400 opacity-100'
                            : 'bg-zinc-950/90 hover:bg-amber-500 border-zinc-700/80 hover:border-amber-400 text-zinc-300 hover:text-zinc-950 opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
                        }`}
                        title={photo.isFavorite ? 'Remove photo from Favorites' : 'Add photo to Favorites'}
                      >
                        <Star className={`w-3.5 h-3.5 ${photo.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!vaultUnlocked) {
                            openVaultModal();
                          } else {
                            togglePhotoVault(photo.id, photo.modelId);
                          }
                        }}
                        className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                          photo.isVaulted
                            ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-400 opacity-100'
                            : 'bg-zinc-950/90 hover:bg-emerald-500 border-zinc-700/80 hover:border-emerald-400 text-zinc-300 hover:text-zinc-950 opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
                        }`}
                        title={!vaultUnlocked ? 'Unlock Vault' : photo.isVaulted ? 'Remove photo from Vault' : 'Add photo to Vault'}
                      >
                        <Shield className={`w-3.5 h-3.5 ${photo.isVaulted ? 'fill-emerald-400/20 text-emerald-400' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Gradient Hover Info */}
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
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
