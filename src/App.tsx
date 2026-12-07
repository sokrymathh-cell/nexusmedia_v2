import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { HomePage } from './pages/HomePage';
import { VideosPage } from './pages/VideosPage';
import { ModelsPage } from './pages/ModelsPage';
import { ModelDetailPage } from './pages/ModelDetailPage';
import { StudiosPage } from './pages/StudiosPage';
import { GalleryPage } from './pages/GalleryPage';
import { ReelsPage } from './pages/ReelsPage';
import { AdminPage } from './pages/AdminPage';
import { VaultPage } from './pages/VaultPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { LightboxModal } from './components/LightboxModal';
import { SearchModal } from './components/SearchModal';
import { EditModelDialog } from './components/EditModelDialog';
import { DeleteModelDialog } from './components/DeleteModelDialog';
import { ConfirmDeleteDialog } from './components/ConfirmDeleteDialog';
import { AppLockModal } from './components/AppLockModal';
import { VaultUnlockModal } from './components/VaultUnlockModal';
import { SettingsModal } from './components/SettingsModal';

const AppContent: React.FC = () => {
  const { currentRoute } = useApp();

  const renderActiveRoute = () => {
    switch (currentRoute) {
      case 'home':
        return <HomePage />;
      case 'videos':
        return <VideosPage />;
      case 'models':
        return <ModelsPage />;
      case 'model-detail':
        return <ModelDetailPage />;
      case 'studios':
        return <StudiosPage />;
      case 'gallery':
        return <GalleryPage />;
      case 'reels':
        return <ReelsPage />;
      case 'admin':
        return <AdminPage />;
      case 'vault':
        return <VaultPage />;
      case 'favorites':
        return <FavoritesPage />;
      default:
        return <HomePage />;
    }
  };

  const isWideLayout = currentRoute === 'videos' || currentRoute === 'gallery';

  return (
    <div id="app-root-wrapper" className="min-h-screen w-full min-w-0 overflow-x-clip bg-zinc-950 text-zinc-100 flex flex-col md:pl-16 lg:pl-20 transition-all duration-300">
      {/* Fixed Desktop Sidebar & Mobile Bottom Navigation */}
      <Sidebar />

      {/* Fixed Top Header with Blur Toggle and Search */}
      <Header />

      {/* Main Page Body Container - Full Screen Edge-to-Edge */}
      <main className={`flex-1 w-full min-w-0 transition-all duration-300 ${
        currentRoute === 'reels' 
          ? 'pt-14 sm:pt-16 pb-16 md:pb-0 p-0 overflow-hidden' 
          : 'px-4 sm:px-6 md:px-8 lg:px-10 pt-20 sm:pt-[88px] pb-20 md:pb-12'
      }`}>
        {renderActiveRoute()}
      </main>

      {/* Global Interactive Modals */}
      <VideoPlayerModal />
      <LightboxModal />
      <SearchModal />
      <EditModelDialog />
      <DeleteModelDialog />
      <ConfirmDeleteDialog />
      <AppLockModal />
      <VaultUnlockModal />
      <SettingsModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
