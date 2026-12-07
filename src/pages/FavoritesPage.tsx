import React, { useState, useMemo } from 'react';
import { Star, Search, ArrowUpDown, Plus, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModelCard } from '../components/ModelCard';
import { getCountryFlag } from '../utils/helpers';

export const FavoritesPage: React.FC = () => {
  const { models, studios, navigate, vaultUnlocked } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [selectedNationality, setSelectedNationality] = useState('All');
  const [selectedStudio, setSelectedStudio] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'year' | 'rating' | 'photos'>('name');

  const favoriteModels = useMemo(() => {
    return models.filter((m) => Boolean(m.isFavorite) && (vaultUnlocked || !m.isVaulted));
  }, [models, vaultUnlocked]);

  const nationalities = useMemo(() => {
    const set = new Set<string>();
    favoriteModels.forEach((m) => {
      if (m.nationality) set.add(m.nationality);
    });
    return Array.from(set).sort();
  }, [favoriteModels]);

  const filteredFavorites = useMemo(() => {
    return favoriteModels
      .filter((m) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = m.name.toLowerCase().includes(q);
          const matchesNat = m.nationality?.toLowerCase().includes(q);
          const matchesTags = m.tags?.some((t) => t.toLowerCase().includes(q));
          if (!matchesName && !matchesNat && !matchesTags) return false;
        }

        if (selectedRole !== 'All') {
          if (m.role.toLowerCase() !== selectedRole.toLowerCase()) return false;
        }

        if (selectedNationality !== 'All') {
          if (m.nationality !== selectedNationality) return false;
        }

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
  }, [favoriteModels, searchQuery, selectedRole, selectedNationality, selectedStudio, sortBy]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-md shadow-amber-500/10">
              <Star className="w-5 h-5 fill-amber-400" />
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-zinc-100">
              Favorite Models
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-xs font-bold text-amber-300">
              {filteredFavorites.length} Favorited
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Quick access to your starred performers. Click the star icon on any model card or detail page to add or remove favorites.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold border border-zinc-700 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Browse Directory</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 md:p-5 rounded-2xl bg-zinc-900/50 backdrop-blur-md border border-zinc-800/80 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search favorite performers by name, country, or keyword..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-sm text-zinc-200 placeholder-zinc-500 focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-950/80 border border-zinc-800/90 rounded-xl overflow-x-auto">
            {['All', 'Actress', 'Actor', 'Model'].map((role) => (
              <button
                key={role}
                onClick={() => setSelectedRole(role)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  selectedRole === role
                    ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm shadow-amber-500/20'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-800/60 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400 font-medium">Country:</span>
            <select
              value={selectedNationality}
              onChange={(e) => setSelectedNationality(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-amber-500/60 transition-colors cursor-pointer"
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

          <div className="flex items-center gap-2">
            <span className="text-zinc-400 font-medium">Studio:</span>
            <select
              value={selectedStudio}
              onChange={(e) => setSelectedStudio(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-amber-500/60 transition-colors cursor-pointer"
            >
              <option value="All">All Studios</option>
              {studios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
            <span className="text-zinc-400 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 outline-none focus:border-amber-500/60 transition-colors cursor-pointer"
            >
              <option value="name">Alphabetical (A-Z)</option>
              <option value="year">Birth Year (Youngest)</option>
              <option value="rating">Rating & Popularity</option>
              <option value="photos">Most Media Content</option>
            </select>
          </div>
        </div>
      </div>

      {/* 5-Column Grid */}
      {filteredFavorites.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
          {filteredFavorites.map((model) => (
            <ModelCard key={model.id} model={model} />
          ))}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mx-auto text-amber-400 border border-amber-500/20">
            <Star className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-zinc-200">
            {favoriteModels.length === 0 ? 'No favorite models added yet' : 'No favorite models match your filter'}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            {favoriteModels.length === 0
              ? 'Browse the Models directory and click the Star icon on any performer card or profile page to add them to Favorites.'
              : 'Try adjusting your search criteria or nationality filters.'}
          </p>
          <button
            onClick={() => {
              if (favoriteModels.length === 0) {
                navigate('models');
              } else {
                setSearchQuery('');
                setSelectedRole('All');
                setSelectedNationality('All');
                setSelectedStudio('All');
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{favoriteModels.length === 0 ? 'Browse Models Directory' : 'Reset Filters'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
