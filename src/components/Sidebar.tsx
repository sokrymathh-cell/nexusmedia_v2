import React from 'react';
import { 
  Home, 
  Users, 
  Film, 
  Image as ImageIcon, 
  PlusCircle, 
  Search, 
  Sparkles, 
  Video as VideoIcon, 
  Building2,
  Database,
  RefreshCw,
  Clapperboard,
  Shield,
  Lock,
  Star
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavRoute } from '../types';

export const Sidebar: React.FC = () => {
  const { 
    currentRoute, 
    navigate, 
    openSearchModal, 
    allVideos, 
    allPhotos, 
    models, 
    studios,
    isDbLoading,
    refreshFromDatabase,
    dbSyncStatus,
    vaultUnlocked,
    openVaultModal
  } = useApp();

  const vaultItemsCount =
    models.filter((m) => Boolean(m.isVaulted)).length +
    models.reduce((acc, m) => acc + (m.videos || []).filter((v) => Boolean(v.isVaulted)).length, 0) +
    models.reduce((acc, m) => acc + (m.photos || []).filter((p) => Boolean(p.isVaulted)).length, 0);

  const favoriteItemsCount =
    models.filter((m) => Boolean(m.isFavorite) && (vaultUnlocked || !m.isVaulted)).length +
    models.reduce(
      (acc, m) =>
        acc +
        (m.videos || []).filter(
          (v) => Boolean(v.isFavorite) && (vaultUnlocked || (!m.isVaulted && !v.isVaulted))
        ).length,
      0
    ) +
    models.reduce(
      (acc, m) =>
        acc +
        (m.photos || []).filter(
          (p) => Boolean(p.isFavorite) && (vaultUnlocked || (!m.isVaulted && !p.isVaulted))
        ).length,
      0
    );

  const navItems = [
    { 
      id: 'home' as NavRoute, 
      label: 'Home', 
      icon: Home,
      tableName: 'dashboard',
      count: null,
      badgeColor: 'bg-zinc-800 text-zinc-400'
    },
    { 
      id: 'videos' as NavRoute, 
      label: 'All Videos', 
      icon: VideoIcon,
      tableName: 'videos',
      count: allVideos.length,
      badgeColor: 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
    },
    { 
      id: 'models' as NavRoute, 
      label: 'Actors & Models', 
      icon: Users,
      tableName: 'models',
      count: models.filter((m) => vaultUnlocked || !m.isVaulted).length,
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    },
    { 
      id: 'studios' as NavRoute, 
      label: 'Studios', 
      icon: Building2,
      tableName: 'studios',
      count: studios.length,
      badgeColor: 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    },
    { 
      id: 'gallery' as NavRoute, 
      label: 'Media Gallery', 
      icon: ImageIcon,
      tableName: 'photos',
      count: allPhotos.length,
      badgeColor: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
    },
    { 
      id: 'reels' as NavRoute, 
      label: 'Reels', 
      icon: Clapperboard,
      tableName: 'reels',
      count: allVideos.length,
      badgeColor: 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
    },
    { 
      id: 'vault' as NavRoute, 
      label: vaultUnlocked ? 'Vault' : 'Vault (Locked)', 
      icon: Shield,
      tableName: 'vault (models • media)',
      count: vaultItemsCount,
      badgeColor: vaultUnlocked 
        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
        : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
    },
    { 
      id: 'favorites' as NavRoute, 
      label: 'Favorites', 
      icon: Star,
      tableName: 'favorites (models • media)',
      count: favoriteItemsCount,
      badgeColor: 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    },
    { 
      id: 'admin' as NavRoute, 
      label: 'Admin Studio', 
      icon: PlusCircle,
      tableName: 'schema',
      count: null,
      badgeColor: 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
    },
  ];

  const handleNavClick = (id: NavRoute) => {
    if (id === 'vault' && !vaultUnlocked) {
      openVaultModal();
      return;
    }
    navigate(id);
  };

  return (
    <>
      {/* Desktop Left Sidebar (Matching focused selector: div#root > div#app-root-wrapper > aside) */}
      <aside 
        id="app-main-sidebar"
        className="fixed left-0 top-0 bottom-0 w-16 lg:w-20 z-40 hidden md:flex flex-col items-center justify-between py-3 lg:py-4 xl:py-5 [@media(max-height:680px)]:py-2 bg-zinc-950/95 backdrop-blur-xl border-r border-zinc-800/90 shadow-2xl shadow-black/80 transition-all"
      >
        {/* Top Section: Brand Logo Icon */}
        <div className="flex flex-col items-center gap-2 shrink-0">
          <button
            onClick={() => navigate('home')}
            className="w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 [@media(max-height:680px)]:w-9 [@media(max-height:680px)]:h-9 rounded-xl lg:rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-400 p-0.5 shadow-lg shadow-orange-500/20 hover:scale-105 transition-all group flex items-center justify-center cursor-pointer"
            title="NexusMedia Directory Home"
          >
            <div className="w-full h-full bg-zinc-950 rounded-[10px] lg:rounded-[14px] flex items-center justify-center overflow-hidden p-1.5">
              <img 
                src="/favicon.svg" 
                alt="NexusMedia Logo" 
                className="w-full h-full object-contain" 
              />
            </div>
          </button>
        </div>

        {/* Middle Navigation Menu: Getting data directly from respective database tables */}
        <nav className="flex flex-col items-center justify-center flex-1 min-h-0 gap-1.5 lg:gap-2 xl:gap-2.5 [@media(max-height:720px)]:gap-1 w-full px-1.5 lg:px-2.5 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentRoute === item.id || (item.id === 'models' && currentRoute === 'model-detail');
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`relative w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 [@media(max-height:720px)]:w-9 [@media(max-height:720px)]:h-9 [@media(max-height:580px)]:w-8 [@media(max-height:580px)]:h-8 rounded-xl lg:rounded-2xl flex items-center justify-center transition-all duration-200 group cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-400 shadow-lg shadow-emerald-500/10 border border-emerald-500/30'
                    : item.id === 'vault' && !vaultUnlocked
                    ? 'text-zinc-500 hover:text-emerald-400 hover:bg-zinc-900/80 border border-transparent'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent'
                }`}
                title={`${item.label} (From database: ${item.tableName})`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 lg:w-5 lg:h-5 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5 transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                  {item.id === 'vault' && !vaultUnlocked && (
                    <Lock className="w-2.5 h-2.5 absolute -bottom-1 -right-1 text-amber-400" />
                  )}
                </div>

                {/* Left Active Glow Indicator */}
                {isActive && (
                  <span className="absolute -left-1.5 lg:-left-2.5 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
                )}

                {/* Hover Tooltip with Database Table Metadata */}
                <div className="absolute left-14 lg:left-16 px-3 py-2 bg-zinc-900 text-zinc-200 text-xs rounded-xl shadow-2xl border border-zinc-700/90 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-200 z-50 flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>{item.label}</span>
                    {item.count !== null && (
                      <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-[10px] text-zinc-300 font-mono">
                        {item.count}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono flex items-center gap-1">
                    <Database className="w-2.5 h-2.5 text-emerald-400" />
                    <span>Table: </span>
                    <span className="text-amber-400 font-semibold">{item.tableName}</span>
                  </div>
                </div>
              </button>
            );
          })}

          {/* Quick Search Button */}
          <button
            onClick={openSearchModal}
            className="relative w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 [@media(max-height:720px)]:w-9 [@media(max-height:720px)]:h-9 [@media(max-height:580px)]:w-8 [@media(max-height:580px)]:h-8 rounded-xl lg:rounded-2xl flex items-center justify-center text-zinc-400 hover:text-cyan-400 hover:bg-zinc-900/80 transition-all duration-200 group border border-transparent cursor-pointer shrink-0"
            title="Quick Search (⌘K)"
          >
            <Search className="w-4 h-4 lg:w-5 lg:h-5 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5 group-hover:scale-110 transition-transform" />
            <div className="absolute left-14 lg:left-16 px-3 py-1.5 bg-zinc-900 text-zinc-200 text-xs font-medium rounded-xl shadow-xl border border-zinc-700/80 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-200 z-50">
              Search Database Directory (⌘K)
            </div>
          </button>
        </nav>

        {/* Bottom Section: Database Connection Pulse & Quick Refresh */}
        <div className="flex flex-col items-center gap-2 shrink-0">
          <button
            onClick={() => refreshFromDatabase()}
            className="relative w-8 h-8 lg:w-9 lg:h-9 [@media(max-height:580px)]:w-7 [@media(max-height:580px)]:h-7 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-emerald-500/50 flex items-center justify-center text-zinc-400 hover:text-emerald-400 transition-all group cursor-pointer"
            title={dbSyncStatus || 'Sync with PostgreSQL Database Tables'}
          >
            <RefreshCw className={`w-3.5 h-3.5 transition-transform ${isDbLoading ? 'animate-spin text-emerald-400' : 'group-hover:rotate-90'}`} />
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>

            {/* Hover Tooltip for DB Status */}
            <div className="absolute left-12 lg:left-14 bottom-0 px-3 py-2 bg-zinc-900 text-zinc-200 text-xs rounded-xl shadow-2xl border border-zinc-700 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-200 z-50">
              <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                <Database className="w-3 h-3" />
                <span>Live Database Sync</span>
              </div>
              <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                Tables: models • photos • videos • social_links
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar with Database Live Counts */}
      <div className="fixed bottom-0 left-0 right-0 min-h-14 sm:min-h-16 z-40 md:hidden bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800/80 px-1.5 sm:px-3 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-center justify-between sm:justify-around gap-0.5 sm:gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentRoute === item.id || (item.id === 'models' && currentRoute === 'model-detail');
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`relative flex flex-col items-center justify-center flex-1 min-w-[40px] sm:min-w-[54px] max-w-[72px] shrink-0 py-1 px-0.5 sm:p-1.5 rounded-xl transition-all cursor-pointer ${
                isActive ? 'text-emerald-400 bg-emerald-500/10' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                {item.id === 'vault' && !vaultUnlocked && (
                  <Lock className="w-2 h-2 absolute -bottom-0.5 -right-1 text-amber-400" />
                )}
                {item.count !== null && (
                  <span className="absolute -top-1.5 -right-2 px-1 py-0 rounded-full text-[8px] font-extrabold font-mono bg-zinc-800 text-zinc-300 border border-zinc-700">
                    {item.count}
                  </span>
                )}
              </div>
              <span className="text-[9px] sm:text-[10px] mt-0.5 font-medium whitespace-nowrap truncate max-w-full">
                {item.id === 'vault' ? 'Vault' : item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
        <button
          onClick={openSearchModal}
          className="flex flex-col items-center justify-center flex-1 min-w-[40px] sm:min-w-[54px] max-w-[72px] shrink-0 py-1 px-0.5 sm:p-1.5 rounded-xl text-zinc-400 hover:text-cyan-400 cursor-pointer"
        >
          <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[9px] sm:text-[10px] mt-0.5 font-medium whitespace-nowrap">Search</span>
        </button>
      </div>
    </>
  );
};
