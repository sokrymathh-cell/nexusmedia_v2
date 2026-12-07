import React, { useState, useMemo } from 'react';
import { Film, Play, Users, ArrowRight, Flame, Image as ImageIcon, Heart, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModelCard } from '../components/ModelCard';
import { resolveMediaUrl } from '../utils/helpers';
import { Photo, Video } from '../types';

export const HomePage: React.FC = () => {
  const { allVideos, allPhotos, models, navigate, openVideoPlayer, openLightbox, blurMode, vaultUnlocked } = useApp();
  const [activeFilter, setActiveFilter] = useState<'all' | 'videos' | 'photos' | '4k' | 'recent'>('all');

  const visibleModels = useMemo(() => {
    return vaultUnlocked ? models : models.filter((m) => !m.isVaulted);
  }, [models, vaultUnlocked]);

  const featuredVideo = allVideos[0];
  const spotlightModels = visibleModels.slice(0, 6);

  // Merged Media (Images & Videos) in one unified list
  const mergedMedia = useMemo(() => {
    let videos = allVideos;
    if (activeFilter === '4k') videos = allVideos.filter((v) => v.resolution?.includes('4K'));
    if (activeFilter === 'recent') videos = allVideos.filter((v) => (v.year || 0) >= 2024);

    let photos = allPhotos;

    if (activeFilter === 'videos' || activeFilter === '4k' || activeFilter === 'recent') {
      return videos.map((v) => ({ kind: 'video' as const, item: v, id: `vid-${v.id}` }));
    }
    if (activeFilter === 'photos') {
      return photos.map((p) => ({ kind: 'photo' as const, item: p, id: `pho-${p.id}` }));
    }

    // Default 'all': Interleave videos and photos for unified merged stream
    const list: Array<
      | { kind: 'video'; item: Video; id: string }
      | { kind: 'photo'; item: Photo; id: string }
    > = [];
    const maxLen = Math.max(videos.length, photos.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < videos.length) list.push({ kind: 'video', item: videos[i], id: `vid-${videos[i].id}` });
      if (i < photos.length) list.push({ kind: 'photo', item: photos[i], id: `pho-${photos[i].id}` });
    }
    return list;
  }, [allVideos, allPhotos, activeFilter]);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      {/* Featured Spotlight Banner */}
      {featuredVideo && (
        <div className="relative rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800/80 shadow-2xl group">
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] md:aspect-[21/9] min-h-[260px] sm:min-h-[300px] md:min-h-[380px] bg-zinc-950 overflow-hidden">
            <img
              src={featuredVideo.thumbnailUrl}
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

      {/* Top Performers Preview Carousel */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-orange-500/10 text-orange-400 shrink-0">
              <Flame className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg md:text-xl font-bold text-zinc-100">
                Trending Talent
              </h2>
              <p className="text-xs text-zinc-400 truncate sm:whitespace-normal">
                Popular performers and rising stars in the directory
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 group whitespace-nowrap shrink-0"
          >
            <span>View All Models ({visibleModels.length})</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 md:gap-5">
          {spotlightModels.map((model) => (
            <ModelCard key={model.id} model={model} />
          ))}
        </div>
      </section>

      {/* Video & Media Releases Grid Section */}
      <section className="space-y-5 pt-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 shrink-0">
              <Film className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg md:text-xl font-bold text-zinc-100">
                Media & Video Releases
              </h2>
              <p className="text-xs text-zinc-400">
                Showing {mergedMedia.length} videos and photos merged in one feed
              </p>
            </div>
          </div>

          {/* Quick Filter Tabs & Explore All Button */}
          <div className="flex items-center gap-3 w-full lg:w-auto min-w-0">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/90 border border-zinc-800 w-full sm:w-auto max-w-full overflow-x-auto">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeFilter === 'all'
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All Media ({allVideos.length + allPhotos.length})
              </button>
              <button
                onClick={() => setActiveFilter('videos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeFilter === 'videos'
                    ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Videos ({allVideos.length})
              </button>
              <button
                onClick={() => setActiveFilter('photos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeFilter === 'photos'
                    ? 'bg-cyan-500 text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Photos ({allPhotos.length})
              </button>
              <button
                onClick={() => setActiveFilter('4k')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeFilter === '4k'
                    ? 'bg-emerald-500/20 text-emerald-400 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                4K Ultra HD
              </button>
              <button
                onClick={() => setActiveFilter('recent')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeFilter === 'recent'
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Latest 2024
              </button>
            </div>

            <button
              onClick={() => navigate('videos')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30 transition-all group cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore All</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Unified Grid (Videos & Photos Merged in One Div) */}
        {mergedMedia.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {mergedMedia.map((media) => {
              if (media.kind === 'video') {
                const video = media.item;
                return (
                  <div
                    key={media.id}
                    onClick={() => openVideoPlayer(video)}
                    className="group relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800/80 cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl hover:border-amber-500/50 transition-all duration-300 hover:-translate-y-1"
                  >
                    <img
                      src={resolveMediaUrl(video.thumbnailUrl) || 'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&auto=format&fit=crop&q=80'}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                        blurMode ? 'blur-active-media' : ''
                      }`}
                      loading="lazy"
                    />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-amber-400 border border-amber-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm">
                        <Play className="w-3 h-3 fill-amber-400" />
                        <span>{video.code || 'VIDEO'}</span>
                      </span>
                      {video.resolution && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-md border border-zinc-700/60 text-[10px] font-bold text-zinc-300 shadow-sm">
                          {video.resolution}
                        </span>
                      )}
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
                  className="group relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800/80 cursor-pointer aspect-[3/4] shadow-lg hover:shadow-2xl hover:border-cyan-500/50 transition-all duration-300 hover:-translate-y-1"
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

                  {/* Top Badge Row */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
                    <span className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-cyan-400 border border-cyan-500/40 font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-md backdrop-blur-sm">
                      <ImageIcon className="w-3 h-3" />
                      <span>PHOTO</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-md border border-zinc-700/60 text-[11px] font-bold text-rose-400 flex items-center gap-1 shadow-sm">
                      <Heart className="w-3 h-3 fill-rose-400" />
                      <span>{photo.likes || 120}</span>
                    </span>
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
