import React, { useEffect, useState } from 'react';
import { X, Save, Plus, Trash2, FolderCog } from 'lucide-react';
import { AppConfig } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, onSaved }) => {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setMsg('');
    fetch('/api/config', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setConfig(d))
      .catch(() => {});
  }, [open]);

  if (!open || !config) return null;

  const handleSave = async () => {
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(config)
      });
      if (res.ok) {
        setMsg('Đã lưu cấu hình!');
        onSaved();
        setTimeout(() => onClose(), 500);
      } else {
        setMsg('Lỗi khi lưu cấu hình');
      }
    } catch {
      setMsg('Không thể kết nối server');
    } finally {
      setSaving(false);
    }
  };

  const addCustomProfile = () => {
    const idx = config.customProfiles.length + 1;
    setConfig({
      ...config,
      customProfiles: [
        ...config.customProfiles,
        { id: `custom-${Date.now()}`, name: `Tài khoản ${idx}`, profileDir: '' }
      ]
    });
  };

  const removeCustomProfile = (id: string) => {
    setConfig({
      ...config,
      customProfiles: config.customProfiles.filter((p) => p.id !== id)
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto safe-bottom">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FolderCog className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-semibold">Cài đặt Anti-Mobile</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-zinc-800 text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Thư mục chứa các Profiles Antigravity</label>
            <input
              value={config.profilesDir}
              onChange={(e) => setConfig({ ...config, profilesDir: e.target.value })}
              placeholder="VD: F:\Antigravity\Antigravity\Profiles"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Thư mục Workspace mặc định (tuỳ chọn)</label>
            <input
              value={config.defaultWorkspace}
              onChange={(e) => setConfig({ ...config, defaultWorkspace: e.target.value })}
              placeholder="VD: F:\my_project"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Đường dẫn `agy` CLI (tự nhận: {config.detectedAgyPath || 'chưa thấy'})
            </label>
            <input
              value={config.agyPath}
              onChange={(e) => setConfig({ ...config, agyPath: e.target.value })}
              placeholder="Để trống để tự động tìm"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Mã PIN bảo mật (6 số hoặc "none" để tắt)</label>
            <input
              value={config.pin}
              onChange={(e) => setConfig({ ...config, pin: e.target.value })}
              placeholder="none"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-2 border-t border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-300">Tài khoản thêm thủ công</span>
              <button
                onClick={addCustomProfile}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm
              </button>
            </div>
            <div className="space-y-2">
              {config.customProfiles.map((cp, idx) => (
                <div key={cp.id} className="flex gap-2 items-center">
                  <input
                    value={cp.name}
                    onChange={(e) => {
                      const next = [...config.customProfiles];
                      next[idx] = { ...cp, name: e.target.value };
                      setConfig({ ...config, customProfiles: next });
                    }}
                    placeholder="Tên hiển thị"
                    className="w-1/3 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs"
                  />
                  <input
                    value={cp.profileDir || ''}
                    onChange={(e) => {
                      const next = [...config.customProfiles];
                      next[idx] = { ...cp, profileDir: e.target.value };
                      setConfig({ ...config, customProfiles: next });
                    }}
                    placeholder="Đường dẫn profile"
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs"
                  />
                  <button
                    onClick={() => removeCustomProfile(cp.id)}
                    className="p-2 text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {msg && <p className="text-xs text-emerald-400">{msg}</p>}

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
          </button>
        </div>
      </div>
    </div>
  );
};
