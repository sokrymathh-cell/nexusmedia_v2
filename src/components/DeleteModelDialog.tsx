import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const DeleteModelDialog: React.FC = () => {
  const { deleteModelModal, closeDeleteModel, deleteModel } = useApp();

  if (!deleteModelModal) return null;

  const handleDelete = () => {
    deleteModel(deleteModelModal.id);
    closeDeleteModel();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={closeDeleteModel} />

      <div className="relative z-10 w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl shadow-black/80 overflow-hidden p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-zinc-100">
            Delete Performer Profile?
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Are you sure you want to delete <strong className="text-zinc-200">{deleteModelModal.name}</strong> from the directory? All associated media and photo references will be removed.
          </p>
        </div>

        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            onClick={closeDeleteModel}
            className="w-1/2 px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-750 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className="w-1/2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition-all hover:scale-[1.02]"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
};
