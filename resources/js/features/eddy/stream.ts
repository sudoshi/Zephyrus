import type { SendChatInput } from './api';
import {
  eddyDraftCardSchema,
  eddyProposedActionSchema,
  eddySourceBadgeSchema,
  type EddyDraftCard,
  type EddyProposedAction,
  type EddySourceBadge,
} from './schemas';
import { z } from 'zod';

export interface EddyStreamHandlers {
  onConversationId?: (id: string) => void;
  onToken?: (token: string) => void;
  onComplete?: (data: {
    cleanReply: string;
    proposedAction: EddyProposedAction | null;
    provider?: string | null;
    routeReason?: string | null;
    fallbackReason?: string | null;
    drafts?: EddyDraftCard[];
    followUps?: string[];
    sources?: EddySourceBadge[];
  }) => void;
  onError?: (message: string) => void;
}

// A silent stream must surface as an error, never as a permanently blank
// reply: if no bytes arrive for this long the request is aborted and the
// composer is released for a retry.
const STREAM_INACTIVITY_MS = 45_000;

function xsrfHeader(): Record<string, string> {
  const match = typeof document !== 'undefined' ? document.cookie.match(/XSRF-TOKEN=([^;]+)/) : null;
  return match ? { 'X-XSRF-TOKEN': decodeURIComponent(match[1]) } : {};
}

/**
 * Consume the Laravel SSE proxy of Eddy's token stream. Reads to stream-close
 * (never tripping on an intermediate `[DONE]`), then finalizes once: tokens arrive
 * live; `complete` carries the clean reply; the `persisted` frame carries the
 * SANITIZED proposed action (tier/risk/label) the dock renders the card from.
 *
 * Every exit path calls exactly one of onComplete/onError — callers rely on
 * that to re-enable the composer.
 */
export async function streamEddyChat(input: SendChatInput, handlers: EddyStreamHandlers, signal?: AbortSignal): Promise<void> {
  const controller = new AbortController();
  const onCallerAbort = () => controller.abort();
  signal?.addEventListener('abort', onCallerAbort);

  let inactivityTimer = setTimeout(() => controller.abort(), STREAM_INACTIVITY_MS);
  const touch = () => {
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(() => controller.abort(), STREAM_INACTIVITY_MS);
  };

  try {
    let response: Response;
    try {
      response = await fetch('/api/eddy/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...xsrfHeader() },
        credentials: 'same-origin',
        body: JSON.stringify(input),
        signal: controller.signal,
      });
    } catch {
      handlers.onError?.('Eddy is unavailable right now. Your message was not lost — try sending it again.');
      return;
    }

    if (!response.ok || !response.body) {
      handlers.onError?.('Eddy stream failed to start. Try again in a moment.');
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    let cleanReply = '';
    let proposedAction: EddyProposedAction | null = null;
    let provider: string | null = null;
    let routeReason: string | null = null;
    let fallbackReason: string | null = null;
    let drafts: EddyDraftCard[] = [];
    let followUps: string[] = [];
    let sources: EddySourceBadge[] = [];
    let errorMessage: string | null = null;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        touch();
        buffer += decoder.decode(value, { stream: true });

        let sep: number;
        while ((sep = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, sep).trim();
          buffer = buffer.slice(sep + 2);
          if (!frame.startsWith('data: ')) continue;
          const data = frame.slice(6);
          if (data === '[DONE]') continue;

          let obj: Record<string, unknown>;
          try {
            obj = JSON.parse(data) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (typeof obj.conversation_id === 'string') {
            handlers.onConversationId?.(obj.conversation_id);
          } else if (typeof obj.token === 'string') {
            handlers.onToken?.(obj.token);
          } else if (obj.complete === true) {
            cleanReply = typeof obj.clean_reply === 'string' ? obj.clean_reply : cleanReply;
            provider = typeof obj.provider === 'string' ? obj.provider : provider;
            routeReason = typeof obj.route_reason === 'string' ? obj.route_reason : routeReason;
            fallbackReason = typeof obj.fallback_reason === 'string' ? obj.fallback_reason : fallbackReason;
            const parsedDrafts = z.array(eddyDraftCardSchema).safeParse(obj.drafts);
            if (parsedDrafts.success) drafts = parsedDrafts.data;
            const parsedFollowUps = z.array(z.string()).safeParse(obj.follow_ups);
            if (parsedFollowUps.success) followUps = parsedFollowUps.data;
            const parsedSources = z.array(eddySourceBadgeSchema).safeParse(obj.sources);
            if (parsedSources.success) sources = parsedSources.data;
          } else if (obj.persisted === true) {
            const parsed = eddyProposedActionSchema.safeParse(obj.proposed_action);
            proposedAction = parsed.success ? parsed.data : null;
            const parsedDrafts = z.array(eddyDraftCardSchema).safeParse(obj.drafts);
            if (parsedDrafts.success && parsedDrafts.data.length > 0) drafts = parsedDrafts.data;
            const parsedFollowUps = z.array(z.string()).safeParse(obj.follow_ups);
            if (parsedFollowUps.success && parsedFollowUps.data.length > 0) followUps = parsedFollowUps.data;
            const parsedSources = z.array(eddySourceBadgeSchema).safeParse(obj.sources);
            if (parsedSources.success && parsedSources.data.length > 0) sources = parsedSources.data;
          } else if (typeof obj.error === 'string') {
            errorMessage = obj.error;
          }
        }
      }
    } catch {
      if (signal?.aborted) {
        handlers.onComplete?.({ cleanReply, proposedAction, provider, routeReason, fallbackReason, drafts, followUps, sources });
        return;
      }
      const timedOut = controller.signal.aborted && !(signal?.aborted ?? false);
      handlers.onError?.(
        timedOut
          ? 'Eddy stopped responding and the request timed out. Try again.'
          : 'The connection to Eddy was interrupted. Try again.',
      );
      return;
    }

    if (errorMessage !== null) {
      handlers.onError?.(errorMessage);
    } else {
      handlers.onComplete?.({ cleanReply, proposedAction, provider, routeReason, fallbackReason, drafts, followUps, sources });
    }
  } finally {
    clearTimeout(inactivityTimer);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}
