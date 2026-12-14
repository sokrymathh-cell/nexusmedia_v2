import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Eye, EyeOff, Search, Plus, ShieldCheck, Maximize, Minimize, Video, Database, RefreshCw, Clapperboard, Shield, Lock, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { findCatalogDuplicatePairs } from '../utils/modelSimilarity';

export const Header: React.FC = () => {
  const { 
    blurMode, 
    toggleBlurMode, 
    openSearchModal, 
    navigate, 
    currentRoute,
    isDbLoading,
    isDbSaving,
    isDbSource,
    dbSyncStatus,
    refreshFromDatabase,
    vaultUnlocked,
    openVaultModal,
    lockApp,
    models
  } = useApp();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showVersion, setShowVersion] = useState(false);
  const versionRef = useRef<HTMLDivElement | null>(null);

  const duplicateSummary = useMemo(() => {
    const pairs = findCatalogDuplicatePairs(models, vaultUnlocked);
    const exactCount = pairs.filter((p) => p.matchType === 'exact' || p.matchType === 'normalized').length;
    const similarCount = pairs.filter((p) => p.matchType === 'similar').length;
    return { total: pairs.length, exactCount, similarCount };
  }, [models, vaultUnlocked]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!showVersion) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (versionRef.current && !versionRef.current.contains(event.target as Node)) {
        setShowVersion(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowVersion(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showVersion]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  return (
    <header className="fixed top-0 left-0 md:left-16 lg:left-20 right-0 z-30 h-14 sm:h-16 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800/80 px-2.5 sm:px-4 md:px-6 lg:px-8 flex items-center transition-all">
      <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2.5 md:gap-3 min-w-0 flex-nowrap">
        {/* Left: Branding & Quick Links */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3.5 min-w-0 shrink-0">
          <div 
            onClick={() => navigate('home')}
            className="cursor-pointer flex items-center gap-1.5 sm:gap-2 select-none group shrink-0"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-400 p-0.5 shadow-md shadow-orange-500/20 group-hover:scale-105 transition-all flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center overflow-hidden p-1">
                <img src="/favicon.svg" alt="Magic Logo" className="w-full h-full object-contain" />
              </div>
            </div>
            <div className="flex items-center tracking-tight">
              <span className="text-base sm:text-lg md:text-xl lg:text-2xl font-black text-zinc-100 group-hover:text-white transition-colors">
                Magic
              </span>
              <span className="relative ml-0.5 sm:ml-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 text-zinc-950 font-black text-[11px] sm:text-xs md:text-sm lg:text-base tracking-wide shadow-md shadow-orange-500/20 transform group-hover:scale-105 transition-transform">
                mir
              </span>
            </div>
            <span className="hidden 2xl:inline-flex items-center gap-1.5 ml-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-900 border border-zinc-700/60 text-zinc-400 whitespace-nowrap">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              Pro Directory
            </span>
          </div>

          {/* Videos Shortcut Pill */}
          <button
            onClick={() => navigate('videos')}
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all border whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute === 'videos'
                ? 'bg-purple-500/20 text-purple-400 border-purple-500/40'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>All Videos</span>
          </button>

          {/* FB Reels Feed Shortcut Pill */}
          <button
            onClick={() => navigate('reels')}
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all border whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute === 'reels'
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                : 'bg-zinc-900/80 text-rose-400/90 hover:text-rose-300 border-zinc-800 hover:border-rose-500/40'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5 text-rose-400" />
            <span>Reels Feed</span>
          </button>

          {/* Live Database Status Indicator Button */}
          <button
            onClick={() => refreshFromDatabase()}
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              isDbSource
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-400 hover:bg-emerald-900/80'
                : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
            }`}
            title={dbSyncStatus || 'Connected to PostgreSQL. Click to refresh tables'}
          >
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>DB Live</span>
            <RefreshCw className={`w-3 h-3 ml-0.5 text-zinc-400 hover:text-emerald-300 ${isDbLoading || isDbSaving ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Center: Search & Duplicate Check Trigger (Command Palette bar) */}
        <div className="hidden sm:flex flex-1 min-w-[90px] max-w-md mx-1 md:mx-2">
          <button
            onClick={openSearchModal}
            className="w-full min-w-0 flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 text-zinc-400 text-xs sm:text-sm transition-all shadow-inner group cursor-pointer"
            title="Search directory or check duplicate & similar model names (⌘K)"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-zinc-500 group-hover:text-emerald-400 transition-colors" />
              <span className="text-zinc-400 group-hover:text-zinc-300 truncate">
                Search models or check duplicates...
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {duplicateSummary.total > 0 && (
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                    duplicateSummary.exactCount > 0
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                  title={`${duplicateSummary.exactCount} duplicate & ${duplicateSummary.similarCount} similar model name pairs detected`}
                >
                  <AlertTriangle className="w-2.5 h-2.5" />
                  <span>{duplicateSummary.total}</span>
                </span>
              )}
              <kbd className="hidden lg:inline-flex shrink-0 items-center gap-0.5 px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-zinc-400 border border-zinc-700/60">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right: Mobile Search, Blur Mode Toggle, Fullscreen & Quick Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
          {/* Mobile Search Button */}
          <button
            onClick={openSearchModal}
            className="sm:hidden p-1.5 rounded-xl bg-zinc-900/90 text-zinc-400 hover:text-emerald-400 border border-zinc-800 transition-all cursor-pointer"
            title="Search directory"
            aria-label="Search directory"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className={`hidden md:inline-flex p-2 rounded-xl border transition-all cursor-pointer ${
              isFullscreen
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-zinc-900/90 text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700'
            }`}
            title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Blur Toggle Pill */}
          <button
            onClick={toggleBlurMode}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all duration-300 border whitespace-nowrap cursor-pointer ${
              blurMode
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 shadow-lg shadow-amber-500/10'
                : 'bg-zinc-900/90 text-zinc-300 border-zinc-800 hover:border-zinc-700 hover:text-white'
            }`}
            title={blurMode ? 'Blur is ON - Hover over media to view clearly' : 'Blur is OFF - Click to enable safe preview mode'}
            aria-label="Toggle Blur Mode"
          >
            {blurMode ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                <span className="hidden lg:inline">Blur: <strong className="text-amber-400 font-bold">ON</strong></span>
                <span className="hidden min-[380px]:inline lg:hidden text-amber-400 font-bold text-[11px] sm:text-xs">ON</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="hidden lg:inline">Blur: <strong className="text-zinc-400 font-bold">OFF</strong></span>
                <span className="hidden min-[380px]:inline lg:hidden text-zinc-400 font-bold text-[11px] sm:text-xs">OFF</span>
              </>
            )}
          </button>

          {/* Vault Mode Indicator & Trigger */}
          <button
            onClick={openVaultModal}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-all border whitespace-nowrap cursor-pointer ${
              vaultUnlocked
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                : 'bg-zinc-900/90 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
            }`}
            title={vaultUnlocked ? 'Vault: Unlocked (Private models visible). Click to lock.' : 'Vault: Locked (Private models hidden). Click to unlock with PIN.'}
            aria-label="Toggle Vault"
          >
            <Shield className={`w-3.5 h-3.5 shrink-0 ${vaultUnlocked ? 'text-emerald-400' : 'text-zinc-500'}`} />
            <span className="hidden xl:inline">Vault: <strong className={vaultUnlocked ? 'text-emerald-400 font-bold' : 'text-zinc-300'}>{vaultUnlocked ? 'UNLOCKED' : 'LOCKED'}</strong></span>
            <span className="hidden sm:inline xl:hidden font-bold text-xs">{vaultUnlocked ? 'UNLOCKED' : 'VAULT'}</span>
          </button>

          {/* Quick Lock Screen Action */}
          <button
            onClick={lockApp}
            className="p-1.5 sm:p-2 rounded-xl bg-zinc-900/90 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition-all cursor-pointer"
            title="Lock Screen Now (Requires App PIN to unlock)"
            aria-label="Lock App Screen"
          >
            <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          {/* Quick Add Model/Media */}
          <button
            onClick={() => navigate('admin')}
            className="flex items-center gap-1 sm:gap-1.5 p-1.5 sm:px-2.5 lg:px-3.5 sm:py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs md:text-sm font-bold shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/30 transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            title="Add Media"
            aria-label="Add Media"
          >
            <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="hidden lg:inline">Add Media</span>
          </button>

          {/* User Profile avatar & Version popover */}
          <div ref={versionRef} className="relative hidden xl:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setShowVersion((prev) => !prev)}
              className={`w-8 h-8 rounded-full bg-gradient-to-tr from-zinc-700 to-zinc-800 border flex items-center justify-center text-xs font-bold shadow shrink-0 transition-all cursor-pointer ${
                showVersion
                  ? 'border-emerald-500/60 text-white ring-2 ring-emerald-500/20'
                  : 'border-zinc-700 text-zinc-300 hover:border-zinc-500 hover:text-white'
              }`}
              title="View Version (V1.1.1)"
              aria-label="Show application version"
              aria-expanded={showVersion}
            >
              AD
            </button>

            {showVersion && (
              <div className="absolute right-0 top-full mt-2 z-50 min-w-[160px] rounded-xl bg-zinc-900/95 backdrop-blur-md border border-zinc-700/80 shadow-xl shadow-black/50 p-3 animate-in fade-in duration-150">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-medium text-zinc-400">Version</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-xs font-mono font-bold text-emerald-400">
                    V1.1.1
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

