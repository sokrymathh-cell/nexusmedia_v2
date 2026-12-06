import React from 'react';
import { Calendar, Film, Image as ImageIcon, Edit3 } from 'lucide-react';
import { Model } from '../types';
import { useApp } from '../context/AppContext';
import { calculateAge, resolveMediaUrl } from '../utils/helpers';
import { CountryFlag } from './CountryFlag';

interface ModelCardProps {
  model: Model;
}

export const ModelCard: React.FC<ModelCardProps> = ({ model }) => {
  const { navigate, openEditModel, blurMode } = useApp();
  const age = calculateAge(model.birthYear);

  return (
    <div
      onClick={() => navigate('model-detail', model.id)}
      className="group relative flex flex-col items-center text-center min-w-0 w-full p-3.5 sm:p-4 md:p-5 rounded-3xl bg-zinc-900/50 hover:bg-zinc-900/95 border border-zinc-800/80 hover:border-emerald-500/50 backdrop-blur-md transition-all duration-300 cursor-pointer hover:shadow-2xl hover:shadow-emerald-500/15 hover:-translate-y-1.5"
    >
      {/* Quick Edit Overlay Button on Hover */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openEditModel(model);
        }}
        className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 p-1.5 sm:p-2 rounded-xl bg-zinc-950/90 hover:bg-emerald-500 border border-zinc-700/80 hover:border-emerald-400 text-zinc-400 hover:text-zinc-950 transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10 shadow-lg cursor-pointer"
        title={`Edit ${model.name}`}
      >
        <Edit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </button>

      {/* Responsive Glowing Circular Profile Avatar */}
      <div className="relative mb-3 sm:mb-3.5 flex justify-center items-center w-full">
        <div className="relative w-full max-w-[140px] sm:max-w-[164px] md:max-w-[180px] lg:max-w-[196px] xl:max-w-[216px] aspect-square">
          <div className="w-full h-full rounded-full p-[3px] bg-gradient-to-tr from-zinc-700 via-zinc-800 to-zinc-700 group-hover:from-emerald-400 group-hover:via-teal-400 group-hover:to-cyan-400 transition-all duration-500 shadow-xl group-hover:shadow-emerald-500/30">
            <div className="w-full h-full rounded-full overflow-hidden bg-zinc-950">
              <img
                src={
                  resolveMediaUrl(model.avatarUrl) ||
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80'
                }
                alt={model.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105 ${blurMode ? 'blur-active-media' : ''
                  }`}
                loading="lazy"
              />
            </div>
          </div>

          {/* Small-side Floating Country Flag Badge */}
          {model.nationality && (
            <div
              className="absolute bottom-0 right-0 sm:right-1 px-1.5 py-0.5 min-w-7 sm:min-w-8 h-7 sm:h-8 rounded-full bg-zinc-950 border-2 border-zinc-800 flex items-center justify-center text-xs sm:text-sm shadow-xl group-hover:scale-110 group-hover:border-emerald-500/60 transition-all z-10"
              title={model.nationality || 'Nationality'}
            >
              <CountryFlag nationality={model.nationality} size="xs" />
            </div>
          )}
        </div>
      </div>

      {/* Performer Name */}
      <h3 className="font-bold text-base md:text-lg text-zinc-100 group-hover:text-emerald-400 transition-colors truncate max-w-full tracking-tight">
        {model.name}
      </h3>

      {/* Role Pill */}
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
        <span className="px-2.5 py-0.5 rounded-full bg-zinc-800/80 border border-zinc-700/60 text-zinc-300 font-semibold">
          {model.role || 'Actress'}
        </span>
      </div>

      {/* Nationality & Birth Year Details */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
        {model.nationality && (
          <span className="text-zinc-300 font-medium flex items-center gap-1.5">
            <CountryFlag nationality={model.nationality} size="xs" />
            <span>{model.nationality}</span>
          </span>
        )}

        {model.birthYear && (
          <span className="flex items-center gap-1 text-zinc-400">
            <Calendar className="w-3.5 h-3.5 text-zinc-500" />
            <span>{model.birthYear}</span>
            {age && <span className="text-zinc-500 font-mono">({age}y)</span>}
          </span>
        )}
      </div>

      {/* Media Count Footer Indicators */}
      <div className="mt-3.5 pt-3 w-full border-t border-zinc-800/70 flex items-center justify-center gap-4 text-xs text-zinc-400 group-hover:text-zinc-300 transition-colors font-medium">
        <span className="flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span>{model.photos?.length || 0}</span>
        </span>
        <span className="text-zinc-600">•</span>
        <span className="flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-amber-400" />
          <span>{model.videos?.length || 0}</span>
        </span>
      </div>
    </div>
  );
};