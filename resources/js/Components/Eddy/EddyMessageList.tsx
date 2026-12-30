import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Volume2 } from 'lucide-react';
import type { EddyChatMessage } from '@/stores/eddyStore';
import type { EddySourceBadge } from '@/features/eddy/schemas';
import { EddyAvatar } from './EddyAvatar';
import { EddyApprovalCard } from './EddyApprovalCard';
import { EddyDraftCard } from './EddyDraftCard';
import { EddyMarkdown } from './EddyMarkdown';

interface EddyMessageListProps {
  messages: EddyChatMessage[];
  isSending: boolean;
  surface?: string;
  onSelectPrompt?: (prompt: string) => void;
  onUndoEntry?: (messageId: string, undoId: string) => void;
  onSpeakMessage?: (content: string) => void;
}

const PROVIDER_LABEL: Record<string, string> = {
  ollama: 'MedGemma · local',
  anthropic: 'Claude · frontier',
  gemini: 'Gemini · frontier',
  offline: 'Ops Core · deterministic',
};

const STARTER_PROMPTS_BY_SURFACE: Record<string, string[]> = {
  ed: [
    'Give me a live ED boarding and capacity brief',
    'What is our current feed freshness and source trust?',
    'Draft an escalation memo for current ED pressure',
  ],
  rtdc: [
    'Summarize net bed need, blocked beds, and top discharge barriers',
    'Draft a 15-minute bed huddle brief from current capacity',
    'Check feed freshness before bed placement decisions',
  ],
  periop: [
    'Summarize active perioperative throughput and house capacity impact',
    'Check which feeds are live vs simulated right now',
    'Draft a shift handoff summary for perioperative leadership',
  ],
  transport: [
    'Which transport bottlenecks are creating SLA risk right now?',
    'Give me a live shift brief with pending approvals',
    'Draft a huddle brief for transport and EVS coordination',
  ],
  command_center: [
    'Give me a house-wide shift operational brief',
    'Check integration feed freshness and stale or synthetic sources',
    'Draft an executive shift handoff (SBAR)',
  ],
};

const DEFAULT_STARTER_PROMPTS = [
  'Give me a live shift operational brief',
  'Check integration feed freshness and data trust',
  'Draft a shift handoff (SBAR) for this surface',
];

