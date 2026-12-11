import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Lock, KeyRound, AlertCircle, Eye, EyeOff } from 'lucide-react';

export const AppLockModal: React.FC = () => {
  const { isLocked, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  if (!isLocked) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    setIsVerifying(true);
    try {
      const success = await unlockApp(pin);
      if (success) {
        setPin('');
        setError(false);
      } else {
        setError(true);
        setPin('');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/95 backdrop-blur-xl animate-in fade-in duration-300">
      <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl flex flex-col items-center text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold text-zinc-100">Application Locked</h2>
          <p className="text-xs text-zinc-400">
            Enter your secure PIN code to unlock the project catalog. <span className="text-cyan-300 font-mono font-bold">(****)</span>
          </p>
        </div>

        <form onSubmit={handleUnlock} className="w-full space-y-4">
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
              placeholder="Enter PIN (****)"
              autoFocus
              className="w-full pl-10 pr-10 py-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm font-mono text-center tracking-widest text-zinc-100 focus:border-cyan-500 outline-none transition-colors"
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
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>Incorrect PIN code. Please try again.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isVerifying}
            className="w-full py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-zinc-950 font-bold text-sm transition-colors shadow-lg shadow-cyan-600/20 cursor-pointer disabled:opacity-60"
          >
            {isVerifying ? 'Verifying...' : 'Unlock Application'}
          </button>
        </form>
      </div>
    </div>
  );
};
