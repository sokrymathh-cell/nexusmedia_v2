import React from 'react';
import { Film, Users, Building2, ExternalLink, Calendar, MapPin } from 'lucide-react';
import { Studio } from '../types';
import { useApp } from '../context/AppContext';

interface StudioCardProps {
  studio: Studio;
}

export const StudioCard: React.FC<StudioCardProps> = ({ studio }) => {
  const { models, navigate } = useApp();

  // Find models associated with this studio
  const studioModels = models.filter((m) => m.studioId === studio.id);
  const totalVideos = studioModels.reduce((acc, m) => acc + (m.videos?.length || 0), 0);

  return (
    <div className="group flex flex-col justify-between p-5 rounded-2xl bg-zinc-900/50 hover:bg-zinc-900/90 border border-zinc-800/80 hover:border-amber-500/40 transition-all duration-300 hover:shadow-xl hover:shadow-amber-500/5 hover:-translate-y-1">
      <div>
        {/* Top: Studio Logo & Basic Info */}
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-700/80 p-0.5 shadow-md flex-shrink-0 group-hover:border-amber-500/50 transition-colors">
            <img
              src={studio.logoUrl || 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&auto=format&fit=crop&q=80'}
              alt={studio.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-base text-zinc-100 group-hover:text-amber-400 transition-colors truncate">
              {studio.name}
            </h3>

            <div className="flex items-center gap-1.5 mt-1 text-xs text-zinc-400">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Role: <strong className="text-zinc-200">{studio.role || 'Production'}</strong></span>
            </div>

            <div className="flex items-center gap-3 mt-1.5 text-[11px] text-zinc-500">
              {studio.country && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-zinc-400" />
                  {studio.country}
                </span>
              )}
              {studio.foundedYear && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-zinc-400" />
                  Est. {studio.foundedYear}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Description Snippet */}
        {studio.description && (
          <p className="mt-3.5 text-xs text-zinc-400 leading-relaxed line-clamp-2">
            {studio.description}
          </p>
        )}

        {/* Talent Roster Avatar Thumbnails */}
        {studioModels.length > 0 && (
          <div className="mt-4 pt-3 border-t border-zinc-800/60">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
              <span className="font-medium text-zinc-300">Signed Talent ({studioModels.length})</span>
              <span className="text-[11px] text-zinc-500">{totalVideos} productions</span>
            </div>
            <div className="flex items-center -space-x-2 overflow-hidden py-1">
              {studioModels.slice(0, 5).map((m) => (
                <button
                  key={m.id}
                  onClick={() => navigate('model-detail', m.id)}
                  className="relative w-8 h-8 rounded-full border-2 border-zinc-900 overflow-hidden hover:scale-110 hover:z-10 transition-transform"
                  title={m.name}
                >
                  <img
                    src={m.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
              {studioModels.length > 5 && (
                <div className="w-8 h-8 rounded-full bg-zinc-800 border-2 border-zinc-900 flex items-center justify-center text-[10px] font-bold text-zinc-300">
                  +{studioModels.length - 5}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-4 pt-3 border-t border-zinc-800/60 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            {studioModels.length} Models
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Film className="w-3.5 h-3.5 text-amber-400" />
            {totalVideos} Videos
          </span>
        </div>

        <button
          onClick={() => navigate('models')}
          className="px-3 py-1 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-300 border border-zinc-700/60 hover:border-amber-500/40 transition-all"
        >
          View Talent
        </button>
      </div>
    </div>
  );
};
