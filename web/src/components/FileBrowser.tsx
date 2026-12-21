import React, { useCallback, useEffect, useState } from 'react';
import {
  Folder,
  FileCode,
  FileText,
  ChevronLeft,
  RefreshCw,
  Copy,
  Check,
  FolderOpen
} from 'lucide-react';
import { apiFetch } from '../lib/api';

interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  mtime: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isCodeFile(name: string): boolean {
  return /\.(ts|tsx|js|jsx|mjs|cjs|py|rs|go|java|kt|swift|json|css|html|md|yml|yaml|sh|bat)$/i.test(name);
}

export const FileBrowser: React.FC = () => {
  const [currentPath, setCurrentPath] = useState('');
  const [baseDir, setBaseDir] = useState('');
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [openFile, setOpenFile] = useState<{ path: string; content: string; size: number } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDir = useCallback(async (relPath: string) => {
    setLoading(true);
    setError('');
    setOpenFile(null);
    try {
      const res = await apiFetch(`/api/files/list?path=${encodeURIComponent(relPath)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không đọc được thư mục');
      setBaseDir(data.baseDir || '');
      setCurrentPath(data.currentPath || '');
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const readFile = async (relPath: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/files/read?path=${encodeURIComponent(relPath)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không đọc được file');
      setOpenFile({ path: data.path, content: data.content, size: data.size });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDir('');
  }, [loadDir]);

  const goUp = () => {
    if (openFile) {
      setOpenFile(null);
      return;
    }
    if (!currentPath) return;
    const parts = currentPath.split('/').filter(Boolean);
    parts.pop();
    loadDir(parts.join('/'));
  };

  const copyContent = () => {
    if (!openFile) return;
    navigator.clipboard?.writeText(openFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 px-3 pt-2 pb-4">
      {/* Breadcrumb bar */}
      <div className="flex items-center justify-between gap-2 bg-zinc-900/80 border border-zinc-800/80 rounded-2xl px-3 py-2 mb-2.5">
        <button
          onClick={goUp}
          disabled={!openFile && !currentPath}
          className="p-1.5 rounded-xl bg-zinc-800/80 text-zinc-300 disabled:opacity-30 shrink-0"
          title="Quay lại"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-mono text-zinc-200 truncate">
            {openFile ? openFile.path : currentPath || '/ (Workspace)'}
          </p>
          {baseDir && (
            <p className="text-[10px] text-zinc-500 truncate">{baseDir}</p>
          )}
        </div>

        {openFile ? (
          <button
            onClick={copyContent}
            className="p-1.5 rounded-xl bg-zinc-800 text-zinc-300 shrink-0"
            title="Copy nội dung"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        ) : (
          <button
            onClick={() => loadDir(currentPath)}
            className="p-1.5 rounded-xl bg-zinc-800 text-zinc-300 shrink-0"
            title="Làm mới"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 mb-2">
          {error}
        </div>
      )}

      {/* Code Viewer */}
      {openFile ? (
        <div className="flex-1 overflow-auto rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3">
          <div className="text-[11px] text-zinc-500 mb-2 flex justify-between">
            <span>{openFile.path}</span>
            <span>{formatSize(openFile.size)}</span>
          </div>
          <pre className="text-xs font-mono text-zinc-200 leading-relaxed whitespace-pre overflow-x-auto">
            {openFile.content}
          </pre>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {entries.length === 0 && !loading && (
            <div className="h-40 flex flex-col items-center justify-center text-zinc-500 text-xs gap-2">
              <FolderOpen className="w-6 h-6" />
              <span>Thư mục trống</span>
            </div>
          )}

          {entries.map((entry) => (
            <button
              key={entry.path}
              onClick={() => (entry.isDir ? loadDir(entry.path) : readFile(entry.path))}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800/80 text-left transition active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                {entry.isDir ? (
                  <Folder className="w-4 h-4 text-blue-400 shrink-0" />
                ) : isCodeFile(entry.name) ? (
                  <FileCode className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <span className="text-sm text-zinc-200 truncate">{entry.name}</span>
              </div>
              {!entry.isDir && (
                <span className="text-[11px] text-zinc-500 ml-2 shrink-0">
                  {formatSize(entry.size)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
