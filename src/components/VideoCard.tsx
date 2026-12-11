import React, { useState, useEffect } from 'react';
import { Play, Clock, Film, Star, Shield, Edit3, Trash2, HardDrive, Copy, Check, Database, MoreVertical } from 'lucide-react';
import { Video } from '../types';
import { useApp } from '../context/AppContext';
import { resolveMediaUrl, isLocalPcPath, isDatabaseVideoUrl, resolveVideoCoverUrl } from '../utils/helpers';

interface VideoCardProps {
  video: Video;
  onEdit?: (video: Video) => void;
  onDelete?: (video: Video) => void;
  showModelAvatar?: boolean;
}

export const VideoCard: React.FC<VideoCardProps> = ({ 
  video, 
  onEdit, 
  onDelete, 
  showModelAvatar = true 
}) => {
  const { blurMode, openVideoPlayer, navigate, openConfirmDelete, toggleVideoFavorite, toggleVideoVault, vaultUnlocked, openVaultModal } = useApp();
  const [isHovered, setIsHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const close = () => setIsMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [isMenuOpen]);

  const isDb = video.videoType === 'Database' || isDatabaseVideoUrl(video.url);
  const isLocal = !isDb && isLocalPcPath(video.url);

  const handleCopyPath = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (video.url) {
      navigator.clipboard.writeText(video.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className={`group relative flex flex-col rounded-2xl bg-zinc-900/60 border transition-all duration-300 hover:shadow-xl hover:shadow-black/60 hover:-translate-y-1 ${
        isMenuOpen ? 'z-30 overflow-visible' : 'overflow-hidden'
      } ${
        video.isVaulted
          ? 'border-emerald-500/50 hover:border-emerald-400'
          : 'border-zinc-800/80 hover:border-zinc-700/80'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Video Thumbnail Container */}
      <div
        onClick={() => openVideoPlayer(video)}
        className={`relative w-full aspect-video bg-zinc-950 cursor-pointer ${
          isMenuOpen ? 'overflow-visible rounded-t-2xl' : 'overflow-hidden'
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

        {/* Subtle Dark Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/20 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />

        {/* Play Icon Button Center on Hover */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className={`w-14 h-14 rounded-full bg-emerald-500/90 text-zinc-950 flex items-center justify-center shadow-lg shadow-emerald-500/40 backdrop-blur-sm transition-all duration-300 transform ${
            isHovered ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
          }`}>
            <Play className="w-6 h-6 fill-zinc-950 ml-0.5" />
          </div>
        </div>

        {/* Top Floating Action Bar */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-20">
          {/* Video Code / ID Badge, DB/Local, & Resolution */}
          <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap max-w-[calc(100%-2.75rem)]">
            <button
              onClick={(e) => {
                e.stopPropagation();
                openVideoPlayer(video);
              }}
              className="px-2 py-1 rounded-lg bg-zinc-950/90 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/40 hover:border-emerald-400 font-mono text-[11px] font-bold flex items-center gap-1.5 shadow-md shadow-black/60 transition-all cursor-pointer group/code"
              title={`Click ID ${video.code || video.id} to play video`}
            >
              <Play className="w-3 h-3 fill-current transition-transform group-hover/code:scale-110" />
              <span>{video.code || `ID-${video.id.substring(0, 6)}`}</span>
            </button>

            {isDb && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                <Database className="w-3 h-3" />
                <span className="hidden sm:inline">DB</span>
              </span>
            )}

            {isLocal && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/90 text-zinc-950 text-[10px] font-bold shadow-md backdrop-blur-sm flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                <span className="hidden sm:inline">Local PC</span>
              </span>
            )}

            {video.resolution && (
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-zinc-900/80 backdrop-blur-md border border-zinc-700/60 text-[10px] font-bold text-zinc-300 tracking-wide uppercase shadow-sm">
                {video.resolution}
              </span>
            )}
          </div>

          {/* Three-Dot Action Menu */}
          <div className="pointer-events-auto relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen((prev) => !prev);
              }}
              className={`p-1.5 rounded-lg border transition-all shadow-md cursor-pointer ${
                isMenuOpen
                  ? 'bg-zinc-800 border-emerald-500/60 text-white'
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
                    setIsMenuOpen(false);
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
                    setIsMenuOpen(false);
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
                    setIsMenuOpen(false);
                    openVideoPlayer(video);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                  <span>Play Video</span>
                </button>

                {onEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMenuOpen(false);
                      onEdit(video);
                    }}
                    className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Edit Video</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    handleCopyPath(e);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-zinc-200 hover:bg-zinc-800/80 hover:text-white transition-colors cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  )}
                  <span>{copied ? 'Copied!' : 'Copy Video URL'}</span>
                </button>

                {onDelete && (
                  <>
                    <div className="my-1 border-t border-zinc-800" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        openConfirmDelete({
                          title: 'Delete Video?',
                          message: 'This will remove the video from the performer catalog and delete any uploaded file stored in the project folder.',
                          itemName: video.title,
                          fileUrl: video.url,
                          onConfirm: () => onDelete(video),
                        });
                      }}
                      className="w-full px-3 py-2 text-xs font-medium flex items-center gap-2.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Video</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Duration Badge Bottom Right */}
        {video.duration && (
          <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-md border border-zinc-700/60 text-[11px] font-bold text-zinc-200 flex items-center gap-1 shadow-sm">
            <Clock className="w-3 h-3 text-zinc-400" />
            <span>{video.duration}</span>
          </div>
        )}
      </div>

      {/* Video Info Section */}
      <div className="p-3.5 flex items-start gap-3">
        {/* Model Avatar Overlay / Link */}
        {showModelAvatar && video.modelId ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate('model-detail', video.modelId);
            }}
            className="flex-shrink-0 relative group/avatar"
            title={`View ${video.modelName || 'Model'}'s Profile`}
          >
            <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-400 group-hover/avatar:from-emerald-400 group-hover/avatar:to-teal-300 transition-all shadow-md">
              <img
                src={resolveMediaUrl(video.modelAvatar) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                alt={video.modelName || 'Performer'}
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
          </button>
        ) : (
          <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0 text-zinc-400">
            <Film className="w-4 h-4" />
          </div>
        )}

        {/* Video & Model Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <h3
              onClick={() => openVideoPlayer(video)}
              className="font-semibold text-sm text-zinc-100 hover:text-emerald-400 transition-colors line-clamp-1 cursor-pointer"
              title={video.title}
            >
              {video.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400">
            {video.modelName && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (video.modelId) navigate('model-detail', video.modelId);
                }}
                className="font-medium text-zinc-300 hover:text-amber-400 transition-colors truncate max-w-[120px]"
              >
                {video.modelName}
              </button>
            )}
            {video.year && <span>• {video.year}</span>}
            {video.views ? <span>• {video.views.toLocaleString()} views</span> : null}
          </div>

          {video.description && (
            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1">
              {video.description}
            </p>
          )}

          {/* Quick Edit Tap Indicator */}
          {onEdit && (
            <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(video);
                }}
                className="text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3 h-3" />
                <span>Tap to Edit ✏️</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openVideoPlayer(video);
                }}
                className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
