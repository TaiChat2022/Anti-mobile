import React, { useState } from 'react';
import { Lock, Delete, ShieldCheck } from 'lucide-react';
import { apiFetch, setStoredToken } from '../lib/api';

interface PinGateProps {
  onVerified: () => void;
}

export const PinGate: React.FC<PinGateProps> = ({ onVerified }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitPin = async (code: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: code })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data?.token) {
          setStoredToken(data.token);
        }
        onVerified();
      } else {
        setError(data?.error || 'Mã PIN không đúng');
        setPin('');
      }
    } catch {
      setError('Không thể kết nối tới server');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (loading) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === 6) {
      submitPin(next);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-6 py-10 bg-zinc-950 safe-top safe-bottom">
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center mb-4">
          <Lock className="w-7 h-7 text-blue-400" />
        </div>
        <h1 className="text-xl font-semibold text-zinc-100">Anti-Mobile</h1>
        <p className="text-sm text-zinc-400 mt-1 text-center">
          Nhập mã PIN 6 số để mở khóa Antigravity
        </p>

        <div className="flex gap-3 my-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                i < pin.length
                  ? 'bg-blue-400 border-blue-400 scale-110'
                  : 'border-zinc-700 bg-zinc-900'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs text-red-400 mb-4">{error}</p>}

        <div className="grid grid-cols-3 gap-3 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-zinc-900 active:bg-zinc-800 border border-zinc-800 text-xl font-medium text-zinc-100 transition"
            >
              {d}
            </button>
          ))}
          <button
            onClick={() => submitPin(pin)}
            disabled={!pin || loading}
            className="h-14 rounded-2xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center disabled:opacity-30"
            title="Xác nhận"
          >
            <ShieldCheck className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-zinc-900 active:bg-zinc-800 border border-zinc-800 text-xl font-medium text-zinc-100 transition"
          >
            0
          </button>
          <button
            onClick={handleBackspace}
            className="h-14 rounded-2xl bg-zinc-900 active:bg-zinc-800 border border-zinc-800 text-zinc-300 flex items-center justify-center"
            title="Xóa"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
