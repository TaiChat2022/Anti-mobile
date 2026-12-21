import React, { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  KeyRound,
  ChevronLeft,
  Send,
  Square,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  Sparkles,
  Server
} from 'lucide-react';
import {
  GEMINI_MODELS,
  GeminiKeyEntry,
  StandaloneMessage,
  loadGeminiKeys,
  loadStandaloneChats,
  saveGeminiKeys,
  saveStandaloneChats,
  streamGeminiChat
} from '../lib/geminiClient';
import { MessageContent } from './MessageContent';

interface StandaloneChatProps {
  onBackToLauncher: () => void;
}

const QUICK_PROMPTS = [
  'Giải thích đoạn code này',
  'Tìm & sửa lỗi giúp tôi',
  'Tối ưu thuật toán nhanh hơn',
  'Viết script tự động hóa'
];

export const StandaloneChat: React.FC<StandaloneChatProps> = ({ onBackToLauncher }) => {
  const [keys, setKeys] = useState<GeminiKeyEntry[]>(() => loadGeminiKeys());
  const [activeTab, setActiveTab] = useState<'chat' | 'keys'>(() =>
    loadGeminiKeys().length === 0 ? 'keys' : 'chat'
  );
  const [model, setModel] = useState(GEMINI_MODELS[0].id);
  const [messages, setMessages] = useState<StandaloneMessage[]>(() => loadStandaloneChats());
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [activeKeyName, setActiveKeyName] = useState('');

  // Add key form
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveStandaloneChats(messages);
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newKeyValue.trim();
    if (!cleaned) return;
    const next: GeminiKeyEntry[] = [
      ...keys,
      {
        id: `k-${Date.now()}`,
        name: newKeyName.trim() || `Acc ${keys.length + 1}`,
        apiKey: cleaned
      }
    ];
    setKeys(next);
    saveGeminiKeys(next);
    setNewKeyName('');
    setNewKeyValue('');
    if (next.length === 1) {
      setActiveTab('chat');
    }
  };

  const removeKey = (id: string) => {
    const next = keys.filter((k) => k.id !== id);
    setKeys(next);
    saveGeminiKeys(next);
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || streaming) return;

    if (keys.length === 0) {
      setActiveTab('keys');
      return;
    }

    if (!overrideText) setInput('');
    setStreaming(true);

    const userMsg: StandaloneMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed
    };
    const assistantId = `a-${Date.now() + 1}`;
    const updatedHistory = [...messages, userMsg];
    setMessages([...updatedHistory, { id: assistantId, role: 'assistant', text: '', keyName: keys[0].name }]);

    const controller = new AbortController();
    abortRef.current = controller;

    const result = await streamGeminiChat({
      keys,
      model,
      messages: updatedHistory,
      signal: controller.signal,
      onKeyActive: (k) => {
        setActiveKeyName(k.name);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, keyName: k.name } : m))
        );
      },
      onChunk: (chunk) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunk } : m))
        );
      },
      onKeyFailover: (failed, reason) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}-${Math.random()}`,
            role: 'system',
            text: `${failed.name} lỗi/hết quota (${reason}) → tự chuyển sang Key tiếp theo...`,
            isError: true
          }
        ]);
      }
    });

    if (!result.ok && result.error && result.error !== 'Đã dừng') {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'system', text: result.error || 'Lỗi', isError: true }
      ]);
    }

    setStreaming(false);
    setActiveKeyName('');
    abortRef.current = null;
  };

  return (
    <div className="h-full flex flex-col bg-zinc-950 safe-top safe-bottom">
      {/* Top Floating Pill Bar */}
      <div className="px-3 pt-2.5 pb-1.5 shrink-0 flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-900/90 backdrop-blur-md border border-zinc-800 shadow-xl">
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
              activeTab === 'chat'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>
          <button
            onClick={() => setActiveTab('keys')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
              activeTab === 'keys'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Keys ({keys.length})</span>
          </button>
        </div>

        <span className="text-[11px] text-zinc-500">
          Chế độ Độc lập trên Mobile • {keys.length > 1 ? `Xoay vòng ${keys.length} Key liên tiếp` : 'Không cần PC'}
        </span>
      </div>

      {activeTab === 'chat' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-3">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <Sparkles className="w-8 h-8 text-sky-400/80 mb-2" />
                <p className="text-sm font-semibold text-zinc-100">Anti-Mobile Độc lập</p>
                <p className="text-xs text-zinc-500 mt-1 mb-4">
                  Chạy trực tiếp trên điện thoại, tự động đổi Key khi hết quota.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      onClick={() => sendMessage(qp)}
                      className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 active:scale-95 transition"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {m.keyName && m.role === 'assistant' && (
                  <span className="text-[10px] text-zinc-500 mb-1 px-1">{m.keyName}</span>
                )}
                <div
                  className={`max-w-[94%] rounded-2xl ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white px-3.5 py-2.5 text-sm whitespace-pre-wrap'
                      : m.isError
                      ? 'bg-red-500/15 border border-red-500/30 text-red-300 px-3 py-2 text-xs'
                      : 'px-1 py-1 w-full'
                  }`}
                >
                  {m.role === 'assistant' ? <MessageContent text={m.text} /> : m.text}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Bottom Composer */}
          <div className="px-3 pt-1 pb-2.5 bg-gradient-to-t from-zinc-950 via-zinc-950 to-transparent space-y-2 shrink-0">
            {streaming && (
              <div className="px-2 text-[11px] text-zinc-400">
                Generating... {activeKeyName ? `(${activeKeyName})` : ''}
              </div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-full px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-zinc-900">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Send a message..."
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-4 py-2.5 text-sm text-zinc-100 resize-none max-h-28 focus:outline-none focus:border-sky-500"
              />
              {streaming ? (
                <button
                  onClick={() => abortRef.current?.abort()}
                  className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  className="w-10 h-10 rounded-full bg-sky-500 text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <button
                onClick={onBackToLauncher}
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                title="Quay lại"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={onBackToLauncher}
                className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1.5"
              >
                <Server className="w-3.5 h-3.5 text-emerald-400" />
                <span>Chuyển PC Bridge</span>
              </button>

              <button
                onClick={() => setMessages([])}
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                title="Xóa đoạn chat"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Keys Manager Tab */
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          <form onSubmit={addKey} className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">Thêm Gemini API Key (Free)</h2>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-sky-400 flex items-center gap-1"
              >
                <span>Lấy Key free</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <input
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Tên gợi nhớ (VD: Acc 1, Acc 2...)"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100"
            />
            <input
              type="password"
              value={newKeyValue}
              onChange={(e) => setNewKeyValue(e.target.value)}
              placeholder="Dán AIzaSy... vào đây"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono"
            />
            <button
              type="submit"
              disabled={!newKeyValue.trim()}
              className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" /> Thêm Key vào danh sách xoay vòng
            </button>
          </form>

          <div className="space-y-2">
            <p className="text-xs text-zinc-400 px-1">
              Danh sách Key ({keys.length}) — tự động chuyển từ trên xuống khi hết quota:
            </p>
            {keys.map((k, idx) => (
              <div
                key={k.id}
                className="flex items-center justify-between bg-zinc-900/70 border border-zinc-800 rounded-2xl px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">
                    {idx + 1}. {k.name}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500">
                    {k.apiKey.slice(0, 8)}••••••{k.apiKey.slice(-4)}
                  </p>
                </div>
                <button
                  onClick={() => removeKey(k.id)}
                  className="p-2 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={onBackToLauncher}
            className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300"
          >
            Quay lại màn hình chính
          </button>
        </div>
      )}
    </div>
  );
};
