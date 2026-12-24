import { create } from 'zustand';
import type { EddyDraftCard, EddyProposedAction, EddySourceBadge } from '@/features/eddy/schemas';

export type EddyProposalState = 'pending' | 'approved' | 'denied';
export type EddyPanelTab = 'chat' | 'threads' | 'tools' | 'memory';
export type EddyModelMode = 'fast' | 'deep';

export interface EddyUndoEntry {
  id: string;
  summary: string;
  kind: 'remove_task' | 'remove_waiting_on' | 'remove_timer' | 'remove_rule' | 'restore_theme';
  refId?: string;
  previousDark?: boolean;
  undone?: boolean;
}

export interface EddyTimer {
  id: string;
  label: string;
  durationSec: number;
  endsAt: number;
  createdAt: number;
}

export interface EddyChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string | null;
  model?: string | null;
  routeReason?: string | null;
  fallbackReason?: string | null;
  status?: 'success' | 'error';
  proposedAction?: EddyProposedAction | null;
  proposalState?: EddyProposalState;
  proposalApprovalUuid?: string | null;
  proposalVersion?: number;
  drafts?: EddyDraftCard[];
  followUps?: string[];
  sources?: EddySourceBadge[];
  undoEntries?: EddyUndoEntry[];
}

export interface EddyShiftTask {
  id: string;
  title: string;
  unit?: string;
  priority: 'low' | 'normal' | 'high';
  done: boolean;
  createdAt: number;
}

export interface EddyWaitingOnItem {
  id: string;
  team: string;
  item: string;
  done: boolean;
  createdAt: number;
}

export interface EddyStandingRule {
  id: string;
  rule: string;
  createdAt: number;
}

const OPS_STORAGE_NAME = 'zephyrus.eddy.ops.v1';

interface PersistedOpsState {
  wide: boolean;
  modelMode: EddyModelMode;
  autoSpeak: boolean;
  voiceId: string;
  volume: number;
  shiftTasks: EddyShiftTask[];
  waitingOn: EddyWaitingOnItem[];
  standingRules: EddyStandingRule[];
}

function loadPersistedOps(): PersistedOpsState {
  const empty: PersistedOpsState = {
    wide: false,
    modelMode: 'fast',
    autoSpeak: false,
    voiceId: 'Charon',
    volume: 0.9,
    shiftTasks: [],
    waitingOn: [],
    standingRules: [],
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(OPS_STORAGE_NAME);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedOpsState>;
    return {
      wide: Boolean(parsed.wide),
      modelMode: parsed.modelMode === 'deep' ? 'deep' : 'fast',
      autoSpeak: Boolean(parsed.autoSpeak),
      voiceId: typeof parsed.voiceId === 'string' && parsed.voiceId ? parsed.voiceId : 'Charon',
      volume: typeof parsed.volume === 'number' && Number.isFinite(parsed.volume) ? Math.max(0, Math.min(1, parsed.volume)) : 0.9,
      shiftTasks: Array.isArray(parsed.shiftTasks) ? parsed.shiftTasks.slice(0, 40) : [],
      waitingOn: Array.isArray(parsed.waitingOn) ? parsed.waitingOn.slice(0, 40) : [],
      standingRules: Array.isArray(parsed.standingRules) ? parsed.standingRules.slice(0, 20) : [],
    };
  } catch {
    return empty;
  }
}

