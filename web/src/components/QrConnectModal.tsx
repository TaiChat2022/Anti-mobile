import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Smartphone, Globe } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface QrConnectModalProps {
  open: boolean;
  onClose: () => void;
}

export const QrConnectModal: React.FC<QrConnectModalProps> = ({ open, onClose }) => {
  const [data, setData] = useState<{ urls: string[]; primaryUrl: string; qrDataUrl: string } | null>(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!open) return;
    apiFetch('/api/qr')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const copyText = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(''), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto safe-bottom">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-semibold">Mở trên Android & iOS</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-zinc-800 text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {data?.qrDataUrl && (
          <div className="flex flex-col items-center bg-white rounded-2xl p-4 mb-4">
            <img src={data.qrDataUrl} alt="QR Connect" className="w-52 h-52" />
            <p className="text-xs text-zinc-600 mt-1 font-medium">Quét bằng Camera iPhone hoặc Android</p>
          </div>
        )}

        <div className="space-y-2 mb-4">
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Địa chỉ LAN cùng Wi-Fi</p>
          {(data?.urls || []).map((url) => (
            <div key={url} className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5">
              <span className="text-sm font-mono text-blue-400 truncate">{url}</span>
              <button
                onClick={() => copyText(url)}
                className="ml-2 p-1.5 rounded-lg bg-zinc-800 text-zinc-200 shrink-0"
              >
                {copied === url ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          ))}
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 space-y-2 text-xs text-zinc-300">
          <div className="flex items-center gap-1.5 font-semibold text-zinc-100">
            <Globe className="w-4 h-4 text-emerald-400" />
            <span>Cài thành App (Free 100%)</span>
          </div>
          <p><strong>iOS (Safari):</strong> Mở link trên Safari → bấm nút <em>Share</em> → chọn <em>Add to Home Screen</em>.</p>
          <p><strong>Android (Chrome):</strong> Mở link trên Chrome → bấm <em>⋮</em> → chọn <em>Install app / Add to Home screen</em>.</p>
          <p className="text-zinc-400">
            <strong>Dùng 4G/5G từ xa:</strong> Cài Tailscale hoặc Cloudflare Tunnel miễn phí trên máy tính để truy cập mọi lúc mọi nơi.
          </p>
        </div>
      </div>
    </div>
  );
};
