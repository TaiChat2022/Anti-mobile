import React, { useState } from 'react';
import { X, Plus, Trash2, Play, Layers } from 'lucide-react';
import { Profile, SequenceStrategy } from '../types';

interface TaskQueueDrawerProps {
  open: boolean;
  profiles: Profile[];
  strategy: SequenceStrategy;
  onChangeStrategy: (s: SequenceStrategy) => void;
  onClose: () => void;
  onRunQueue: (prompts: string[], strategy: SequenceStrategy) => void;
}

export const TaskQueueDrawer: React.FC<TaskQueueDrawerProps> = ({
  open,
  profiles,
  strategy,
  onChangeStrategy,
  onClose,
  onRunQueue
}) => {
  const [draft, setDraft] = useState('');
  const [items, setItems] = useState<string[]>([]);

  if (!open) return null;

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setItems((prev) => [...prev, trimmed]);
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-4 flex flex-col max-h-[85vh] safe-bottom">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Task Queue ({profiles.length} tài khoản)
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mb-3">
          <label className="block text-[11px] text-zinc-400 mb-1">Chiến lược chạy Multi-Anti:</label>
          <select
            value={strategy}
            onChange={(e) => onChangeStrategy(e.target.value as SequenceStrategy)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200"
          >
            <option value="pipeline">Pipeline — mỗi task giao cho 1 tài khoản kế tiếp</option>
            <option value="failover">Auto-Failover — hết quota tự đổi tài khoản</option>
            <option value="broadcast-sequential">Lần lượt tất cả tài khoản</option>
          </select>
        </div>

        <div className="flex gap-2 mb-3">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder="Thêm task vào hàng đợi..."
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100"
          />
          <button
            onClick={addItem}
            disabled={!draft.trim()}
            className="px-3 rounded-xl bg-zinc-800 text-zinc-200 disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 mb-3">
          {items.length === 0 && (
            <p className="text-xs text-zinc-500 text-center py-6">
              Thêm các prompt vào đây để chạy tự động liên tiếp trên {profiles.length} tài khoản.
            </p>
          )}
          {items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs"
            >
              <span className="text-zinc-200 truncate pr-2">
                <strong className="text-sky-400 mr-1.5">{idx + 1}.</strong>
                {item}
              </span>
              <button
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                className="text-zinc-500 hover:text-red-400 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          disabled={items.length === 0}
          onClick={() => {
            onRunQueue(items, strategy);
            setItems([]);
            onClose();
          }}
          className="w-full py-3 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <Play className="w-4 h-4 fill-current" />
          Chạy Queue ({items.length} task)
        </button>
      </div>
    </div>
  );
};
