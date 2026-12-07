import React, { useState } from 'react';
import { AlertTriangle, Trash2, Loader2, FolderOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractProjectUploadRelativePath } from '../utils/helpers';

export const ConfirmDeleteDialog: React.FC = () => {
  const { confirmDeleteModal, closeConfirmDelete } = useApp();
  const [isDeleting, setIsDeleting] = useState(false);

  if (!confirmDeleteModal) return null;

  const projectPath = extractProjectUploadRelativePath(confirmDeleteModal.fileUrl);

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await confirmDeleteModal.onConfirm();
      closeConfirmDelete();
    } catch (err) {
      console.error('Delete confirmation action failed:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="absolute inset-0" onClick={() => !isDeleting && closeConfirmDelete()} />

      <div className="relative z-10 w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl shadow-black/80 overflow-hidden p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-zinc-100">
            {confirmDeleteModal.title}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {confirmDeleteModal.message}
          </p>
          {confirmDeleteModal.itemName && (
            <p className="text-xs font-semibold text-zinc-200 truncate px-2">
              {confirmDeleteModal.itemName}
            </p>
          )}
          {projectPath && (
            <div className="mt-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-amber-300/90 flex items-center justify-center gap-1.5 break-all">
              <FolderOpen className="w-3.5 h-3.5 flex-shrink-0 text-amber-400" />
              <span>Removes project file: {projectPath}</span>
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={isDeleting}
            onClick={closeConfirmDelete}
            className="w-1/2 px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="w-1/2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>{confirmDeleteModal.confirmLabel || 'Delete'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
