import React, { useState } from 'react';
import {
  Server,
  ArrowRight,
  Loader2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import {
  getServerUrl,
  normalizeServerUrl,
  openDirectAntigravity,
  setServerUrl
} from '../lib/api';

interface ServerConnectProps {
  initialError?: string;
  onConnected: () => void;
}

export const ServerConnect: React.FC<ServerConnectProps> = ({ initialError, onConnected }) => {
  const [authUser, setAuthUser] = useState(0);
  const [showBridge, setShowBridge] = useState(Boolean(initialError));
  const [urlInput, setUrlInput] = useState(getServerUrl() || 'http://192.168.1.100:4500');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(initialError || '');

  const handleDirectLaunch = () => {
    openDirectAntigravity(authUser);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = normalizeServerUrl(urlInput);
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
    <div className="min-h-full flex flex-col items-center justify-center px-5 py-8 bg-zinc-950 safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-4">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-2">
          <img src="/icon.svg" alt="Anti-Mobile" className="w-14 h-14 rounded-2xl mb-3 shadow-lg" />
          <h1 className="text-xl font-bold text-zinc-100">Anti-Mobile</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Chọn cách chạy Antigravity trên điện thoại
          </p>
        </div>

        {/* Option 1: Mở Antigravity trực tiếp */}
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-zinc-100">Mở Antigravity trực tiếp</h2>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              Không cần PC
            </span>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Mở thẳng <span className="text-zinc-200 font-medium">antigravity.google</span> như bình thường. Chọn nhanh tài khoản Google bên dưới nếu bạn dùng nhiều acc:
          </p>

          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAuthUser(idx)}
                className={`py-1.5 rounded-xl text-xs font-medium border transition ${
                  authUser === idx
                    ? 'bg-blue-600/25 border-blue-500 text-blue-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Acc {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDirectLaunch}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-blue-600 to-violet-600 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition shadow-lg"
          >
            <span>Mở Antigravity ngay</span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>

        {/* Option 2: Kết nối PC Bridge Server */}
        <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowBridge((v) => !v)}
            className="w-full p-4 flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center">
                <Server className="w-4 h-4 text-zinc-300" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Kết nối PC Bridge Server</h2>
                <p className="text-[11px] text-zinc-400">Chạy 12+ profile PC &amp; Multi-Anti liên tiếp</p>
              </div>
            </div>
            {showBridge ? (
              <ChevronUp className="w-4 h-4 text-zinc-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-zinc-400" />
            )}
          </button>

          {showBridge && (
            <form onSubmit={handleConnect} className="px-4 pb-4 pt-1 space-y-3 border-t border-zinc-800/70">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5 mt-2">Địa chỉ Bridge Server</label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="http://192.168.11.91:4500"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 font-mono focus:outline-none focus:border-blue-500"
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
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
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
      </div>
    </div>
  );
};
