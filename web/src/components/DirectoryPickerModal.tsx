import React, { useCallback, useEffect, useState } from 'react';
import { Folder, ChevronLeft, X, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface DirectoryPickerModalProps {
  open: boolean;
  title: string;
  initialPath?: string;
  onClose: () => void;
  onSelect: (selectedPath: string) => void;
}

export const DirectoryPickerModal: React.FC<DirectoryPickerModalProps> = ({
  open,
  title,
  initialPath = '',
  onClose,
  onSelect
}) => {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [parentPath, setParentPath] = useState('');
  const [dirs, setDirs] = useState<Array<{ name: string; path: string }>>([]);
  const [loading, setLoading] = useState(false);

  const loadDirs = useCallback(async (target: string) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/fs/dirs?path=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (res.ok) {
        setCurrentPath(data.currentPath ?? '');
        setParentPath(data.parentPath ?? '');
        setDirs(Array.isArray(data.dirs) ? data.dirs : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadDirs(initialPath);
    }
  }, [open, initialPath, loadDirs]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-4 flex flex-col max-h-[82vh] safe-bottom">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 mb-3">
          <button
            onClick={() => loadDirs(parentPath)}
            disabled={!currentPath}
            className="p-1 rounded-lg bg-zinc-800 text-zinc-300 disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-zinc-300 truncate flex-1">
            {currentPath || 'Chọn ổ đĩa trên PC'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 mb-3">
          {loading && <p className="text-xs text-zinc-500 p-2">Đang tải thư mục...</p>}
          {!loading && dirs.map((d) => (
            <button
              key={d.path}
              onClick={() => loadDirs(d.path)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-zinc-950/70 hover:bg-zinc-800/80 border border-zinc-800/80 text-left text-xs text-zinc-200"
            >
              <Folder className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">{d.name}</span>
            </button>
          ))}
        </div>

        <button
          disabled={!currentPath}
          onClick={() => {
            onSelect(currentPath);
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          <Check className="w-4 h-4" /> Chọn thư mục này
        </button>
      </div>
    </div>
  );
};
