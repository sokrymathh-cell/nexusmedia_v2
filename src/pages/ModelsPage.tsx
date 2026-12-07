import React, { useState, useMemo } from 'react';
import { Users, Search, Filter, Plus, Sparkles, SlidersHorizontal, ArrowUpDown, Database, RefreshCw, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModelCard } from '../components/ModelCard';
import { getCountryFlag } from '../utils/helpers';

export const ModelsPage: React.FC = () => {
  const { models, studios, navigate, refreshFromDatabase, isDbLoading, vaultUnlocked, openVaultModal } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [selectedNationality, setSelectedNationality] = useState('All');
  const [selectedStudio, setSelectedStudio] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'year' | 'rating' | 'photos'>('name');

  // Unique nationalities
  const nationalities = useMemo(() => {
    const set = new Set<string>();
    models.forEach((m) => {
      if (m.nationality) set.add(m.nationality);
    });
    return Array.from(set).sort();
  }, [models]);

  const filteredModels = useMemo(() => {
    return models
      .filter((m) => {
        // Vault filter
        if (selectedRole === 'Vault') {
          return Boolean(m.isVaulted);
        }

        // If vault is locked, vaulted models are hidden
        if (!vaultUnlocked && m.isVaulted) {
          return false;
        }

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = m.name.toLowerCase().includes(q);
          const matchesNat = m.nationality?.toLowerCase().includes(q);
          const matchesTags = m.tags?.some((t) => t.toLowerCase().includes(q));
          if (!matchesName && !matchesNat && !matchesTags) return false;
        }

        // Role filter
        if (selectedRole !== 'All') {
          if (m.role.toLowerCase() !== selectedRole.toLowerCase()) return false;
        }

        // Nationality filter
        if (selectedNationality !== 'All') {
          if (m.nationality !== selectedNationality) return false;
        }

        // Studio filter
        if (selectedStudio !== 'All') {
          if (m.studioId !== selectedStudio) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'year') return (b.birthYear || 0) - (a.birthYear || 0);
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        if (sortBy === 'photos') return (b.photos?.length || 0) - (a.photos?.length || 0);
        return 0;
      });
  }, [models, searchQuery, selectedRole, selectedNationality, selectedStudio, sortBy, vaultUnlocked]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-zinc-100">
              Actors & Models Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {filteredModels.length} Talent
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 font-mono">
              <Database className="w-3 h-3 text-emerald-400" />
              <span>Collection:</span>
              <span className="text-emerald-400 font-bold">models</span>
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Browse {filteredModels.length} of {models.length} registered performers, verified talents, and international stars synced from database.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => refreshFromDatabase()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-emerald-400 border border-zinc-800 transition-all cursor-pointer"
            title="Refresh models directly from database collection"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isDbLoading ? 'animate-spin text-emerald-400' : ''}`} />
            <span>Sync DB</span>
          </button>

          <button
            onClick={() => navigate('admin')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Performer</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar - Clean Look */}
      <div className="p-4 md:p-5 rounded-2xl bg-zinc-900/50 backdrop-blur-md border border-zinc-800/80 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, nationality, or keyword..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-sm text-zinc-200 placeholder-zinc-500 focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 outline-none transition-all"
            />
          </div>

          {/* Role Selector */}
          <div className="flex items-center gap-1 p-1 bg-zinc-950/80 border border-zinc-800/90 rounded-xl overflow-x-auto">
            {['All', 'Actress', 'Actor', 'Model'].map((role) => (
              <button
                key={role}
                onClick={() => setSelectedRole(role)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  selectedRole === role
                    ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm shadow-emerald-500/20'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                {role}
              </button>
            ))}

            {/* Vault Filter Tab */}
            <button
              onClick={() => {
                if (!vaultUnlocked) {
                  openVaultModal();
                } else {
                  setSelectedRole(selectedRole === 'Vault' ? 'All' : 'Vault');
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                selectedRole === 'Vault'
                  ? 'bg-emerald-500 text-zinc-950 font-bold shadow-sm shadow-emerald-500/20'
                  : vaultUnlocked
                  ? 'text-emerald-400 hover:bg-emerald-500/10'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900'
              }`}
              title={vaultUnlocked ? 'Filter Vault models' : 'Click to unlock Vault with PIN code'}
            >
              <Shield className={`w-3.5 h-3.5 ${vaultUnlocked ? 'text-emerald-400' : 'text-zinc-500'}`} />
              <span>Vault {vaultUnlocked ? `(${models.filter(m => m.isVaulted).length})` : '🔒'}</span>
            </button>
          </div>
        </div>

        {/* Dropdowns & Filters Row */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-800/60 text-xs">
          {/* Nationality Filter with Flags */}
          <div className="flex items-center gap-2">
            <span className="text-zinc-400 font-medium">Country:</span>
            <select
              value={selectedNationality}
              onChange={(e) => setSelectedNationality(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
            >
              <option value="All">🌐 All Countries</option>
              {nationalities.map((nat) => {
                const f = getCountryFlag(nat);
                return (
                  <option key={nat} value={nat}>
                    {f} {nat}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Studio Filter */}
          <div className="flex items-center gap-2">
            <span className="text-zinc-400 font-medium">Studio:</span>
            <select
              value={selectedStudio}
              onChange={(e) => setSelectedStudio(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
            >
              <option value="All">All Studios</option>
              {studios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="flex items-center gap-2 sm:ml-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
            <span className="text-zinc-400 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-emerald-500/60 transition-colors cursor-pointer"
            >
              <option value="name">Alphabetical (A-Z)</option>
              <option value="year">Birth Year (Youngest)</option>
              <option value="rating">Rating & Popularity</option>
              <option value="photos">Most Media Content</option>
            </select>
          </div>
        </div>
      </div>

      {/* Fixed 5-Column Grid on Models Page */}
      {filteredModels.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
          {filteredModels.map((model) => (
            <ModelCard key={model.id} model={model} />
          ))}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
            <Users className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-zinc-300">
            No performers found
          </p>
          <p className="text-xs text-zinc-500">
            Try adjusting your search criteria or nationality filters.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedRole('All');
              setSelectedNationality('All');
              setSelectedStudio('All');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-semibold hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};
