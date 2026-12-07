import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Settings, Clock, X, Shield, Lock, Check, Eye, EyeOff } from 'lucide-react';

export const SettingsModal: React.FC = () => {
  const { settingsModalOpen, closeSettingsModal, appPin, vaultPin, lockTimeoutMinutes, updateSettings } = useApp();
  const [newAppPin, setNewAppPin] = useState(appPin);
  const [newVaultPin, setNewVaultPin] = useState(vaultPin);
  const [showAppPin, setShowAppPin] = useState(false);
  const [showVaultPin, setShowVaultPin] = useState(false);
  const [newTimeout, setNewTimeout] = useState(String(lockTimeoutMinutes));
  const [saved, setSaved] = useState(false);

  if (!settingsModalOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      appPin: newAppPin || '1234',
      vaultPin: newVaultPin || '5678',
      lockTimeoutMinutes: Number(newTimeout) || 30,
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      closeSettingsModal();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={closeSettingsModal} />
      <div className="relative z-10 w-full max-w-md p-6 rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Settings className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">Security & Lock Settings</h3>
              <p className="text-xs text-zinc-400">Configure PIN codes and auto-lock timeout</p>
            </div>
          </div>
          <button onClick={closeSettingsModal} className="p-1 rounded-xl text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-cyan-400" />
                <span>Application Startup & Inactivity PIN <strong className="text-cyan-400 font-mono">(****)</strong></span>
              </span>
              <button
                type="button"
                onClick={() => setShowAppPin(!showAppPin)}
                className="text-[11px] text-zinc-400 hover:text-cyan-400 flex items-center gap-1 cursor-pointer"
              >
                {showAppPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showAppPin ? 'Hide' : 'Show'}</span>
              </button>
            </label>
            <input
              type={showAppPin ? 'text' : 'password'}
              maxLength={8}
              value={newAppPin}
              onChange={(e) => setNewAppPin(e.target.value)}
              placeholder="****"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono tracking-widest text-zinc-100 focus:border-cyan-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Secure Vault PIN <strong className="text-emerald-400 font-mono">(****)</strong></span>
              </span>
              <button
                type="button"
                onClick={() => setShowVaultPin(!showVaultPin)}
                className="text-[11px] text-zinc-400 hover:text-emerald-400 flex items-center gap-1 cursor-pointer"
              >
                {showVaultPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showVaultPin ? 'Hide' : 'Show'}</span>
              </button>
            </label>
            <input
              type={showVaultPin ? 'text' : 'password'}
              maxLength={8}
              value={newVaultPin}
              onChange={(e) => setNewVaultPin(e.target.value)}
              placeholder="****"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono tracking-widest text-zinc-100 focus:border-emerald-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Auto-Lock Inactivity Timeout (Minutes)</span>
            </label>
            <select
              value={newTimeout}
              onChange={(e) => setNewTimeout(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-100 focus:border-amber-500 outline-none"
            >
              <option value="1">1 Minute (Test)</option>
              <option value="5">5 Minutes</option>
              <option value="15">15 Minutes</option>
              <option value="30">30 Minutes (Default)</option>
              <option value="60">60 Minutes (1 Hour)</option>
              <option value="120">120 Minutes (2 Hours)</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-zinc-950 font-bold text-xs transition-colors shadow-lg shadow-cyan-600/20 cursor-pointer flex items-center justify-center gap-2"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4" />
                <span>Settings Saved!</span>
              </>
            ) : (
              <span>Save Settings</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
