import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Eye,
  Loader2,
  Send,
  Square,
  RotateCcw,
  Layers
} from 'lucide-react';
import { EngineType, LaunchMode, ModelOption, Profile, SequenceStrategy } from '../types';

interface AntiViewportProps {
  profiles: Profile[];
  selectedIds: string[];
  mode: LaunchMode;
  initialEngine: EngineType;
  onExit: () => void;
}

interface StreamMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  profileName?: string;
  text: string;
  tools?: string[];
  isError?: boolean;
}

export const AntiViewport: React.FC<AntiViewportProps> = ({
  profiles,
  selectedIds,
  mode,
  initialEngine,
  onExit
}) => {
  const orderedProfiles = selectedIds
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is Profile => Boolean(p));

  const [activeIdx, setActiveIdx] = useState(0);
  const [engine, setEngine] = useState<EngineType>(initialEngine);
  const [zenMode, setZenMode] = useState(false);

  // Hub state
  const [hubStarting, setHubStarting] = useState(false);
  const [hubReady, setHubReady] = useState(false);
  const [hubError, setHubError] = useState('');
  const [iframeKey, setIframeKey] = useState(0);

  // Stream / Sequential state
  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [strategy, setStrategy] = useState<SequenceStrategy>('failover');
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<StreamMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [runningProfileName, setRunningProfileName] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const activeProfile = orderedProfiles[activeIdx] || orderedProfiles[0];

  // Start Hub when in Hub engine
  useEffect(() => {
    if (engine !== 'hub' || !activeProfile) return;
    let cancelled = false;

    const bootHub = async () => {
      setHubStarting(true);
      setHubReady(false);
      setHubError('');
      try {
        const res = await fetch(`/api/profiles/${encodeURIComponent(activeProfile.id)}/hub/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({})
        });
        const data = await res.json();
        if (cancelled) return;
        if (res.ok && data.hub?.status === 'running') {
          setHubReady(true);
          setIframeKey((k) => k + 1);
        } else {
          setHubError(data.error || data.hub?.error || 'Không thể khởi động Antigravity Hub');
        }
      } catch {
        if (!cancelled) setHubError('Lỗi kết nối tới server');
      } finally {
        if (!cancelled) setHubStarting(false);
      }
    };

    bootHub();
    return () => {
      cancelled = true;
    };
  }, [engine, activeProfile?.id]);

  // Fetch models when in Stream engine
  useEffect(() => {
    if (engine !== 'stream' || !activeProfile) return;
    fetch(`/api/profiles/${encodeURIComponent(activeProfile.id)}/models`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length > 0) {
          setModels(d.models);
          if (!selectedModel) setSelectedModel(d.models[0].id);
        }
      })
      .catch(() => {});
  }, [engine, activeProfile?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!activeProfile) return null;

  const extractEventText = (evt: Record<string, unknown>): string => {
    if (typeof evt.text === 'string') return evt.text;
    if (typeof evt.delta === 'string') return evt.delta;
    if (typeof evt.content === 'string') return evt.content;
    if (evt.message && typeof (evt.message as Record<string, unknown>).content === 'string') {
      return String((evt.message as Record<string, unknown>).content);
    }
    if (Array.isArray((evt.message as Record<string, unknown>)?.content)) {
      const parts = (evt.message as Record<string, unknown>).content as Array<Record<string, unknown>>;
      return parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
    }
    return '';
  };

  const runStream = async () => {
    const trimmed = promptInput.trim();
    if (!trimmed || streaming) return;

    setPromptInput('');
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg: StreamMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed
    };
    setMessages((prev) => [...prev, userMsg]);

    const isMultiSequence = mode === 'multi' && orderedProfiles.length > 1;
    const endpoint = isMultiSequence
      ? '/api/sequence/run'
      : `/api/profiles/${encodeURIComponent(activeProfile.id)}/chat/stream`;

    const payload = isMultiSequence
      ? {
          profileIds: orderedProfiles.map((p) => p.id),
          prompts: strategy === 'pipeline' ? trimmed.split(/\n---\n/).map((s) => s.trim()).filter(Boolean) : [trimmed],
          mode: strategy,
          model: selectedModel || undefined
        }
      : {
          prompt: trimmed,
          model: selectedModel || undefined
        };

    let currentAssistantId = '';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: controller.signal,
        body: JSON.stringify(payload)
      });

      if (!res.body) throw new Error('No stream body');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;

          let data: Record<string, unknown>;
          try {
            data = JSON.parse(raw);
          } catch {
            continue;
          }

          if (currentEvent === 'start' || currentEvent === 'step_start') {
            const pName = String(data.profileName || activeProfile.name);
            setRunningProfileName(pName);
            currentAssistantId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            setMessages((prev) => [
              ...prev,
              { id: currentAssistantId, role: 'assistant', profileName: pName, text: '', tools: [] }
            ]);
          } else if (currentEvent === 'agy') {
            const evt = (data.event || {}) as Record<string, unknown>;
            const chunk = extractEventText(evt);
            if (chunk && currentAssistantId) {
              setMessages((prev) =>
                prev.map((m) => (m.id === currentAssistantId ? { ...m, text: m.text + chunk } : m))
              );
            } else if (evt.type === 'tool_use' || evt.tool_name) {
              const toolLabel = String(evt.name || evt.tool_name || 'tool');
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === currentAssistantId
                    ? { ...m, tools: [...(m.tools || []), toolLabel] }
                    : m
                )
              );
            }
          } else if ((currentEvent === 'done' || currentEvent === 'step_done') && data.ok === false) {
            setMessages((prev) => [
              ...prev,
              {
                id: `err-${Date.now()}`,
                role: 'system',
                text: `${String(data.profileId || '')}: ${String(data.error || 'Lỗi thực thi')}`,
                isError: true
              }
            ]);
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'system', text: 'Đã dừng hoặc mất kết nối', isError: true }
        ]);
      }
    } finally {
      setStreaming(false);
      setRunningProfileName('');
      abortRef.current = null;
    }
  };

  const stopStream = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="h-full flex flex-col bg-zinc-950 safe-top safe-bottom relative">
      {/* Ultra-slim 44px Top Switcher Bar (hidden in Zen 100% Fullscreen mode) */}
      {!zenMode ? (
        <div className="h-11 px-2 border-b border-zinc-900 bg-zinc-950/95 flex items-center justify-between gap-2 shrink-0">
          <button
            onClick={onExit}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 shrink-0"
            title="Quay lại chọn tài khoản"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Multi-Anti Sequential Pills */}
          <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {orderedProfiles.map((p, idx) => (
              <button
                key={p.id}
                onClick={() => setActiveIdx(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                  idx === activeIdx
                    ? 'bg-blue-600 text-white'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {mode === 'multi' && <span className="opacity-75">{idx + 1}.</span>}
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          {/* Prev/Next + Engine + Zen toggle */}
          <div className="flex items-center gap-1 shrink-0">
            {orderedProfiles.length > 1 && (
              <>
                <button
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  disabled={activeIdx === 0}
                  className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 disabled:opacity-30"
                  title="Tài khoản trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setActiveIdx((i) => Math.min(orderedProfiles.length - 1, i + 1))}
                  disabled={activeIdx === orderedProfiles.length - 1}
                  className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 disabled:opacity-30"
                  title="Tài khoản tiếp theo"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              onClick={() => setEngine((e) => (e === 'hub' ? 'stream' : 'hub'))}
              className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-medium text-zinc-300"
              title="Đổi chế độ Hub / Stream"
            >
              {engine === 'hub' ? 'Hub' : 'Stream'}
            </button>

            <button
              onClick={() => setZenMode(true)}
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              title="Ẩn thanh trên (100% Fullscreen)"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setZenMode(false)}
          className="fixed top-3 right-3 z-40 px-2.5 py-1.5 rounded-full bg-zinc-900/80 backdrop-blur border border-zinc-700 text-xs text-zinc-200 flex items-center gap-1 shadow-lg"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{activeProfile.name}</span>
        </button>
      )}

      {/* Main 100% Antigravity Content */}
      {engine === 'hub' ? (
        <div className="flex-1 relative bg-zinc-950">
          {hubStarting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-zinc-300">
              <Loader2 className="w-7 h-7 animate-spin text-blue-400" />
              <p className="text-sm">Đang mở Antigravity Hub cho {activeProfile.name}...</p>
            </div>
          )}

          {hubError && !hubStarting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3">
              <p className="text-sm text-red-400">{hubError}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setIframeKey((k) => k + 1)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-medium flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Thử lại
                </button>
                <button
                  onClick={() => setEngine('stream')}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-medium"
                >
                  Chuyển sang Mobile Stream
                </button>
              </div>
            </div>
          )}

          {hubReady && (
            <>
              <iframe
                key={`${activeProfile.id}-${iframeKey}`}
                src={`/hub/${encodeURIComponent(activeProfile.id)}/`}
                title={`Antigravity Hub - ${activeProfile.name}`}
                className="w-full h-full border-0 bg-zinc-950"
                allow="clipboard-read; clipboard-write; microphone"
              />
              {!zenMode && (
                <a
                  href={`/hub/${encodeURIComponent(activeProfile.id)}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="fixed bottom-4 right-4 z-30 p-2.5 rounded-full bg-zinc-900/85 border border-zinc-700 text-zinc-200 shadow-lg"
                  title="Mở tab riêng 100%"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Stream / Sequential Controls */}
          <div className="px-3 py-2 border-b border-zinc-900 flex items-center gap-2 overflow-x-auto no-scrollbar bg-zinc-950">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 max-w-[180px]"
            >
              {models.length === 0 && <option value="">Mặc định (agy)</option>}
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            {mode === 'multi' && orderedProfiles.length > 1 && (
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                <Layers className="w-3.5 h-3.5 text-blue-400 ml-1.5" />
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as SequenceStrategy)}
                  className="bg-transparent px-1.5 py-1 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="failover" className="bg-zinc-900">Auto-Failover (Hết quota đổi acc)</option>
                  <option value="broadcast-sequential" className="bg-zinc-900">Chạy lần lượt tất cả</option>
                  <option value="pipeline" className="bg-zinc-900">Pipeline (ngăn cách bằng ---)</option>
                </select>
              </div>
            )}

            {runningProfileName && (
              <span className="text-[11px] text-blue-400 whitespace-nowrap flex items-center gap-1 ml-auto">
                <Loader2 className="w-3 h-3 animate-spin" /> {runningProfileName}
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 text-zinc-500">
                <p className="text-sm font-medium text-zinc-300">
                  {mode === 'multi' && orderedProfiles.length > 1
                    ? `Multi-Anti Sequential (${orderedProfiles.length} tài khoản)`
                    : `Antigravity (${activeProfile.name})`}
                </p>
                <p className="text-xs mt-1">
                  Nhập lệnh bên dưới để chạy trực tiếp qua Antigravity CLI trên điện thoại.
                </p>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {m.profileName && (
                  <span className="text-[10px] text-zinc-400 mb-1 px-1">{m.profileName}</span>
                )}
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : m.isError
                      ? 'bg-red-500/15 border border-red-500/30 text-red-300 text-xs'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-100'
                  }`}
                >
                  {m.tools && m.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {m.tools.map((t, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {m.text || (streaming ? '...' : '')}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-zinc-900 bg-zinc-950 flex items-end gap-2">
            <textarea
              rows={1}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  runStream();
                }
              }}
              placeholder="Nhắn với Antigravity..."
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-zinc-100 resize-none max-h-32 focus:outline-none focus:border-blue-500"
            />
            {streaming ? (
              <button
                onClick={stopStream}
                className="p-3 rounded-2xl bg-red-600 text-white shrink-0"
                title="Dừng"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                onClick={runStream}
                disabled={!promptInput.trim()}
                className="p-3 rounded-2xl bg-blue-600 text-white disabled:opacity-40 shrink-0"
                title="Gửi"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