export function EddyMessageList({
  messages,
  isSending,
  surface,
  onSelectPrompt,
  onUndoEntry,
  onSpeakMessage,
}: EddyMessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  return (
    <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
      {messages.length === 0 && <EmptyState surface={surface} onSelectPrompt={onSelectPrompt} />}
      {messages.map((message) => (
        <div key={message.id}>
          <Bubble message={message} onSpeak={onSpeakMessage} />
          {message.role === 'assistant' && message.drafts && message.drafts.length > 0 && (
            <div className="pl-8">
              {message.drafts.map((draft, idx) => (
                <EddyDraftCard key={`${message.id}-draft-${idx}`} draft={draft} />
              ))}
            </div>
          )}
          {message.role === 'assistant' && message.proposedAction && (
            <div className="pl-8">
              <EddyApprovalCard message={message} surface={surface} />
            </div>
          )}
          {message.role === 'assistant' && message.undoEntries && message.undoEntries.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-8">
              {message.undoEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="inline-flex items-center gap-2 rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1 text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-secondary-dark"
                >
                  <span>{entry.undone ? `Undid: ${entry.summary}` : entry.summary}</span>
                  {!entry.undone && onUndoEntry && (
                    <button
                      type="button"
                      onClick={() => onUndoEntry(message.id, entry.id)}
                      className="font-medium text-healthcare-primary hover:underline dark:text-healthcare-primary-dark"
                    >
                      Undo
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {message.role === 'assistant' &&
            !isSending &&
            message.followUps &&
            message.followUps.length > 0 &&
            onSelectPrompt && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-8">
                {message.followUps.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSelectPrompt(prompt)}
                    className="rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-surface-hover-dark"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
        </div>
      ))}
      {isSending && <TypingIndicator />}
      <div ref={endRef} />
    </div>
  );
}

function EmptyState({
  surface,
  onSelectPrompt,
}: {
  surface?: string;
  onSelectPrompt?: (prompt: string) => void;
}) {
  const starters = (surface && STARTER_PROMPTS_BY_SURFACE[surface]) || DEFAULT_STARTER_PROMPTS;

  return (
    <div className="mt-4 flex flex-col items-center gap-3 px-4 text-center">
      <EddyAvatar size={64} />
      <p className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
        Ask Eddy about this screen or the operational picture.
      </p>
      <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        I advise — I never take an action without your approval.
      </p>
      {onSelectPrompt && (
        <div className="mt-2 flex w-full flex-col gap-1.5 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Quick operational prompts
          </p>
          {starters.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-left text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-surface-hover-dark"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Bubble({ message, onSpeak }: { message: EddyChatMessage; onSpeak?: (content: string) => void }) {
  const [copied, setCopied] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-lg bg-healthcare-primary px-3 py-2 text-sm text-healthcare-on-fill dark:text-healthcare-on-fill-dark dark:bg-healthcare-primary-dark">
          {message.content}
        </div>
      </div>
    );
  }

  const handleCopy = () => {
    void navigator.clipboard?.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="flex justify-start gap-2">
      <EddyAvatar size={26} className="mt-0.5 shrink-0" />
      <div className="max-w-[88%] rounded-lg border border-healthcare-border bg-healthcare-surface px-3 py-2 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        {message.sources && message.sources.length > 0 && (
          <div className="mb-1.5 flex flex-wrap items-center gap-1">
            {message.sources.map((src, idx) => (
              <SourcePill key={`${src.label}-${idx}`} source={src} />
            ))}
          </div>
        )}

        <EddyMarkdown content={message.content} />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-healthcare-border/60 pt-1.5 dark:border-healthcare-border-dark/60">
          <div className="flex flex-wrap items-center gap-1.5">
            {message.provider && PROVIDER_LABEL[message.provider] && (
              <span className="text-xs text-healthcare-text-secondary tabular-nums dark:text-healthcare-text-secondary-dark">
                {PROVIDER_LABEL[message.provider]}
              </span>
            )}
            {message.fallbackReason && <StatusChip tone="warning" label={`fell back · ${message.fallbackReason}`} />}
            {message.status === 'error' && <StatusChip tone="critical" label="degraded" />}
          </div>
          {message.content.trim().length > 0 && (
            <div className="flex items-center gap-2.5">
              {onSpeak && (
                <button
                  type="button"
                  onClick={() => onSpeak(message.content)}
                  aria-label="Read response aloud"
                  className="inline-flex items-center gap-1 text-xs text-healthcare-text-secondary hover:text-healthcare-text-primary dark:text-healthcare-text-secondary-dark dark:hover:text-healthcare-text-primary-dark"
                >
                  <Volume2 className="h-3 w-3" />
                  <span>Read</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy response"
                className="inline-flex items-center gap-1 text-xs text-healthcare-text-secondary hover:text-healthcare-text-primary dark:text-healthcare-text-secondary-dark dark:hover:text-healthcare-text-primary-dark"
              >
                {copied ? <Check className="h-3 w-3 text-healthcare-success dark:text-healthcare-success-dark" /> : <ClipboardCopy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SourcePill({ source }: { source: EddySourceBadge }) {
  const tone =
    source.status === 'live'
      ? 'border-healthcare-success/40 text-healthcare-success dark:text-healthcare-success-dark'
      : source.status === 'unavailable'
        ? 'border-healthcare-critical/40 text-healthcare-critical dark:text-healthcare-critical-dark'
        : 'border-healthcare-warning/40 text-healthcare-warning dark:text-healthcare-warning-dark';
  const glyph = source.status === 'live' ? '●' : source.status === 'unavailable' ? '■' : '▲';

  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs tabular-nums ${tone}`}>
      <span aria-hidden="true">{glyph}</span>
      <span>
        {source.label}
        {source.detail ? ` · ${source.detail}` : ` · ${source.status}`}
      </span>
    </span>
  );
}

function StatusChip({ tone, label }: { tone: 'warning' | 'critical'; label: string }) {
  const classes =
    tone === 'warning'
      ? 'border-healthcare-warning/40 text-healthcare-warning dark:text-healthcare-warning-dark'
      : 'border-healthcare-critical/40 text-healthcare-critical dark:text-healthcare-critical-dark';
  return (
    // Status paired with an icon + label, never colour alone (design canon).
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs ${classes}`}>
      <span aria-hidden="true">▲</span>
      {label}
    </span>
  );
}

function TypingIndicator() {
  // Smooth staggered fade (no bounce/elastic easing — design canon).
  return (
    <div className="flex items-center gap-1 px-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:0.15s]" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:0.3s]" />
    </div>
  );
}
