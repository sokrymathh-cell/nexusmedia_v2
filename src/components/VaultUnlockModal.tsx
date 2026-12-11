import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Shield, KeyRound, AlertCircle, X, Eye, EyeOff } from 'lucide-react';

export const VaultUnlockModal: React.FC = () => {
  const { vaultModalOpen, closeVaultModal, unlockVault, vaultUnlocked, lockVault, navigate } = useApp();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  if (!vaultModalOpen) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    setIsVerifying(true);
    try {
      const success = await unlockVault(pin);
      if (success) {
        setPin('');
        setError(false);
        closeVaultModal();
        navigate('vault');
      } else {
        setError(true);
        setPin('');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={closeVaultModal} />
      <div className="relative z-10 w-full max-w-md p-6 rounded-3xl bg-zinc-900 border border-emerald-500/30 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Shield className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">Secure Vault Mode</h3>
              <p className="text-xs text-zinc-400">Unlock vaulted models with vault PIN <span className="text-emerald-400 font-mono font-bold">(****)</span></p>
            </div>
          </div>
          <button onClick={closeVaultModal} className="p-1 rounded-xl text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {vaultUnlocked ? (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/30">
              <Shield className="w-6 h-6" />
            </div>
            <p className="text-sm text-zinc-200 font-semibold">Vault is currently Unlocked.</p>
            <button
              onClick={() => {
                lockVault();
                closeVaultModal();
              }}
              className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors cursor-pointer"
            >
              Lock Vault Now
            </button>
          </div>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <KeyRound className="w-4 h-4" />
              </span>
              <input
                type={showPin ? 'text' : 'password'}
                maxLength={8}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(false);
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

            {error && (
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>Incorrect Vault PIN code.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-60"
            >
              {isVerifying ? 'Verifying...' : 'Unlock Vault'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
