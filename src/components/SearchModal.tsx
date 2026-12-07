import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  Users,
  Film,
  Building2,
  ArrowRight,
  AlertTriangle,
  Sparkles,
  CopyCheck,
  Edit3,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CountryFlag } from './CountryFlag';
import { resolveMediaUrl } from '../utils/helpers';
import { findModelNameMatches, findCatalogDuplicatePairs } from '../utils/modelSimilarity';

export const SearchModal: React.FC = () => {
  const {
    searchModalOpen,
    closeSearchModal,
    models,
    studios,
    allVideos,
    navigate,
    openVideoPlayer,
    openEditModel,
    vaultUnlocked,
  } = useApp();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'search' | 'duplicates'>('search');
  const [dupFilter, setDupFilter] = useState<'all' | 'exact' | 'similar'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchModalOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = 'hidden';
    } else {
      setQuery('');
      setActiveTab('search');
      setDupFilter('all');
      document.body.style.overflow = 'auto';
    }
  }, [searchModalOpen]);

  const visibleModels = useMemo(
    () => models.filter((m) => vaultUnlocked || !m.isVaulted),
    [models, vaultUnlocked]
  );

  const nameMatchAnalysis = useMemo(
    () => findModelNameMatches(query, models, { includeVaulted: vaultUnlocked }),
    [query, models, vaultUnlocked]
  );

  const catalogDuplicatePairs = useMemo(
    () => findCatalogDuplicatePairs(models, vaultUnlocked),
    [models, vaultUnlocked]
  );

  const filteredDuplicatePairs = useMemo(() => {
    if (dupFilter === 'exact') {
      return catalogDuplicatePairs.filter((p) => p.matchType === 'exact' || p.matchType === 'normalized');
    }
    if (dupFilter === 'similar') {
      return catalogDuplicatePairs.filter((p) => p.matchType === 'similar');
    }
    return catalogDuplicatePairs;
  }, [catalogDuplicatePairs, dupFilter]);

  if (!searchModalOpen) return null;

  const cleanQuery = query.toLowerCase().trim();

  const matchingModels = cleanQuery
    ? visibleModels.filter(
        (m) =>
          m.name.toLowerCase().includes(cleanQuery) ||
          m.nationality?.toLowerCase().includes(cleanQuery) ||
          m.role.toLowerCase().includes(cleanQuery) ||
          m.tags?.some((t) => t.toLowerCase().includes(cleanQuery))
      )
    : [];

  // Similar models that weren't already in direct substring matchingModels (or highlight all similar ones)
  const directModelIds = new Set(matchingModels.map((m) => m.id));
  const extraSimilarModels = nameMatchAnalysis.similar.filter((item) => !directModelIds.has(item.model.id));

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

  const totalResults =
    matchingModels.length +
    extraSimilarModels.length +
    matchingVideos.length +
    matchingStudios.length;

  const exactDupCount = catalogDuplicatePairs.filter(
    (p) => p.matchType === 'exact' || p.matchType === 'normalized'
  ).length;
  const similarPairCount = catalogDuplicatePairs.filter((p) => p.matchType === 'similar').length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-150">
      {/* Backdrop */}
      <div className="absolute inset-0" onClick={closeSearchModal} />

      {/* Search Dialog Box */}
      <div className="relative z-10 w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl shadow-black/80 overflow-hidden flex flex-col max-h-[84vh]">
        {/* Mode Switcher Tabs */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-zinc-800/80 bg-zinc-950/80">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('search')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'search'
                  ? 'bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search & Check Name</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('duplicates')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'duplicates'
                  ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              <CopyCheck className="w-3.5 h-3.5" />
              <span>Duplicate & Similar Models</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold ${
                  activeTab === 'duplicates'
                    ? 'bg-zinc-950/20 text-zinc-950'
                    : catalogDuplicatePairs.length > 0
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {catalogDuplicatePairs.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={closeSearchModal}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input Bar (when in Search tab) */}
        {activeTab === 'search' && (
          <div className="flex items-center px-4 py-3.5 border-b border-zinc-800 bg-zinc-950/60">
            <Search className="w-5 h-5 text-emerald-400 mr-3 flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type model name to search or check duplicates & similar names..."
              className="w-full bg-transparent text-zinc-100 placeholder-zinc-500 text-sm md:text-base outline-none font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-1 rounded-full text-zinc-400 hover:text-white mr-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <kbd className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-zinc-400 border border-zinc-700">
              ESC
            </kbd>
          </div>
        )}

        {/* Body Content */}
        {activeTab === 'search' ? (
          <div className="overflow-y-auto p-4 space-y-5">
            {!query ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-zinc-400 text-sm">
                  Type a model name, nationality, video title, or studio to search and check for similar names.
                </p>
                {catalogDuplicatePairs.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('duplicates')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      Found {exactDupCount} exact & {similarPairCount} similar model name pair(s) — Click to review
                    </span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>No duplicate or similar model names detected in catalog</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Exact Duplicate Name Alert */}
                {nameMatchAnalysis.duplicates.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>
                        Exact / Normalized Duplicate Model Name Found ({nameMatchAnalysis.duplicates.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nameMatchAnalysis.duplicates.map(({ model: m, reason }) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            closeSearchModal();
                            navigate('model-detail', m.id);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950/80 hover:bg-zinc-900 border border-rose-500/30 text-left transition-all cursor-pointer"
                        >
                          <img
                            src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={m.name}
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-zinc-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-rose-200 truncate">{m.name}</div>
                            <div className="text-[10px] text-rose-400/90 truncate">{reason}</div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Similar Model Name Notice (Inform user about similar names even on typos) */}
                {nameMatchAnalysis.similar.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        Similar Model Names Found ({nameMatchAnalysis.similar.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nameMatchAnalysis.similar.slice(0, 6).map(({ model: m, similarity, reason }) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            closeSearchModal();
                            navigate('model-detail', m.id);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950/80 hover:bg-zinc-900 border border-amber-500/30 text-left transition-all cursor-pointer"
                        >
                          <img
                            src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                            alt={m.name}
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-zinc-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-zinc-100 truncate">{m.name}</span>
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold shrink-0">
                                {similarity}%
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {reason} • {m.role}
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {totalResults === 0 && nameMatchAnalysis.duplicates.length === 0 ? (
                  <div className="py-8 text-center text-zinc-400 text-sm">
                    No matching or similar records found for "{query}".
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
                              className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-emerald-500/40 text-left transition-all group cursor-pointer"
                            >
                              <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                                <img
                                  src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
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
                              className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-amber-500/40 text-left transition-all group cursor-pointer"
                            >
                              <div className="w-14 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                                <img
                                  src={resolveMediaUrl(v.thumbnailUrl)}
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
                              className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-cyan-500/40 text-left transition-all group cursor-pointer"
                            >
                              <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-700">
                                <img
                                  src={resolveMediaUrl(s.logoUrl) || ''}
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
              </>
            )}
          </div>
        ) : (
          /* Duplicate & Similar Models Scanner Tab */
          <div className="overflow-y-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
              <div className="text-xs text-zinc-400">
                Scanning <span className="text-zinc-200 font-bold">{visibleModels.length}</span> visible models for exact duplicates and similar names
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setDupFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    dupFilter === 'all' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All ({catalogDuplicatePairs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDupFilter('exact')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    dupFilter === 'exact' ? 'bg-rose-500/20 text-rose-300' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Duplicates ({exactDupCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDupFilter('similar')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    dupFilter === 'similar' ? 'bg-amber-500/20 text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Similar ({similarPairCount})
                </button>
              </div>
            </div>

            {filteredDuplicatePairs.length === 0 ? (
              <div className="py-12 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-zinc-200">
                  No {dupFilter === 'all' ? 'duplicate or similar' : dupFilter} model names found
                </p>
                <p className="text-xs text-zinc-400">
                  All {visibleModels.length} scanned models have distinct names.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDuplicatePairs.map((pair) => {
                  const isDup = pair.matchType === 'exact' || pair.matchType === 'normalized';
                  return (
                    <div
                      key={pair.id}
                      className={`p-3 rounded-2xl border space-y-2.5 ${
                        isDup
                          ? 'bg-rose-500/10 border-rose-500/30'
                          : 'bg-amber-500/10 border-amber-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold ${
                            isDup ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{isDup ? 'Duplicate Model Name' : 'Similar Model Name'}</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                            isDup
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                          }`}
                        >
                          {pair.similarity}% • {pair.reason}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[pair.modelA, pair.modelB].map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950/85 border border-zinc-800"
                          >
                            <img
                              src={resolveMediaUrl(m.avatarUrl) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                              alt={m.name}
                              className="w-10 h-10 rounded-full object-cover shrink-0 border border-zinc-700"
                            />
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => {
                                  closeSearchModal();
                                  navigate('model-detail', m.id);
                                }}
                                className="text-xs font-bold text-zinc-100 hover:text-emerald-400 truncate block text-left w-full cursor-pointer"
                              >
                                {m.name}
                              </button>
                              <div className="text-[10px] text-zinc-400 truncate">
                                {m.role} • {m.photos?.length || 0} photos • {m.videos?.length || 0} videos
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                closeSearchModal();
                                openEditModel(m);
                              }}
                              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white shrink-0 cursor-pointer"
                              title={`Edit ${m.name}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
