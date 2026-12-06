import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Users, Film, Building2, Image as ImageIcon, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CountryFlag } from './CountryFlag';

export const SearchModal: React.FC = () => {
  const { searchModalOpen, closeSearchModal, models, studios, allVideos, navigate, openVideoPlayer } = useApp();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchModalOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = 'hidden';
    } else {
      setQuery('');
      document.body.style.overflow = 'auto';
    }
  }, [searchModalOpen]);

  if (!searchModalOpen) return null;

  const cleanQuery = query.toLowerCase().trim();

  const matchingModels = cleanQuery
    ? models.filter(
        (m) =>
          m.name.toLowerCase().includes(cleanQuery) ||
          m.nationality?.toLowerCase().includes(cleanQuery) ||
          m.role.toLowerCase().includes(cleanQuery) ||
          m.tags?.some((t) => t.toLowerCase().includes(cleanQuery))
      )
    : [];

  const matchingVideos = cleanQuery
    ? allVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(cleanQuery) ||
          v.modelName?.toLowerCase().includes(cleanQuery)
      )
    : [];

  const matchingStudios = cleanQuery
    ? studios.filter(
        (s) =>
          s.name.toLowerCase().includes(cleanQuery) ||
          s.role?.toLowerCase().includes(cleanQuery) ||
          s.description?.toLowerCase().includes(cleanQuery)
      )
    : [];

  const totalResults = matchingModels.length + matchingVideos.length + matchingStudios.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-150">
      {/* Backdrop */}
      <div className="absolute inset-0" onClick={closeSearchModal} />

      {/* Search Dialog Box */}
      <div className="relative z-10 w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl shadow-black/80 overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-zinc-800 bg-zinc-950/60">
          <Search className="w-5 h-5 text-emerald-400 mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actors, models, videos, studios..."
            className="w-full bg-transparent text-zinc-100 placeholder-zinc-500 text-sm md:text-base outline-none font-medium"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-full text-zinc-400 hover:text-white mr-2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-zinc-400 border border-zinc-700">
            ESC
          </kbd>
        </div>

        {/* Results Container */}
        <div className="overflow-y-auto p-4 space-y-6">
          {!query ? (
            <div className="py-8 text-center text-zinc-500 text-sm">
              Type a name, nationality, video title, or studio to find talent.
            </div>
          ) : totalResults === 0 ? (
            <div className="py-8 text-center text-zinc-400 text-sm">
              No matching records found for "{query}".
            </div>
          ) : (
            <>
              {/* Models / Actors Results */}
              {matchingModels.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2.5 px-2">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Actors & Models ({matchingModels.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchingModels.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          closeSearchModal();
                          navigate('model-detail', m.id);
                        }}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-emerald-500/40 text-left transition-all group"
                      >
                        <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                          <img
                            src={m.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={m.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-zinc-200 group-hover:text-emerald-400 transition-colors truncate">
                            {m.name}
                          </div>
                          <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                            <span>{m.role}</span>
                            <span>•</span>
                            {m.nationality && <CountryFlag nationality={m.nationality} size="xs" />}
                            <span>{m.nationality || 'International'}</span>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Videos Results */}
              {matchingVideos.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2.5 px-2">
                    <Film className="w-3.5 h-3.5 text-amber-400" />
                    <span>Videos ({matchingVideos.length})</span>
                  </div>
                  <div className="space-y-2">
                    {matchingVideos.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => {
                          closeSearchModal();
                          openVideoPlayer(v);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-amber-500/40 text-left transition-all group"
                      >
                        <div className="w-14 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] font-bold">
                              {v.code || `ID-${v.id.substring(0, 6)}`}
                            </span>
                            <span className="text-sm font-semibold text-zinc-200 group-hover:text-amber-400 transition-colors truncate">
                              {v.title}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-500 mt-0.5">
                            {v.modelName} {v.duration ? `• ${v.duration}` : ''}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Studios Results */}
              {matchingStudios.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2.5 px-2">
                    <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Studios ({matchingStudios.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchingStudios.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          closeSearchModal();
                          navigate('studios');
                        }}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-cyan-500/40 text-left transition-all group"
                      >
                        <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                          <img
                            src={s.logoUrl || ''}
                            alt={s.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-zinc-200 group-hover:text-cyan-400 transition-colors truncate">
                            {s.name}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {s.role || 'Production'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
