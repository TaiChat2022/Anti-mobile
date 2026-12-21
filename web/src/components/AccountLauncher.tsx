import React, { useState } from 'react';
import {
  QrCode,
  Settings,
  Layers,
  User,
  Play,
  RefreshCw,
  MonitorSmartphone,
  Sparkles,
  ChevronRight,
  Gauge,
  Server
} from 'lucide-react';
import { EngineType, LaunchMode, Profile } from '../types';
import { apiFetch } from '../lib/api';

interface AccountLauncherProps {
  profiles: Profile[];
  loading: boolean;
  onRefresh: () => void;
  onOpenQr: () => void;
  onOpenSettings: () => void;
  onChangeServer: () => void;
  onLaunch: (selectedIds: string[], mode: LaunchMode, engine: EngineType) => void;
}

export const AccountLauncher: React.FC<AccountLauncherProps> = ({
  profiles,
  loading,
  onRefresh,
  onOpenQr,
  onOpenSettings,
  onChangeServer,
  onLaunch
}) => {
  const [mode, setMode] = useState<LaunchMode>('single');
  const [engine, setEngine] = useState<EngineType>('stream');
  const [multiOrder, setMultiOrder] = useState<string[]>([]);
  const [usageModal, setUsageModal] = useState<{ name: string; text: string } | null>(null);
  const [checkingUsageId, setCheckingUsageId] = useState<string | null>(null);

  const toggleMulti = (id: string) => {
    setMultiOrder((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCardTap = (profile: Profile) => {
    if (mode === 'single') {
      onLaunch([profile.id], 'single', engine);
    } else {
      toggleMulti(profile.id);
    }
  };

  const checkUsage = async (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation();
    setCheckingUsageId(profile.id);
    try {
      const res = await apiFetch(`/api/profiles/${encodeURIComponent(profile.id)}/usage`);
      const data = await res.json();
      setUsageModal({
        name: profile.name,
        text: data.output || data.error || 'Không có dữ liệu quota'
      });
    } catch {
      setUsageModal({ name: profile.name, text: 'Không thể kiểm tra quota' });
    } finally {
      setCheckingUsageId(null);
    }
  };

  const selectedProfiles = multiOrder
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is Profile => Boolean(p));

  return (
    <div className="min-h-full flex flex-col bg-zinc-950 safe-top safe-bottom">
      {/* Top Header */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-zinc-900">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="Anti-Mobile" className="w-8 h-8 rounded-xl" />
          <div>
            <h1 className="text-base font-bold tracking-tight text-zinc-100 leading-tight">
              Anti-Mobile
            </h1>
            <p className="text-[11px] text-zinc-400">100% Antigravity • Android & iOS</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onRefresh}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 active:scale-95 transition"
            title="Làm mới"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onOpenQr}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-blue-400 active:scale-95 transition"
            title="Kết nối QR"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            onClick={onChangeServer}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 active:scale-95 transition"
            title="Đổi Server"
          >
            <Server className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 active:scale-95 transition"
            title="Cài đặt"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mode & Engine Selectors */}
      <div className="px-4 pt-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-900 rounded-2xl border border-zinc-800">
          <button
            onClick={() => setMode('single')}
            className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              mode === 'single'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            1 Tài khoản
          </button>
          <button
            onClick={() => setMode('multi')}
            className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              mode === 'multi'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Multi-Anti (Liên tiếp)
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-900/70 rounded-2xl border border-zinc-800/80">
          <button
            onClick={() => setEngine('hub')}
            className={`py-2 px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              engine === 'hub'
                ? 'bg-zinc-800 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400'
            }`}
          >
            <MonitorSmartphone className="w-3.5 h-3.5" />
            100% Antigravity Hub
          </button>
          <button
            onClick={() => setEngine('stream')}
            className={`py-2 px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              engine === 'stream'
                ? 'bg-zinc-800 text-purple-400 border border-purple-500/30'
                : 'text-zinc-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Mobile Stream / Auto
          </button>
        </div>
      </div>

      {/* Helper hint */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between text-xs text-zinc-400">
        <span>
          {mode === 'single'
            ? 'Chạm vào 1 tài khoản để mở ngay 100% Antigravity:'
            : 'Chạm theo thứ tự để chạy nhiều Anti liên tiếp:'}
        </span>
        {mode === 'multi' && multiOrder.length > 0 && (
          <button
            onClick={() => setMultiOrder([])}
            className="text-blue-400 hover:underline"
          >
            Bỏ chọn ({multiOrder.length})
          </button>
        )}
      </div>

      {/* Profile List */}
      <main className="flex-1 overflow-y-auto px-4 py-2 space-y-2.5 pb-28">
        {profiles.map((profile) => {
          const orderIdx = multiOrder.indexOf(profile.id);
          const isSelected = orderIdx !== -1;
          const isRunning = profile.hub?.status === 'running';

          return (
            <div
              key={profile.id}
              onClick={() => handleCardTap(profile)}
              className={`relative rounded-2xl p-3.5 border transition cursor-pointer active:scale-[0.99] flex items-center justify-between ${
                isSelected
                  ? 'bg-blue-500/10 border-blue-500/60'
                  : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0 relative"
                  style={{ backgroundColor: profile.color }}
                >
                  {mode === 'multi' && isSelected ? (
                    <span>{orderIdx + 1}</span>
                  ) : (
                    <span>{profile.name.slice(0, 2).toUpperCase()}</span>
                  )}
                  {isRunning && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-zinc-950" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-zinc-100 truncate">
                      {profile.name}
                    </span>
                    {isRunning && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Running
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate">
                    {profile.profileDir || 'Tài khoản hệ thống mặc định'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                <button
                  onClick={(e) => checkUsage(e, profile)}
                  className="p-2 rounded-xl bg-zinc-950/70 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                  title="Kiểm tra Quota"
                >
                  <Gauge className={`w-4 h-4 ${checkingUsageId === profile.id ? 'animate-spin text-blue-400' : ''}`} />
                </button>
                {mode === 'single' && (
                  <ChevronRight className="w-4 h-4 text-zinc-500" />
                )}
              </div>
            </div>
          );
        })}
      </main>

      {/* Multi-Anti Floating Launch Bar */}
      {mode === 'multi' && multiOrder.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent safe-bottom">
          <div className="max-w-lg mx-auto bg-zinc-900 border border-zinc-800 rounded-2xl p-3 shadow-2xl">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mb-2.5">
              {selectedProfiles.map((p, idx) => (
                <React.Fragment key={p.id}>
                  <span className="text-[11px] px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 whitespace-nowrap">
                    {idx + 1}. {p.name}
                  </span>
                  {idx < selectedProfiles.length - 1 && (
                    <span className="text-zinc-600 text-xs">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <button
              onClick={() => onLaunch(multiOrder, 'multi', engine)}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Chạy Multi-Anti ({multiOrder.length} tài khoản liên tiếp)
            </button>
          </div>
        </div>
      )}

      {/* Usage / Quota Modal */}
      {usageModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setUsageModal(null)}
        >
          <div
            className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold mb-2">Quota — {usageModal.name}</h3>
            <pre className="text-xs text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-xl p-3 whitespace-pre-wrap max-h-64 overflow-y-auto font-mono">
              {usageModal.text}
            </pre>
            <button
              onClick={() => setUsageModal(null)}
              className="mt-3 w-full py-2 rounded-xl bg-zinc-800 text-sm font-medium"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
