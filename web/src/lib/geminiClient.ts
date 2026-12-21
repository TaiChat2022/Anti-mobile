export interface GeminiKeyEntry {
  id: string;
  name: string;
  apiKey: string;
}

export interface StandaloneMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  keyName?: string;
  isError?: boolean;
}

const KEYS_STORAGE_KEY = 'anti_mobile_gemini_keys';
const CHATS_STORAGE_KEY = 'anti_mobile_standalone_chats';

export const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Nhanh)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Mạnh)' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' }
];

export function loadGeminiKeys(): GeminiKeyEntry[] {
  try {
    const raw = localStorage.getItem(KEYS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGeminiKeys(keys: GeminiKeyEntry[]): void {
  localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(keys));
}

export function loadStandaloneChats(): StandaloneMessage[] {
  try {
    const raw = localStorage.getItem(CHATS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStandaloneChats(messages: StandaloneMessage[]): void {
  try {
    localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
  } catch {
    // ignore quota errors
  }
}

async function streamWithSingleKey({
  apiKey,
  model,
  history,
  signal,
  onChunk
}: {
  apiKey: string;
  model: string;
  history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
  signal?: AbortSignal;
  onChunk: (text: string) => void;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ contents: history })
  });

  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errMsg = errJson?.error?.message || errMsg;
    } catch {}
    return { ok: false, status: res.status, error: errMsg };
  }

  if (!res.body) {
    return { ok: false, error: 'No response stream' };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') continue;
      try {
        const parsed = JSON.parse(raw);
        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (typeof part.text === 'string' && part.text) {
              onChunk(part.text);
            }
          }
        }
      } catch {
        // ignore partial JSON
      }
    }
  }

  return { ok: true };
}

export async function streamGeminiChat({
  keys,
  model,
  messages,
  signal,
  onKeyActive,
  onChunk,
  onKeyFailover
}: {
  keys: GeminiKeyEntry[];
  model: string;
  messages: StandaloneMessage[];
  signal?: AbortSignal;
  onKeyActive: (key: GeminiKeyEntry) => void;
  onChunk: (text: string) => void;
  onKeyFailover: (failedKey: GeminiKeyEntry, reason: string) => void;
}): Promise<{ ok: boolean; error?: string }> {
  const history = messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.text.trim())
    .map((m) => ({
      role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
      parts: [{ text: m.text }]
    }));

  for (let i = 0; i < keys.length; i += 1) {
    if (signal?.aborted) return { ok: false, error: 'Đã dừng' };
    const key = keys[i];
    onKeyActive(key);

    try {
      const result = await streamWithSingleKey({
        apiKey: key.apiKey,
        model,
        history,
        signal,
        onChunk
      });
      if (result.ok) {
        return { ok: true };
      }
      onKeyFailover(key, result.error || `HTTP ${result.status}`);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        return { ok: false, error: 'Đã dừng' };
      }
      onKeyFailover(key, (err as Error).message || 'Lỗi mạng');
    }
  }

  return {
    ok: false,
    error: 'Tất cả API Key đã hết quota hoặc gặp lỗi. Vui lòng thêm Key mới trong tab Keys.'
  };
}
