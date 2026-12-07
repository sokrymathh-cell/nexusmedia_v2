import React, { useState, useMemo } from 'react';
import { Shield, Search, ArrowUpDown, Lock, KeyRound, AlertCircle, Eye, EyeOff, Plus, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModelCard } from '../components/ModelCard';
import { getCountryFlag } from '../utils/helpers';

export const VaultPage: React.FC = () => {
  const { 
    models, 
    studios, 
    navigate, 
    vaultUnlocked, 
    unlockVault, 
    lockVault, 
    openVaultModal 
  } = useApp();

  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [unlockError, setUnlockError] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [selectedNationality, setSelectedNationality] = useState('All');
  const [selectedStudio, setSelectedStudio] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'year' | 'rating' | 'photos'>('name');

  // Handle in-page vault unlocking
  const handleInPageUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const success = unlockVault(pinInput);
    if (success) {
      setPinInput('');
      setUnlockError(false);
    } else {
      setUnlockError(true);
      setPinInput('');
    }
  };

  // Only consider models that have been flagged as vaulted
  const vaultedModels = useMemo(() => {
    return models.filter((m) => Boolean(m.isVaulted));
  }, [models]);

  // Unique nationalities among vaulted models
  const nationalities = useMemo(() => {
    const set = new Set<string>();
    vaultedModels.forEach((m) => {
      if (m.nationality) set.add(m.nationality);
    });
    return Array.from(set).sort();
  }, [vaultedModels]);

  const filteredVaultModels = useMemo(() => {
    if (!vaultUnlocked) return [];

    return vaultedModels
      .filter((m) => {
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
  }, [vaultUnlocked, vaultedModels, searchQuery, selectedRole, selectedNationality, selectedStudio, sortBy]);

  // If Vault is locked, display prompt to unlock
  if (!vaultUnlocked) {
    return (
      <div className="py-12 px-4 flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in duration-300">
        <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900/90 border border-emerald-500/30 shadow-2xl flex flex-col items-center text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
            <Shield className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-100">Vault Models is Locked</h2>
            <p className="text-xs text-zinc-400">
              Enter your secure Vault PIN to access protected models and private media. <span className="text-emerald-400 font-mono font-bold">(****)</span>
            </p>
          </div>

          <form onSubmit={handleInPageUnlock} className="w-full space-y-4">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <KeyRound className="w-4 h-4" />
              </span>
              <input
                type={showPin ? 'text' : 'password'}
                maxLength={8}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (unlockError) setUnlockError(false);
                }}
                placeholder="Enter Vault PIN (****)"
                autoFocus
                className="w-full pl-10 pr-10 py-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm font-mono text-center tracking-widest text-zinc-100 focus:border-emerald-500 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 cursor-pointer"
                title={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {unlockError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>Incorrect Vault PIN code.</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              Unlock Vault Directory
            </button>
          </form>

          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Public Directory</span>
          </button>
        </div>
      </div>
    );
  }

  // Vault is Unlocked: Show Vault Models with exact same layout as ModelsPage
  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-md shadow-emerald-500/10">
              <Shield className="w-5 h-5" />
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-zinc-100 flex items-center gap-2">
              <span>Vault Models Directory</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                UNLOCKED
              </span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {filteredVaultModels.length} Vaulted Talent
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Displaying only performers saved into your secure Vault. Private media is visible while Vault is unlocked.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={lockVault}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-all cursor-pointer"
            title="Lock Vault Now"
          >
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>Lock Vault</span>
          </button>

          <button
            onClick={() => navigate('models')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold border border-zinc-700 transition-all cursor-pointer"
            title="Browse all models to add more to vault"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add More from Directory</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar - Same look as ModelsPage */}
      <div className="p-4 md:p-5 rounded-2xl bg-zinc-900/50 backdrop-blur-md border border-zinc-800/80 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search vaulted performers by name, country, or keyword..."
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

      {/* Fixed 5-Column Grid on Vault Page (Same as ModelsPage) */}
      {filteredVaultModels.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
          {filteredVaultModels.map((model) => (
            <ModelCard key={model.id} model={model} />
          ))}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-zinc-900/30 border border-zinc-800/80 space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mx-auto text-emerald-400 border border-emerald-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-zinc-200">
            {vaultedModels.length === 0 ? 'No performers added to Vault yet' : 'No vaulted performers match your filter'}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            {vaultedModels.length === 0
              ? 'To add models to your private Vault, browse the directory and click the Shield icon on any model card or profile page.'
              : 'Try adjusting your search criteria or nationality filters.'}
          </p>
          <button
            onClick={() => {
              if (vaultedModels.length === 0) {
                navigate('models');
              } else {
                setSearchQuery('');
                setSelectedRole('All');
                setSelectedNationality('All');
                setSelectedStudio('All');
              }
            }}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            {vaultedModels.length === 0 ? 'Browse Models Directory' : 'Reset Filters'}
          </button>
        </div>
      )}
    </div>
  );
};
