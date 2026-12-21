import React, { useCallback, useEffect, useState } from 'react';
import {
  GitBranch,
  RefreshCw,
  Plus,
  Minus,
  RotateCcw,
  Check,
  ChevronLeft,
  Send
} from 'lucide-react';
import { apiFetch } from '../lib/api';

interface GitFile {
  path: string;
  indexStatus: string;
  worktreeStatus: string;
  staged: boolean;
  status: string;
}

export const GitView: React.FC = () => {
  const [isRepo, setIsRepo] = useState(true);
  const [branch, setBranch] = useState('');
  const [files, setFiles] = useState<GitFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDiff, setSelectedDiff] = useState<{ path: string; diff: string } | null>(null);
  const [commitMsg, setCommitMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/git/status');
      const data = await res.json();
      setIsRepo(Boolean(data.isRepo));
      setBranch(data.branch || '');
      setFiles(Array.isArray(data.files) ? data.files : []);
    } catch {
      setStatusMsg('Không đọc được Git status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const viewDiff = async (filePath: string) => {
    try {
      const res = await apiFetch(`/api/git/diff?path=${encodeURIComponent(filePath)}`);
      const data = await res.json();
      setSelectedDiff({ path: filePath, diff: data.diff || '' });
    } catch {}
  };

  const gitAction = async (endpoint: string, body: Record<string, string>) => {
    setStatusMsg('');
    const res = await apiFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusMsg(data.error || 'Thao tác Git thất bại');
    }
    await refresh();
  };

  const handleCommit = async () => {
    if (!commitMsg.trim()) return;
    await gitAction('/api/git/commit', { message: commitMsg.trim() });
    setCommitMsg('');
    setStatusMsg('Đã commit thành công!');
  };

  if (!isRepo) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-500 text-xs">
        <GitBranch className="w-7 h-7 mb-2 text-zinc-600" />
        <p>Thư mục Workspace hiện tại chưa phải Git repository.</p>
        <p className="mt-1">Bạn có thể đổi Workspace trong tab Settings.</p>
      </div>
    );
  }

  if (selectedDiff) {
    return (
      <div className="flex-1 flex flex-col min-h-0 px-3 pt-2 pb-4">
        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-2xl px-3 py-2 mb-2">
          <button
            onClick={() => setSelectedDiff(null)}
            className="p-1.5 rounded-xl bg-zinc-800 text-zinc-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-zinc-200 truncate">{selectedDiff.path}</span>
        </div>
        <div className="flex-1 overflow-auto rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3 font-mono text-[11px] leading-relaxed">
          {selectedDiff.diff.split('\n').map((line, i) => (
            <div
              key={i}
              className={
                line.startsWith('+') && !line.startsWith('+++')
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : line.startsWith('-') && !line.startsWith('---')
                  ? 'text-red-400 bg-red-500/10'
                  : line.startsWith('@@')
                  ? 'text-sky-400'
                  : 'text-zinc-400'
              }
            >
              {line || ' '}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 px-3 pt-2 pb-3 gap-2.5">
      {/* Header */}
      <div className="flex items-center justify-between bg-zinc-900/80 border border-zinc-800 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-semibold text-zinc-100">{branch || 'main'}</span>
          <span className="text-[11px] text-zinc-500">({files.length} thay đổi)</span>
        </div>
        <div className="flex items-center gap-1.5">
          {files.length > 0 && (
            <button
              onClick={() => gitAction('/api/git/stage', { path: '.' })}
              className="px-2.5 py-1 rounded-xl bg-zinc-800 text-[11px] text-zinc-200 flex items-center gap-1"
            >
              <Check className="w-3 h-3 text-emerald-400" /> Stage All
            </button>
          )}
          <button
            onClick={refresh}
            className="p-1.5 rounded-xl bg-zinc-800 text-zinc-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-sky-300">
          {statusMsg}
        </div>
      )}

      {/* Changed files */}
      <div className="flex-1 overflow-y-auto space-y-1.5">
        {files.length === 0 && (
          <div className="h-36 flex items-center justify-center text-xs text-zinc-500">
            Working tree sạch — chưa có file thay đổi.
          </div>
        )}

        {files.map((f) => (
          <div
            key={f.path}
            className="flex items-center justify-between bg-zinc-900/75 border border-zinc-800 rounded-2xl px-3 py-2.5 gap-2"
          >
            <button
              onClick={() => viewDiff(f.path)}
              className="flex-1 min-w-0 text-left flex items-center gap-2"
            >
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded uppercase shrink-0 ${
                  f.staged
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : f.status === 'deleted'
                    ? 'bg-red-500/15 text-red-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {f.indexStatus === '?' ? 'U' : f.staged ? f.indexStatus : f.worktreeStatus}
              </span>
              <span className="text-xs font-mono text-zinc-200 truncate">{f.path}</span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {f.staged ? (
                <button
                  onClick={() => gitAction('/api/git/unstage', { path: f.path })}
                  className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300"
                  title="Unstage"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              ) : (
                <>
                  <button
                    onClick={() => gitAction('/api/git/stage', { path: f.path })}
                    className="p-1.5 rounded-lg bg-zinc-800 text-emerald-400"
                    title="Stage"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {f.status !== 'untracked' && (
                    <button
                      onClick={() => gitAction('/api/git/discard', { path: f.path })}
                      className="p-1.5 rounded-lg bg-zinc-800 text-red-400"
                      title="Discard"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Commit bar */}
      <div className="flex items-center gap-2 pt-1">
        <input
          value={commitMsg}
          onChange={(e) => setCommitMsg(e.target.value)}
          placeholder="Commit message..."
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-4 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-sky-500"
        />
        <button
          onClick={handleCommit}
          disabled={!commitMsg.trim()}
          className="w-9 h-9 rounded-full bg-sky-500 text-white flex items-center justify-center disabled:opacity-40 shrink-0"
          title="Commit"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
