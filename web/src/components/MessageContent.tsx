import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface MessageContentProps {
  text: string;
}

interface Segment {
  type: 'text' | 'code';
  content: string;
  lang?: string;
}

function parseCodeBlocks(raw: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', content: raw.slice(lastIdx, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'code',
      content: match[2].replace(/\n$/, '')
    });
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < raw.length) {
    segments.push({ type: 'text', content: raw.slice(lastIdx) });
  }
  return segments;
}

function renderInlineFormatting(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const inlineRegex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = inlineRegex.exec(line)) !== null) {
    if (m.index > last) {
      parts.push(line.slice(last, m.index));
    }
    const token = m[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="px-1.5 py-0.5 rounded bg-zinc-800/90 text-sky-300 font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-zinc-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    last = inlineRegex.lastIndex;
  }
  if (last < line.length) {
    parts.push(line.slice(last));
  }
  return parts;
}

const CodeCard: React.FC<{ lang: string; content: string }> = ({ lang, content }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-2 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900/95">
      <div className="px-3 py-1.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
        <span className="text-[10px] font-mono uppercase text-zinc-400">{lang}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
        <code>{content}</code>
      </pre>
    </div>
  );
};

export const MessageContent: React.FC<MessageContentProps> = ({ text }) => {
  if (!text) return null;
  const segments = parseCodeBlocks(text);

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-zinc-200 break-words">
      {segments.map((seg, sIdx) => {
        if (seg.type === 'code') {
          return <CodeCard key={sIdx} lang={seg.lang || 'code'} content={seg.content} />;
        }

        const lines = seg.content.split('\n');
        return (
          <div key={sIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="text-sm font-semibold text-zinc-100 pt-1">
                    {renderInlineFormatting(trimmed.slice(4), `${sIdx}-${lIdx}`)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="text-base font-semibold text-zinc-100 pt-1">
                    {renderInlineFormatting(trimmed.slice(3), `${sIdx}-${lIdx}`)}
                  </h3>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-sky-400 mt-0.5">•</span>
                    <span className="flex-1">
                      {renderInlineFormatting(trimmed.slice(2), `${sIdx}-${lIdx}`)}
                    </span>
                  </div>
                );
              }
              return (
                <p key={lIdx}>{renderInlineFormatting(line, `${sIdx}-${lIdx}`)}</p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
