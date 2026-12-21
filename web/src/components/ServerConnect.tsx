import React, { useState } from 'react';
import { Server, ArrowRight, Loader2, Wifi } from 'lucide-react';
import { getServerUrl, normalizeServerUrl, setServerUrl } from '../lib/api';

interface ServerConnectProps {
  initialError?: string;
  onConnected: () => void;
}

export const ServerConnect: React.FC<ServerConnectProps> = ({ initialError, onConnected }) => {
  const [urlInput, setUrlInput] = useState(getServerUrl() || 'http://192.168.1.100:4500');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(initialError || '');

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
      setError(`Không kết nối được tới ${target}. Hãy kiểm tra máy tính đang chạy Anti-Mobile và cùng Wi-Fi / Tailscale.`);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-6 py-10 bg-zinc-950 safe-top safe-bottom">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center mb-4">
            <Server className="w-7 h-7 text-blue-400" />
          </div>
          <h1 className="text-xl font-bold text-zinc-100">Kết nối Anti-Mobile Server</h1>
          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            Nhập địa chỉ hiển thị trên máy tính Windows/Mac/Linux (ví dụ <span className="font-mono text-zinc-300">http://192.168.x.x:4500</span> hoặc link Tailscale/Tunnel).
          </p>
        </div>

        <form onSubmit={handleConnect} className="space-y-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Địa chỉ Bridge Server</label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://192.168.11.91:4500"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-3 text-sm text-zinc-100 font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={checking}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {checking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Đang kiểm tra...
              </>
            ) : (
              <>
                <span>Kết nối ngay</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 text-xs text-zinc-400 space-y-1.5">
          <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mẹo kết nối nhanh</span>
          </div>
          <p>1. Mở <strong className="text-zinc-200">Anti-Mobile-Windows-x64.exe</strong> trên PC.</p>
          <p>2. Xem dòng <span className="font-mono text-blue-400">Mobile: http://...</span> và nhập vào ô trên.</p>
        </div>
      </div>
    </div>
  );
};
