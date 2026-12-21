import React, { useState } from 'react';
import { Server, ArrowRight, Loader2, Wifi } from 'lucide-react';
import {
  addRecentServer,
  getRecentServers,
  getServerUrl,
  normalizeServerUrl,
  setServerUrl
} from '../lib/api';

interface ServerConnectProps {
  initialError?: string;
  onConnected: () => void;
}

export const ServerConnect: React.FC<ServerConnectProps> = ({ initialError, onConnected }) => {
  const [recentServers] = useState<string[]>(() => getRecentServers());
  const [urlInput, setUrlInput] = useState(
    getServerUrl() || recentServers[0] || 'http://192.168.1.100:4500'
  );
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
        `Không kết nối được tới ${target}. Hãy kiểm tra máy tính đang chạy Anti-Mobile và cùng Wi-Fi / Cloudflare Tunnel.`
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center px-5 py-8 bg-zinc-950 safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-4">
        <div className="flex flex-col items-center text-center">
          <img src="/icon.svg" alt="Anti-Mobile" className="w-14 h-14 rounded-2xl mb-3 shadow-lg" />
          <h1 className="text-xl font-bold text-zinc-100">Anti-Mobile</h1>
          <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
            Chạy 100% theo tài khoản Antigravity của bạn (không cần Gemini API Key).
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            connectTo(urlInput);
          }}
          className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">Kết nối Antigravity PC</h2>
          </div>

          {recentServers.length > 0 && (
            <div>
              <p className="text-[11px] text-zinc-400 mb-1.5">Kết nối nhanh gần đây:</p>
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
            <label className="block text-xs text-zinc-400 mb-1.5">Địa chỉ Bridge Server</label>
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
            className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {checking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Đang kết nối...
              </>
            ) : (
              <>
                <span>Kết nối Antigravity PC</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 text-xs text-zinc-400 space-y-1.5">
          <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span>Hướng dẫn 2 bước</span>
          </div>
          <p>1. Chạy <strong className="text-zinc-200">start-windows.bat</strong> (hoặc <span className="font-mono text-zinc-300">npm start</span>) trên máy đang mở Antigravity.</p>
          <p>2. Nhập dòng <span className="font-mono text-sky-400">Mobile: http://...</span> (hoặc link Cloudflare Tunnel) rồi chọn tài khoản Antigravity để dùng.</p>
        </div>
      </div>
    </div>
  );
};
