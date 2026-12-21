import React, { useState } from 'react';
import {
  Server,
  ArrowRight,
  Loader2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Smartphone
} from 'lucide-react';
import {
  addRecentServer,
  getRecentServers,
  getServerUrl,
  normalizeServerUrl,
  openDirectAntigravity,
  setServerUrl
} from '../lib/api';

interface ServerConnectProps {
  initialError?: string;
  onConnected: () => void;
  onOpenStandalone: () => void;
}

export const ServerConnect: React.FC<ServerConnectProps> = ({
  initialError,
  onConnected,
  onOpenStandalone
}) => {
  const [authUser, setAuthUser] = useState(0);
  const [showBridge, setShowBridge] = useState(Boolean(initialError));
  const [showWeb, setShowWeb] = useState(false);
  const [recentServers] = useState<string[]>(() => getRecentServers());
  const [urlInput, setUrlInput] = useState(getServerUrl() || recentServers[0] || 'http://192.168.1.100:4500');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(initialError || '');

  const connectTo = async (rawUrl: string) => {
    const target = normalizeServerUrl(rawUrl);
    if (!target) {
      setError('Vui lòng nhập địa chỉ Anti-Mobile Server trên máy tính');
      return;
    }

    setChecking(true);
    setError('');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${target}/api/health`, {
        signal: controller.signal,
        credentials: 'include'
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.ok) throw new Error('Server không hợp lệ');

      setServerUrl(target);
      addRecentServer(target);
      onConnected();
    } catch {
      setError(
        `Không kết nối được tới ${target}. Hãy kiểm tra máy tính đang chạy Anti-Mobile và cùng Wi-Fi / Tailscale.`
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center px-5 py-8 bg-zinc-950 safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-3.5">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-1">
          <img src="/icon.svg" alt="Anti-Mobile" className="w-14 h-14 rounded-2xl mb-3 shadow-lg" />
          <h1 className="text-xl font-bold text-zinc-100">Anti-Mobile</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Tối ưu cho Android &amp; iOS • Free 100%
          </p>
        </div>

        {/* Option 1: Standalone Mobile Mode (No PC required) */}
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-zinc-100">Chạy trực tiếp trên Mobile</h2>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              Không cần PC
            </span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Dùng ngay trên điện thoại với giao diện Studio tối ưu, hỗ trợ nhập nhiều Gemini API Key chạy xoay vòng liên tiếp.
          </p>
          <button
            type="button"
            onClick={onOpenStandalone}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-sky-500 to-violet-600 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            <span>Mở Mobile Studio ngay</span>
          </button>
        </div>

        {/* Option 2: PC Bridge (Antigravity 2.0 Full) */}
        <div className="rounded-2xl bg-zinc-900/75 border border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowBridge((v) => !v)}
            className="w-full p-4 flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center">
                <Server className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Kết nối PC Bridge</h2>
                <p className="text-[11px] text-zinc-400">Antigravity 2.0 • 12+ Profiles &amp; Files PC</p>
              </div>
            </div>
            {showBridge ? (
              <ChevronUp className="w-4 h-4 text-zinc-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-zinc-400" />
            )}
          </button>

          {showBridge && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                connectTo(urlInput);
              }}
              className="px-4 pb-4 pt-1 space-y-3 border-t border-zinc-800/70"
            >
              {recentServers.length > 0 && (
                <div className="pt-2">
                  <p className="text-[11px] text-zinc-400 mb-1.5">Server đã kết nối gần đây:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {recentServers.map((srv) => (
                      <button
                        key={srv}
                        type="button"
                        onClick={() => {
                          setUrlInput(srv);
                          connectTo(srv);
                        }}
                        className="px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-sky-400 hover:border-sky-500"
                      >
                        {srv.replace(/^https?:\/\//, '')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5 mt-1">Địa chỉ Bridge Server</label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="http://192.168.11.91:4500"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 font-mono focus:outline-none focus:border-sky-500"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={checking}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                {checking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Đang kiểm tra...
                  </>
                ) : (
                  <>
                    <span>Kết nối Bridge</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Option 3: Mở Antigravity Web trực tiếp */}
        <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowWeb((v) => !v)}
            className="w-full p-3.5 flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <ExternalLink className="w-4 h-4 text-zinc-400" />
              <span className="text-xs font-medium text-zinc-200">Mở antigravity.google (Web)</span>
            </div>
            {showWeb ? (
              <ChevronUp className="w-4 h-4 text-zinc-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-zinc-400" />
            )}
          </button>

          {showWeb && (
            <div className="px-4 pb-4 pt-2 space-y-2.5 border-t border-zinc-800/70">
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAuthUser(idx)}
                    className={`py-1.5 rounded-xl text-xs font-medium border transition ${
                      authUser === idx
                        ? 'bg-sky-600/25 border-sky-500 text-sky-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Acc {idx + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openDirectAntigravity(authUser)}
                className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span>Mở trên trình duyệt</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
