import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  EyeOff,
  Eye,
  Loader2,
  Send,
  Square,
  RotateCcw,
  Layers,
  MessageSquare,
  FolderOpen,
  GitBranch,
  Settings as SettingsIcon,
  MonitorSmartphone,
  Sparkles,
  MoreHorizontal,
  FileCode,
  Gauge,
  Save,
  ListTodo,
  FolderSearch,
  Globe,
  Copy,
  Check
} from 'lucide-react';
import { AppConfig, EngineType, LaunchMode, ModelOption, Profile, SequenceStrategy } from '../types';
import { apiFetch, apiUrl } from '../lib/api';
import { FileBrowser } from './FileBrowser';
import { MessageContent } from './MessageContent';
import { GitView } from './GitView';
import { DirectoryPickerModal } from './DirectoryPickerModal';
import { TaskQueueDrawer } from './TaskQueueDrawer';

interface AntiViewportProps {
  profiles: Profile[];
  selectedIds: string[];
  mode: LaunchMode;
  initialEngine: EngineType;
  onExit: () => void;
}

type StudioTab = 'chat' | 'files' | 'git' | 'settings';
type AgentMode = 'plan' | 'auto' | 'accept-edits';

interface StreamMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  profileName?: string;
  text: string;
  tools?: string[];
  isError?: boolean;
}

