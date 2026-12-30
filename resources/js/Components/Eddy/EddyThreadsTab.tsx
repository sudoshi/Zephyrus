import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  archiveEddyConversation,
  fetchEddyConversation,
  fetchEddyConversations,
} from '@/features/eddy/api';
import type { EddyConversationSummary } from '@/features/eddy/schemas';
import { useEddyStore, type EddyChatMessage } from '@/stores/eddyStore';

export function EddyThreadsTab() {
  const activeId = useEddyStore((s) => s.conversationId);
  const startNewConversation = useEddyStore((s) => s.startNewConversation);
  const loadConversation = useEddyStore((s) => s.loadConversation);

  const [threads, setThreads] = useState<EddyConversationSummary[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchEddyConversations();
      setThreads(list);
    } catch {
      setError('Could not load saved threads right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleOpen = async (uuid: string) => {
    setBusyId(uuid);
    try {
      const detail = await fetchEddyConversation(uuid);
      const mapped: EddyChatMessage[] = detail.messages.map((m, idx) => ({
        id: m.id !== undefined ? String(m.id) : `${uuid}-${idx}`,
        role: m.role,
        content: m.content,
        provider: m.provider ?? null,
        model: m.model ?? null,
        routeReason: m.route_reason ?? null,
        fallbackReason: m.fallback_reason ?? null,
        proposedAction: m.proposed_action ?? null,
        proposalState: m.proposed_action ? 'pending' : undefined,
        drafts: m.drafts ?? [],
        followUps: m.follow_ups ?? [],
        sources: m.sources ?? [],
      }));
      loadConversation(detail.id, mapped);
    } catch {
      setError('Could not open that thread.');
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (uuid: string) => {
    setBusyId(uuid);
    try {
      await archiveEddyConversation(uuid);
      setThreads((prev) => prev.filter((t) => t.id !== uuid));
      if (activeId === uuid) startNewConversation();
    } catch {
      setError('Could not archive that thread.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = threads.filter((t) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (t.title ?? '').toLowerCase().includes(q) || t.surface.toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
      <div className="flex items-center gap-2">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter conversations…"
          aria-label="Filter conversations"
          className="flex-1 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs text-healthcare-text-primary placeholder:text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
        />
        <button
          type="button"
          onClick={startNewConversation}
          className="inline-flex items-center gap-1 rounded-md bg-healthcare-primary px-2.5 py-1.5 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover dark:bg-healthcare-primary-dark"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New</span>
        </button>
      </div>

      {error && (
        <p className="rounded border border-healthcare-warning/40 px-2.5 py-1.5 text-xs text-healthcare-warning dark:text-healthcare-warning-dark">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Loading conversation history…
        </p>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          No saved conversations yet.
        </p>
      ) : (
        <div className="space-y-1.5">
          {filtered.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-2 rounded-lg border bg-healthcare-surface px-3 py-2 dark:bg-healthcare-surface-dark ${
                t.id === activeId
                  ? 'border-healthcare-primary dark:border-healthcare-primary-dark'
                  : 'border-healthcare-border dark:border-healthcare-border-dark'
              }`}
            >
              <button
                type="button"
                disabled={busyId === t.id}
                onClick={() => void handleOpen(t.id)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {t.title || 'Untitled conversation'}
                </p>
                <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  {t.surface}
                  {t.updatedAt ? ` · ${new Date(t.updatedAt).toLocaleString()}` : ''}
                </p>
              </button>
              <button
                type="button"
                disabled={busyId === t.id}
                onClick={() => void handleArchive(t.id)}
                aria-label={`Archive ${t.title || 'conversation'}`}
                className="rounded p-1 text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark dark:hover:text-healthcare-critical-dark"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