function savePersistedOps(state: PersistedOpsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPS_STORAGE_NAME, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

interface EddyState {
  isOpen: boolean;
  wide: boolean;
  modelMode: EddyModelMode;
  autoSpeak: boolean;
  voiceId: string;
  volume: number;
  activeTab: EddyPanelTab;
  conversationId: string | null;
  messages: EddyChatMessage[];
  isSending: boolean;
  /** P6: composer prefill consumed (and cleared) by EddySlideOver on open. */
  draft: string | null;
  /** P6: the cockpit alert that opened the dock — proposal provenance. */
  alertKey: string | null;
  shiftTasks: EddyShiftTask[];
  waitingOn: EddyWaitingOnItem[];
  standingRules: EddyStandingRule[];
  timers: EddyTimer[];

  open: () => void;
  close: () => void;
  toggle: () => void;
  toggleWide: () => void;
  setModelMode: (mode: EddyModelMode) => void;
  setAutoSpeak: (enabled: boolean) => void;
  setVoiceId: (voiceId: string) => void;
  setVolume: (volume: number) => void;
  setActiveTab: (tab: EddyPanelTab) => void;
  reset: () => void;
  startNewConversation: () => void;
  loadConversation: (conversationId: string, messages: EddyChatMessage[]) => void;
  /**
   * P6 WS-4 — the AlertTicker hand-off. Pre-seeds the composer with the
   * alert context and remembers the alert key so an approved proposal
   * carries its provenance. The human still reviews and sends — advice,
   * not autopilot.
   */
  openWithPrefill: (draft: string, alertKey?: string) => void;
  clearDraft: () => void;
  pushUser: (content: string) => void;
  pushAssistant: (message: EddyChatMessage) => void;
  setSending: (sending: boolean) => void;
  setConversationId: (id: string | null) => void;
  setProposalState: (messageId: string, state: EddyProposalState) => void;
  updateMessageProposal: (
    messageId: string,
    patch: {
      proposedAction?: EddyProposedAction;
      proposalApprovalUuid?: string | null;
      proposalVersion?: number;
      proposalState?: EddyProposalState;
    },
  ) => void;
  markUndoApplied: (messageId: string, undoId: string) => void;
  appendAssistant: (messageId: string, chunk: string) => void;
  finalizeAssistant: (
    messageId: string,
    data: {
      content?: string;
      provider?: string | null;
      routeReason?: string | null;
      fallbackReason?: string | null;
      proposedAction?: EddyProposedAction | null;
      drafts?: EddyDraftCard[];
      followUps?: string[];
      sources?: EddySourceBadge[];
      status?: 'success' | 'error';
    },
  ) => void;

  // Non-PHI shift tools, timers & standing operational rules
  addShiftTask: (title: string, priority?: 'low' | 'normal' | 'high', unit?: string) => string | null;
  toggleShiftTask: (id: string) => void;
  deleteShiftTask: (id: string) => void;
  addWaitingOn: (team: string, item: string) => string | null;
  toggleWaitingOn: (id: string) => void;
  deleteWaitingOn: (id: string) => void;
  addTimer: (label: string, durationSec: number) => string | null;
  cancelTimer: (id: string) => void;
  addStandingRule: (rule: string) => string | null;
  deleteStandingRule: (id: string) => void;
}

const initialOps = loadPersistedOps();

export const useEddyStore = create<EddyState>((set, get) => {
  const persistOps = () => {
    const s = get();
    savePersistedOps({
      wide: s.wide,
      modelMode: s.modelMode,
      autoSpeak: s.autoSpeak,
      voiceId: s.voiceId,
      volume: s.volume,
      shiftTasks: s.shiftTasks,
      waitingOn: s.waitingOn,
      standingRules: s.standingRules,
    });
  };

  return {
    isOpen: false,
    wide: initialOps.wide,
    modelMode: initialOps.modelMode,
    autoSpeak: initialOps.autoSpeak,
    voiceId: initialOps.voiceId,
    volume: initialOps.volume,
    activeTab: 'chat',
    conversationId: null,
    messages: [],
    isSending: false,
    draft: null,
    alertKey: null,
    shiftTasks: initialOps.shiftTasks,
    waitingOn: initialOps.waitingOn,
    standingRules: initialOps.standingRules,
    timers: [],

    open: () => set({ isOpen: true }),
    close: () => set({ isOpen: false, draft: null, alertKey: null }),
    toggle: () => set((state) => ({ isOpen: !state.isOpen })),
    toggleWide: () => {
      set((state) => ({ wide: !state.wide }));
      persistOps();
    },
    setModelMode: (modelMode) => {
      set({ modelMode });
      persistOps();
    },
    setAutoSpeak: (autoSpeak) => {
      set({ autoSpeak });
      persistOps();
    },
    setVoiceId: (voiceId) => {
      set({ voiceId });
      persistOps();
    },
    setVolume: (volume) => {
      set({ volume: Math.max(0, Math.min(1, volume)) });
      persistOps();
    },
    setActiveTab: (activeTab) => set({ activeTab }),
    reset: () => set({ conversationId: null, messages: [], isSending: false, draft: null, alertKey: null, activeTab: 'chat' }),
    startNewConversation: () => set({ conversationId: null, messages: [], isSending: false, draft: null, alertKey: null, activeTab: 'chat' }),
    loadConversation: (conversationId, messages) =>
      set({ conversationId, messages, isSending: false, activeTab: 'chat' }),
    openWithPrefill: (draft, alertKey) => set({ isOpen: true, activeTab: 'chat', draft, alertKey: alertKey ?? null }),
    clearDraft: () => set({ draft: null }),
    pushUser: (content) =>
      set((state) => ({
        messages: [...state.messages, { id: crypto.randomUUID(), role: 'user', content }],
      })),
    pushAssistant: (message) => set((state) => ({ messages: [...state.messages, message] })),
    setSending: (sending) => set({ isSending: sending }),
    setConversationId: (id) => set({ conversationId: id }),
    setProposalState: (messageId, proposalState) =>
      set((state) => ({
        messages: state.messages.map((m) => (m.id === messageId ? { ...m, proposalState } : m)),
      })),
    updateMessageProposal: (messageId, patch) =>
      set((state) => ({
        messages: state.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
      })),
    markUndoApplied: (messageId, undoId) =>
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                undoEntries: (m.undoEntries ?? []).map((u) => (u.id === undoId ? { ...u, undone: true } : u)),
              }
            : m,
        ),
      })),
    appendAssistant: (messageId, chunk) =>
      set((state) => ({
        messages: state.messages.map((m) => (m.id === messageId ? { ...m, content: m.content + chunk } : m)),
      })),
    finalizeAssistant: (messageId, data) =>
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                content: data.content !== undefined && data.content !== '' ? data.content : m.content,
                provider: data.provider ?? m.provider,
                routeReason: data.routeReason !== undefined ? data.routeReason : m.routeReason,
                fallbackReason: data.fallbackReason !== undefined ? data.fallbackReason : m.fallbackReason,
                status: data.status ?? m.status,
                proposedAction: data.proposedAction ?? null,
                proposalState: data.proposedAction ? 'pending' : m.proposalState,
                drafts: data.drafts ?? m.drafts,
                followUps: data.followUps ?? m.followUps,
                sources: data.sources ?? m.sources,
              }
            : m,
        ),
      })),

    addShiftTask: (title, priority = 'normal', unit) => {
      const clean = title.trim().slice(0, 140);
      if (!clean) return null;
      const id = crypto.randomUUID();
      set((s) => ({
        shiftTasks: [
          {
            id,
            title: clean,
            unit: unit?.trim().slice(0, 32) || undefined,
            priority,
            done: false,
            createdAt: Date.now(),
          },
          ...s.shiftTasks,
        ].slice(0, 40),
      }));
      persistOps();
      return id;
    },
    toggleShiftTask: (id) => {
      set((s) => ({
        shiftTasks: s.shiftTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      }));
      persistOps();
    },
    deleteShiftTask: (id) => {
      set((s) => ({ shiftTasks: s.shiftTasks.filter((t) => t.id !== id) }));
      persistOps();
    },
    addWaitingOn: (team, item) => {
      const cleanTeam = team.trim().slice(0, 48);
      const cleanItem = item.trim().slice(0, 140);
      if (!cleanTeam || !cleanItem) return null;
      const id = crypto.randomUUID();
      set((s) => ({
        waitingOn: [
          { id, team: cleanTeam, item: cleanItem, done: false, createdAt: Date.now() },
          ...s.waitingOn,
        ].slice(0, 40),
      }));
      persistOps();
      return id;
    },
    toggleWaitingOn: (id) => {
      set((s) => ({
        waitingOn: s.waitingOn.map((w) => (w.id === id ? { ...w, done: !w.done } : w)),
      }));
      persistOps();
    },
    deleteWaitingOn: (id) => {
      set((s) => ({ waitingOn: s.waitingOn.filter((w) => w.id !== id) }));
      persistOps();
    },
    addTimer: (label, durationSec) => {
      const clean = label.trim().slice(0, 80);
      if (!clean || durationSec < 5) return null;
      const id = crypto.randomUUID();
      const now = Date.now();
      set((s) => ({
        timers: [
          { id, label: clean, durationSec, endsAt: now + durationSec * 1000, createdAt: now },
          ...s.timers,
        ].slice(0, 10),
      }));
      return id;
    },
    cancelTimer: (id) => {
      set((s) => ({ timers: s.timers.filter((t) => t.id !== id) }));
    },
    addStandingRule: (rule) => {
      const clean = rule.trim().slice(0, 160);
      if (!clean) return null;
      const existing = get().standingRules.find((r) => r.rule.toLowerCase() === clean.toLowerCase());
      if (existing) return existing.id;
      const id = crypto.randomUUID();
      set((s) => ({
        standingRules: [{ id, rule: clean, createdAt: Date.now() }, ...s.standingRules].slice(0, 20),
      }));
      persistOps();
      return id;
    },
    deleteStandingRule: (id) => {
      set((s) => ({ standingRules: s.standingRules.filter((r) => r.id !== id) }));
      persistOps();
    },
  };
});