const QUICK_COMMANDS = [
  'Kiểm tra lỗi & chạy test',
  'Tóm tắt git status & thay đổi',
  'Giải thích kiến trúc dự án',
  'Tối ưu code hiện tại'
];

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

  const [activeTab, setActiveTab] = useState<StudioTab>('chat');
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
  const [agentMode, setAgentMode] = useState<AgentMode>('plan');
  const [strategy, setStrategy] = useState<SequenceStrategy>('failover');
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<StreamMessage[]>([]);
  const [collapsedTools, setCollapsedTools] = useState<Record<string, boolean>>({});
  const [streaming, setStreaming] = useState(false);
  const [runningProfileName, setRunningProfileName] = useState('');
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [usageInfo, setUsageInfo] = useState('');

  // Inline Settings & Tunnel state
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [devices, setDevices] = useState<Array<{ id: string; ip: string; userAgent: string }>>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState('');
  const [dirPicker, setDirPicker] = useState<'workspace' | 'profiles' | null>(null);
  const [tunnelStatus, setTunnelStatus] = useState<{ status: string; url: string; error: string }>({
    status: 'stopped',
    url: '',
    error: ''
  });
  const [copiedTunnel, setCopiedTunnel] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const activeProfile = orderedProfiles[activeIdx] || orderedProfiles[0];

  // Start Hub when in Hub engine
  useEffect(() => {
    if (activeTab !== 'chat' || engine !== 'hub' || !activeProfile) return;
    let cancelled = false;

    const bootHub = async () => {
      setHubStarting(true);
      setHubReady(false);
      setHubError('');
      try {
        const res = await apiFetch(`/api/profiles/${encodeURIComponent(activeProfile.id)}/hub/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
  }, [activeTab, engine, activeProfile?.id]);

  // Fetch models
  useEffect(() => {
    if (!activeProfile) return;
    apiFetch(`/api/profiles/${encodeURIComponent(activeProfile.id)}/models`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length > 0) {
          setModels(d.models);
          if (!selectedModel) setSelectedModel(d.models[0].id);
        }
      })
      .catch(() => {});
  }, [activeProfile?.id]);

  // Fetch inline settings, devices & tunnel status
  useEffect(() => {
    if (activeTab !== 'settings') return;
    setConfigMsg('');
    apiFetch('/api/config')
      .then((r) => r.json())
      .then((d) => setConfig(d))
      .catch(() => {});
    apiFetch('/api/auth/devices')
      .then((r) => r.json())
      .then((d) => setDevices(Array.isArray(d.devices) ? d.devices : []))
      .catch(() => {});
    apiFetch('/api/tunnel/status')
      .then((r) => r.json())
      .then((d) => setTunnelStatus(d))
      .catch(() => {});
  }, [activeTab]);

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

  const executePromptStream = async (promptsList: string[], overrideStrategy?: SequenceStrategy) => {
    if (promptsList.length === 0 || streaming) return;

    const effectiveStrategy = overrideStrategy || strategy;
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: promptsList.join('\n---\n') }
    ]);

    const isMultiSequence = (mode === 'multi' && orderedProfiles.length > 1) || promptsList.length > 1;
    const endpoint = isMultiSequence
      ? '/api/sequence/run'
      : `/api/profiles/${encodeURIComponent(activeProfile.id)}/chat/stream`;

    const payload = isMultiSequence
      ? {
          profileIds: orderedProfiles.map((p) => p.id),
          prompts: promptsList,
          mode: effectiveStrategy,
          model: selectedModel || undefined,
          agentMode
        }
      : {
          prompt: promptsList[0],
          model: selectedModel || undefined,
          agentMode
        };

    let currentAssistantId = '';

    try {
      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  const runStream = async (overrideText?: string) => {
    const trimmed = (overrideText ?? promptInput).trim();
    if (!trimmed || streaming) return;
    if (!overrideText) setPromptInput('');
    const list =
      mode === 'multi' && orderedProfiles.length > 1 && strategy === 'pipeline'
        ? trimmed.split(/\n---\n/).map((s) => s.trim()).filter(Boolean)
        : [trimmed];
    await executePromptStream(list);
  };

  const checkUsage = async () => {
    setQuickMenuOpen(false);
    setUsageInfo('Đang kiểm tra quota...');
    try {
      const res = await apiFetch(`/api/profiles/${encodeURIComponent(activeProfile.id)}/usage`);
      const data = await res.json();
      setUsageInfo(data.output || data.error || 'Không có dữ liệu');
    } catch {
      setUsageInfo('Không thể kiểm tra quota');
    }
  };

  const saveInlineConfig = async (nextCfg?: AppConfig) => {
    const target = nextCfg || config;
    if (!target) return;
    setSavingConfig(true);
    setConfigMsg('');
    try {
      const res = await apiFetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target)
      });
      setConfigMsg(res.ok ? 'Đã lưu cấu hình!' : 'Lỗi lưu cấu hình');
    } catch {
      setConfigMsg('Không thể kết nối server');
    } finally {
      setSavingConfig(false);
    }
  };

  const toggleTunnel = async () => {
    const isRunning = tunnelStatus.status === 'running' || tunnelStatus.status === 'starting';
    const endpoint = isRunning ? '/api/tunnel/stop' : '/api/tunnel/start';
    setTunnelStatus((prev) => ({ ...prev, status: isRunning ? 'stopped' : 'starting', error: '' }));
    try {
      const res = await apiFetch(endpoint, { method: 'POST' });
      const data = await res.json();
      setTunnelStatus(data);
    } catch {
      setTunnelStatus((prev) => ({ ...prev, status: 'error', error: 'Lỗi gọi Tunnel API' }));
    }
  };

  return (
    <div className="h-full flex flex-col bg-zinc-950 safe-top safe-bottom relative">
      {/* Floating Top Glass Pill Bar: [Chat] [Files] [Git] [Settings] */}
      {!zenMode ? (
        <div className="px-3 pt-2.5 pb-1.5 shrink-0 flex flex-col items-center gap-2 z-20">
          <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-900/90 backdrop-blur-md border border-zinc-800/90 shadow-xl">
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
                activeTab === 'chat'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              onClick={() => setActiveTab('files')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
                activeTab === 'files'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Files</span>
            </button>
            <button
              onClick={() => setActiveTab('git')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
                activeTab === 'git'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Git</span>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
                activeTab === 'settings'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>

          {/* Compact Multi-Anti Account Switcher Strip */}
          {activeTab === 'chat' && (
            <div className="w-full flex items-center justify-between gap-1.5 px-1">
              <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
                {orderedProfiles.map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => setActiveIdx(idx)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition flex items-center gap-1 ${
                      idx === activeIdx
                        ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    {mode === 'multi' && <span>{idx + 1}.</span>}
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
              {orderedProfiles.length > 1 && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                    disabled={activeIdx === 0}
                    className="p-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setActiveIdx((i) => Math.min(orderedProfiles.length - 1, i + 1))}
                    disabled={activeIdx === orderedProfiles.length - 1}
                    className="p-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 disabled:opacity-30"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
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

      {/* TAB 1: CHAT */}
      {activeTab === 'chat' && (
        engine === 'hub' ? (
          <div className="flex-1 relative bg-zinc-950 flex flex-col min-h-0">
            {hubStarting && (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-300">
                <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
                <p className="text-sm">Đang mở Antigravity Hub cho {activeProfile.name}...</p>
              </div>
            )}

            {hubError && !hubStarting && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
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
                    className="px-4 py-2 rounded-xl bg-sky-600 text-xs font-medium"
                  >
                    Chuyển sang Mobile Chat
                  </button>
                </div>
              </div>
            )}

            {hubReady && (
              <iframe
                key={`${activeProfile.id}-${iframeKey}`}
                src={apiUrl(`/hub/${encodeURIComponent(activeProfile.id)}/`, true)}
                title={`Antigravity Hub - ${activeProfile.name}`}
                className="flex-1 w-full border-0 bg-zinc-950"
                allow="clipboard-read; clipboard-write; microphone"
              />
            )}

            {!zenMode && (
              <div className="px-3 py-2 flex items-center justify-between bg-zinc-950/90 border-t border-zinc-900">
                <button
                  onClick={onExit}
                  className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300"
                  title="Quay lại"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEngine('stream')}
                    className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mobile Chat</span>
                  </button>
                  <a
                    href={apiUrl(`/hub/${encodeURIComponent(activeProfile.id)}/`, true)}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300"
                    title="Mở tab riêng"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => setZenMode(true)}
                    className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300"
                    title="100% Fullscreen"
                  >
                    <EyeOff className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-3">
              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <Sparkles className="w-7 h-7 text-sky-400/80 mb-2" />
                  <p className="text-sm font-medium text-zinc-200">
                    {mode === 'multi' && orderedProfiles.length > 1
                      ? `Multi-Anti (${orderedProfiles.length} tài khoản liên tiếp)`
                      : activeProfile.name}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 mb-4">
                    Chạy theo tài khoản Antigravity thật của bạn — chọn nhanh lệnh hoặc nhập bên dưới:
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {QUICK_COMMANDS.map((cmd) => (
                      <button
                        key={cmd}
                        onClick={() => runStream(cmd)}
                        className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 active:scale-95 transition"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => {
                const isCollapsed = collapsedTools[m.id] ?? false;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {m.profileName && (
                      <span className="text-[10px] text-zinc-500 mb-1 px-1">{m.profileName}</span>
                    )}

                    {m.role === 'assistant' && m.tools && m.tools.length > 0 && (
                      <div className="w-full mb-2 rounded-2xl bg-zinc-900/70 border border-zinc-800/80 p-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-zinc-400">Progress Updates</span>
                          <button
                            onClick={() =>
                              setCollapsedTools((prev) => ({ ...prev, [m.id]: !isCollapsed }))
                            }
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
                          >
                            <span>{isCollapsed ? 'Expand' : 'Collapse all'}</span>
                            {isCollapsed ? (
                              <ChevronDown className="w-3 h-3" />
                            ) : (
                              <ChevronUp className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        {!isCollapsed && (
                          <div className="space-y-1.5 mt-2">
                            {m.tools.map((tool, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs text-zinc-300">
                                <FileCode className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                <span className="truncate font-mono text-[11px]">{tool}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {(m.text || m.role === 'user') && (
                      <div
                        className={`max-w-[94%] rounded-2xl ${
                          m.role === 'user'
                            ? 'bg-sky-600 text-white px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words'
                            : m.isError
                            ? 'bg-red-500/15 border border-red-500/30 text-red-300 px-3 py-2 text-xs whitespace-pre-wrap'
                            : 'px-1 py-1 w-full'
                        }`}
                      >
                        {m.role === 'assistant' ? <MessageContent text={m.text} /> : m.text}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Bottom Floating Studio Composer */}
            <div className="px-3 pt-1 pb-2.5 bg-gradient-to-t from-zinc-950 via-zinc-950 to-transparent space-y-2 shrink-0">
              {streaming && (
                <div className="px-2 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Generating... {runningProfileName ? `(${runningProfileName})` : ''}</span>
                </div>
              )}

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="bg-zinc-900/90 border border-zinc-800 rounded-full px-3 py-1.5 text-xs text-zinc-200 max-w-[180px] focus:outline-none"
                >
                  {models.length === 0 && <option value="">Default Model</option>}
                  {models.map((m) => (
                    <option key={m.id} value={m.id} className="bg-zinc-900">
                      {m.label}
                    </option>
                  ))}
                </select>

                <select
                  value={agentMode}
                  onChange={(e) => setAgentMode(e.target.value as AgentMode)}
                  className="bg-zinc-900/90 border border-zinc-800 rounded-full px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="plan" className="bg-zinc-900">Planning</option>
                  <option value="auto" className="bg-zinc-900">Auto</option>
                  <option value="accept-edits" className="bg-zinc-900">Accept Edits</option>
                </select>

                {mode === 'multi' && orderedProfiles.length > 1 && (
                  <div className="flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-full px-2.5 py-1 text-xs text-zinc-200 shrink-0">
                    <Layers className="w-3 h-3 text-sky-400" />
                    <select
                      value={strategy}
                      onChange={(e) => setStrategy(e.target.value as SequenceStrategy)}
                      className="bg-transparent focus:outline-none text-xs"
                    >
                      <option value="failover" className="bg-zinc-900">Auto-Failover</option>
                      <option value="broadcast-sequential" className="bg-zinc-900">Lần lượt</option>
                      <option value="pipeline" className="bg-zinc-900">Pipeline (---)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-end gap-2">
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
                  placeholder="Send a message..."
                  className="flex-1 bg-zinc-900/90 border border-zinc-800 rounded-full px-4 py-2.5 text-sm text-zinc-100 resize-none max-h-28 focus:outline-none focus:border-sky-500"
                />
                {streaming ? (
                  <button
                    onClick={() => abortRef.current?.abort()}
                    className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 shadow-lg"
                    title="Dừng"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button
                    onClick={() => runStream()}
                    disabled={!promptInput.trim()}
                    className="w-10 h-10 rounded-full bg-sky-500 text-white flex items-center justify-center disabled:opacity-40 shrink-0 shadow-lg"
                    title="Gửi"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5 relative">
                <button
                  onClick={onExit}
                  className="w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                  title="Quay lại chọn tài khoản"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/90 border border-zinc-800">
                  <button
                    onClick={() => setEngine('hub')}
                    className="p-1 text-zinc-300 hover:text-sky-400 flex items-center gap-1 text-xs"
                    title="Mở 100% Antigravity Hub"
                  >
                    <MonitorSmartphone className="w-4 h-4" />
                    <span>Hub</span>
                  </button>
                  <span className="text-zinc-700">|</span>
                  <button
                    onClick={() => setQueueOpen(true)}
                    className="p-1 text-zinc-300 hover:text-sky-400 flex items-center gap-1 text-xs"
                    title="Hàng đợi Task Queue"
                  >
                    <ListTodo className="w-4 h-4" />
                    <span>Queue</span>
                  </button>
                  <span className="text-zinc-700">|</span>
                  <button
                    onClick={() => setMessages([])}
                    className="p-1 text-zinc-300 hover:text-white"
                    title="Cuộc trò chuyện mới"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => setQuickMenuOpen((v) => !v)}
                  className="w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                  title="Tùy chọn"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {quickMenuOpen && (
                  <div className="absolute right-0 bottom-12 w-48 rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl p-1.5 z-30 text-xs">
                    <button
                      onClick={checkUsage}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-800 flex items-center gap-2 text-zinc-200 text-left"
                    >
                      <Gauge className="w-3.5 h-3.5 text-sky-400" />
                      <span>Kiểm tra Quota</span>
                    </button>
                    <button
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setZenMode(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-800 flex items-center gap-2 text-zinc-200 text-left"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                      <span>100% Fullscreen</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 2: FILES */}
      {activeTab === 'files' && <FileBrowser />}

      {/* TAB 3: GIT */}
      {activeTab === 'git' && <GitView />}

      {/* TAB 4: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-3 text-sm">
            <h3 className="text-sm font-semibold text-zinc-100">Cài đặt Workspace &amp; Server</h3>

            {config ? (
              <>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Thư mục Workspace (Files, Git &amp; Agent)</label>
                  <div className="flex gap-2">
                    <input
                      value={config.defaultWorkspace}
                      onChange={(e) => setConfig({ ...config, defaultWorkspace: e.target.value })}
                      placeholder="VD: F:\my_project"
                      className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100"
                    />
                    <button
                      onClick={() => setDirPicker('workspace')}
                      className="px-3 rounded-xl bg-zinc-800 text-zinc-200 text-xs flex items-center gap-1 shrink-0"
                    >
                      <FolderSearch className="w-3.5 h-3.5" /> Chọn
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Thư mục Profiles Antigravity</label>
                  <div className="flex gap-2">
                    <input
                      value={config.profilesDir}
                      onChange={(e) => setConfig({ ...config, profilesDir: e.target.value })}
                      placeholder="VD: F:\Antigravity\Antigravity\Profiles"
                      className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100"
                    />
                    <button
                      onClick={() => setDirPicker('profiles')}
                      className="px-3 rounded-xl bg-zinc-800 text-zinc-200 text-xs flex items-center gap-1 shrink-0"
                    >
                      <FolderSearch className="w-3.5 h-3.5" /> Chọn
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Mã PIN bảo mật (6 số)</label>
                  <input
                    value={config.pin}
                    onChange={(e) => setConfig({ ...config, pin: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono"
                  />
                </div>

                {configMsg && <p className="text-xs text-emerald-400">{configMsg}</p>}

                <button
                  onClick={() => saveInlineConfig()}
                  disabled={savingConfig}
                  className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingConfig ? 'Đang lưu...' : 'Lưu cài đặt'}
                </button>
              </>
            ) : (
              <p className="text-xs text-zinc-500">Đang tải cấu hình...</p>
            )}
          </div>

          {/* Cloudflare Tunnel (HTTPS Remote without Tailscale) */}
          <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-semibold text-zinc-100">
                  Cloudflare Tunnel (HTTPS 4G/5G — Không cần Tailscale)
                </h3>
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full ${
                  tunnelStatus.status === 'running'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {tunnelStatus.status}
              </span>
            </div>

            {tunnelStatus.url && (
              <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2">
                <span className="text-xs font-mono text-sky-400 truncate">{tunnelStatus.url}</span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(tunnelStatus.url);
                    setCopiedTunnel(true);
                    setTimeout(() => setCopiedTunnel(false), 1500);
                  }}
                  className="ml-2 p-1 rounded bg-zinc-800 text-zinc-200 shrink-0"
                >
                  {copiedTunnel ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}

            {tunnelStatus.error && (
              <p className="text-[11px] text-amber-400">{tunnelStatus.error}</p>
            )}

            <button
              onClick={toggleTunnel}
              className={`w-full py-2 rounded-xl text-xs font-semibold ${
                tunnelStatus.status === 'running' || tunnelStatus.status === 'starting'
                  ? 'bg-red-600/20 border border-red-500/30 text-red-300'
                  : 'bg-zinc-800 text-zinc-200'
              }`}
            >
              {tunnelStatus.status === 'running' || tunnelStatus.status === 'starting'
                ? 'Tắt Cloudflare Tunnel'
                : 'Bật Cloudflare Tunnel'}
            </button>
          </div>

          <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-200">
              Thiết bị đang ghép nối ({devices.length})
            </h3>
            <div className="space-y-1.5">
              {devices.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-zinc-200 truncate">{d.ip}</p>
                    <p className="text-[10px] text-zinc-500 truncate">{d.userAgent}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/auth/devices/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
                      setDevices((prev) => prev.filter((x) => x.id !== d.id));
                    }}
                    className="px-2 py-1 rounded-lg bg-red-500/15 text-red-400 text-[11px] shrink-0"
                  >
                    Thu hồi
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={onExit}
              className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium"
            >
              Đổi tài khoản / Quay lại Launcher
            </button>
          </div>
        </div>
      )}

      {/* Task Queue Drawer */}
      <TaskQueueDrawer
        open={queueOpen}
        profiles={orderedProfiles}
        strategy={strategy}
        onChangeStrategy={setStrategy}
        onClose={() => setQueueOpen(false)}
        onRunQueue={(promptsList, chosenStrategy) =>
          executePromptStream(promptsList, chosenStrategy)
        }
      />

      {/* Directory Picker Modal */}
      <DirectoryPickerModal
        open={dirPicker !== null}
        title={dirPicker === 'workspace' ? 'Chọn thư mục Workspace' : 'Chọn thư mục Profiles'}
        initialPath={dirPicker === 'workspace' ? config?.defaultWorkspace : config?.profilesDir}
        onClose={() => setDirPicker(null)}
        onSelect={(selectedPath) => {
          if (!config) return;
          const updated =
            dirPicker === 'workspace'
              ? { ...config, defaultWorkspace: selectedPath }
              : { ...config, profilesDir: selectedPath };
          setConfig(updated);
          saveInlineConfig(updated);
        }}
      />

      {/* Quota quick-view modal */}
      {usageInfo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setUsageInfo('')}
        >
          <div
            className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold mb-2">Quota — {activeProfile.name}</h3>
            <pre className="text-xs text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-xl p-3 whitespace-pre-wrap max-h-64 overflow-y-auto font-mono">
              {usageInfo}
            </pre>
            <button
              onClick={() => setUsageInfo('')}
              className="mt-3 w-full py-2 rounded-xl bg-zinc-800 text-xs font-medium"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
