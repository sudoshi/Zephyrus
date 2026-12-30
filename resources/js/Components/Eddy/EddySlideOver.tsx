import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { router, usePage } from '@inertiajs/react';
import {
  Brain,
  Download,
  ListTodo,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { PageProps } from '@/types';
import { flattenNavigation, navigationAccess } from '@/config/navigationConfig';
import { useDarkMode } from '@/hooks/useDarkMode';
import { Surface } from '@/Components/ui/Surface';
import { useEddyStore, type EddyPanelTab, type EddyUndoEntry } from '@/stores/eddyStore';
import { useEddyContext } from '@/features/eddy/hooks';
import { fetchEddyHuddlePrep, fetchEddyStatus } from '@/features/eddy/api';
import type { EddyStatus } from '@/features/eddy/schemas';
import { streamEddyChat } from '@/features/eddy/stream';
import { EDDY_SLASH_COMMANDS, runEddyLocalBrain } from '@/features/eddy/eddyLocalBrain';
import type { EddyPlaybook } from '@/features/eddy/eddyPlaybooks';
import {
  createBrowserDictation,
  speakEddyText,
  stopEddySpeech,
  type SpeechRecognitionLike,
} from '@/features/eddy/eddyVoice';
import { EddyMessageList } from './EddyMessageList';
import { EddyAvatar } from './EddyAvatar';
import { EddyThreadsTab } from './EddyThreadsTab';
import { EddyOpsToolsTab } from './EddyOpsToolsTab';
import { EddyMemoryTab } from './EddyMemoryTab';
import { EddyLiveRail } from './EddyLiveRail';

const SURFACE_LABEL: Record<string, string> = {
  chat: 'General',
  rtdc: 'RTDC',
  ed: 'ED',
  periop: 'Perioperative',
  transport: 'Transport',
  evs: 'EVS',
  staffing: 'Staffing',
  improvement: 'Improvement',
  command_center: 'Command Center',
};

export function EddySlideOver() {
  const {
    close,
    wide,
    toggleWide,
    modelMode,
    setModelMode,
    autoSpeak,
    setAutoSpeak,
    voiceId,
    volume,
    activeTab,
    setActiveTab,
    messages,
    pushUser,
    pushAssistant,
    appendAssistant,
    finalizeAssistant,
    setSending,
    isSending,
    conversationId,
    setConversationId,
    startNewConversation,
    draft,
    clearDraft,
    shiftTasks,
    waitingOn,
    standingRules,
    timers,
    addShiftTask,
    deleteShiftTask,
    addWaitingOn,
    deleteWaitingOn,
    addTimer,
    cancelTimer,
    addStandingRule,
    deleteStandingRule,
    markUndoApplied,
  } = useEddyStore();

  const page = usePage<PageProps>();
  const authorizedDestinations = useMemo(
    () => flattenNavigation(navigationAccess(page.props)),
    [page.props],
  );
  const [isDarkMode, setIsDarkMode] = useDarkMode();
  const ctx = useEddyContext();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<EddyStatus | null>(null);
  const [listening, setListening] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const toggleDictation = useCallback(() => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setListening(false);
      return;
    }
    const rec = createBrowserDictation({
      onTranscript: (t) => setText(t),
      onEnd: () => {
        recognitionRef.current = null;
        setListening(false);
      },
    });
    if (!rec) return;
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [listening]);

  useEffect(() => {
    const onAltVoice = (event: KeyboardEvent) => {
      if (event.altKey && (event.key === 'e' || event.key === 'E')) {
        event.preventDefault();
        toggleDictation();
      }
    };
    window.addEventListener('keydown', onAltVoice);
    return () => {
      window.removeEventListener('keydown', onAltVoice);
      stopEddySpeech();
      recognitionRef.current?.stop();
    };
  }, [toggleDictation]);

  const slashMatches = useMemo(() => {
    if (!text.startsWith('/')) return [];
    const prefix = text.split(/\s+/)[0].toLowerCase();
    return EDDY_SLASH_COMMANDS.filter((c) => c.cmd.toLowerCase().startsWith(prefix)).slice(0, 6);
  }, [text]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  useEffect(() => {
    let active = true;
    void fetchEddyStatus(ctx.surface)
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        // non-blocking status probe
      });
    return () => {
      active = false;
    };
  }, [ctx.surface]);

  // P6: an AlertTicker hand-off pre-seeds the composer. The operator still
  // reviews and sends — the dock never auto-submits on their behalf.
  useEffect(() => {
    if (draft !== null) {
      setText(draft);
      setActiveTab('chat');
      clearDraft();
    }
  }, [draft, clearDraft, setActiveTab]);

  const exportMarkdown = useCallback(() => {
    if (messages.length === 0) return;
    const md = [
      `# Zephyrus Eddy Transcript — ${SURFACE_LABEL[ctx.surface] ?? 'General'}`,
      `Exported: ${new Date().toISOString()}`,
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'Operator' : 'Eddy'}\n${m.content}\n`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zephyrus-eddy-${ctx.surface}-${Date.now()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }, [messages, ctx.surface]);

  const handleUndoEntry = useCallback(
    (messageId: string, undoId: string) => {
      const msg = useEddyStore.getState().messages.find((m) => m.id === messageId);
      const entry = msg?.undoEntries?.find((u) => u.id === undoId);
      if (!entry || entry.undone) return;
      if (entry.kind === 'remove_task' && entry.refId) deleteShiftTask(entry.refId);
      else if (entry.kind === 'remove_waiting_on' && entry.refId) deleteWaitingOn(entry.refId);
      else if (entry.kind === 'remove_timer' && entry.refId) cancelTimer(entry.refId);
      else if (entry.kind === 'remove_rule' && entry.refId) deleteStandingRule(entry.refId);
      else if (entry.kind === 'restore_theme' && entry.previousDark !== undefined) setIsDarkMode(entry.previousDark);
      markUndoApplied(messageId, undoId);
    },
    [deleteShiftTask, deleteWaitingOn, cancelTimer, deleteStandingRule, setIsDarkMode, markUndoApplied],
  );

  const runHuddlePrep = useCallback(async () => {
    setActiveTab('chat');
    pushUser('/huddle');
    const assistantId = crypto.randomUUID();
    pushAssistant({ id: assistantId, role: 'assistant', content: 'Building 15-minute Huddle Prep Dossier…', provider: 'offline' });
    try {
      const dossier = await fetchEddyHuddlePrep(ctx.surface);
      finalizeAssistant(assistantId, {
        content: dossier.markdown,
        provider: 'offline',
        sources: dossier.sources,
        drafts: [dossier.draft],
        followUps: dossier.follow_ups,
      });
    } catch {
      finalizeAssistant(assistantId, {
        content: 'Could not load the Huddle Prep Dossier right now. Try `/brief` instead.',
        status: 'error',
      });
    }
  }, [ctx.surface, setActiveTab, pushUser, pushAssistant, finalizeAssistant]);

  const send = useCallback(
    async (overrideMessage?: string) => {
      const rawMessage = (overrideMessage ?? text).trim();
      if (!rawMessage || isSending) return;
      if (overrideMessage === undefined) setText('');
      setActiveTab('chat');

      // Phase 2: check instant client-side local ops brain before hitting the LLM.
      const local = runEddyLocalBrain(rawMessage, {
        authorizedDestinations,
        surface: ctx.surface,
      });

      if (local.handled) {
        if (local.command?.type === 'new_thread') {
          startNewConversation();
          return;
        }
        if (local.command?.type === 'export_thread') {
          exportMarkdown();
          return;
        }
        if (local.command?.type === 'huddle_dossier') {
          void runHuddlePrep();
          return;
        }

        pushUser(rawMessage);
        const undoEntries: EddyUndoEntry[] = [];
        if (local.command?.type === 'navigate') {
          router.visit(local.command.href);
        } else if (local.command?.type === 'set_theme') {
          const prev = isDarkMode;
          setIsDarkMode(local.command.dark);
          undoEntries.push({
            id: crypto.randomUUID(),
            summary: `Switched to ${local.command.dark ? 'dark' : 'light'} mode`,
            kind: 'restore_theme',
            previousDark: prev,
          });
        } else if (local.command?.type === 'add_task') {
          const id = addShiftTask(local.command.title);
          if (id) undoEntries.push({ id: crypto.randomUUID(), summary: `Added shift task`, kind: 'remove_task', refId: id });
        } else if (local.command?.type === 'add_waiting_on') {
          const id = addWaitingOn(local.command.team, local.command.item);
          if (id) undoEntries.push({ id: crypto.randomUUID(), summary: `Tracked Waiting-On (${local.command.team})`, kind: 'remove_waiting_on', refId: id });
        } else if (local.command?.type === 'add_timer') {
          const id = addTimer(local.command.label, local.command.durationSec);
          if (id) undoEntries.push({ id: crypto.randomUUID(), summary: `Started timer: ${local.command.label}`, kind: 'remove_timer', refId: id });
        } else if (local.command?.type === 'add_rule') {
          const id = addStandingRule(local.command.rule);
          if (id) undoEntries.push({ id: crypto.randomUUID(), summary: `Saved standing rule`, kind: 'remove_rule', refId: id });
        }

        pushAssistant({
          id: crypto.randomUUID(),
          role: 'assistant',
          content: local.reply,
          provider: 'offline',
          followUps: local.followUps,
          undoEntries: undoEntries.length > 0 ? undoEntries : undefined,
        });
        return;
      }

      const message = local.promptForBackend;
      pushUser(rawMessage);

      const assistantId = crypto.randomUUID();
      pushAssistant({ id: assistantId, role: 'assistant', content: '' });
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let failed = false;
      try {
        await streamEddyChat(
          {
            message,
            surface: ctx.surface,
            page_context: ctx.pageContext,
            page_component: ctx.pageContext,
            page_data: ctx.pageData,
            standing_rules: standingRules.slice(0, 8).map((r) => r.rule),
            mode: modelMode,
            conversation_id: conversationId,
          },
          {
            onConversationId: (id) => {
              if (useEddyStore.getState().messages.some((m) => m.id === assistantId)) setConversationId(id);
            },
            onToken: (token) => appendAssistant(assistantId, token),
            onComplete: ({ cleanReply, proposedAction, provider, routeReason, fallbackReason, drafts, followUps, sources }) => {
              finalizeAssistant(assistantId, {
                content: cleanReply,
                provider,
                routeReason,
                fallbackReason,
                proposedAction,
                drafts,
                followUps,
                sources,
              });
              if (autoSpeak && cleanReply) {
                void speakEddyText(cleanReply, { voice: voiceId, volume });
              }
            },
            onError: (msg) => {
              failed = true;
              finalizeAssistant(assistantId, { content: msg || 'Eddy is unavailable right now.', status: 'error' });
            },
          },
          controller.signal,
        );
      } catch {
        failed = true;
        finalizeAssistant(assistantId, { content: 'Eddy is unavailable right now.', status: 'error' });
      } finally {
        abortRef.current = null;
        setSending(false);
      }

      if (failed && overrideMessage === undefined) {
        setText((current) => (current.length > 0 ? current : rawMessage));
      }
    },
    [
      text,
      isSending,
      setActiveTab,
      authorizedDestinations,
      ctx.surface,
      ctx.pageContext,
      ctx.pageData,
      startNewConversation,
      exportMarkdown,
      runHuddlePrep,
      pushUser,
      isDarkMode,
      setIsDarkMode,
      addShiftTask,
      addWaitingOn,
      addTimer,
      addStandingRule,
      pushAssistant,
      setSending,
      standingRules,
      modelMode,
      autoSpeak,
      voiceId,
      volume,
      conversationId,
      setConversationId,
      appendAssistant,
      finalizeAssistant,
    ],
  );

  const runConfirmedPlaybook = useCallback(
    (playbook: EddyPlaybook) => {
      setActiveTab('chat');
      for (const step of playbook.steps) {
        if (step.kind === 'start_timer' && step.durationSec) {
          addTimer(step.value, step.durationSec);
        } else if (step.kind === 'add_task') {
          addShiftTask(step.value, 'high');
        } else if (step.kind === 'huddle_dossier') {
          void runHuddlePrep();
        } else if (step.kind === 'send_prompt') {
          void send(step.value);
        }
      }
    },
    [setActiveTab, addTimer, addShiftTask, runHuddlePrep, send],
  );

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void send();
  };

  const onComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  const openOpsCount =
    shiftTasks.filter((t) => !t.done).length +
    waitingOn.filter((w) => !w.done).length +
    timers.length;
  const tabs: Array<{ id: EddyPanelTab; label: string; icon?: React.ReactNode }> = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: 'threads', label: 'Threads' },
    { id: 'tools', label: openOpsCount > 0 ? `Ops (${openOpsCount})` : 'Ops', icon: <ListTodo className="h-3.5 w-3.5" /> },
    { id: 'memory', label: 'Memory', icon: <Brain className="h-3.5 w-3.5" /> },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end" role="dialog" aria-modal="true" aria-label="Eddy assistant">
      <div className="absolute inset-0 bg-black/30" onClick={close} aria-hidden="true" />
      <Surface
        className={`relative flex h-full w-full flex-col rounded-none border-l shadow-lg transition-[max-width] duration-150 ${
          wide ? 'max-w-4xl' : 'max-w-md'
        }`}
      >
        {/* Header */}
        <div className="border-b border-healthcare-border px-4 py-3 dark:border-healthcare-border-dark">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <EddyAvatar size={36} />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">Eddy</p>
                  {status && (
                    <span className="rounded border border-healthcare-border px-1.5 py-0.5 font-mono text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
                      {status.provider}
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  {SURFACE_LABEL[ctx.surface] ?? 'General'} · advice, not autopilot
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopEddySpeech();
                  setAutoSpeak(!autoSpeak);
                }}
                aria-label={autoSpeak ? 'Mute auto read-aloud' : 'Enable auto read-aloud'}
                title={autoSpeak ? 'Auto read-aloud ON' : 'Auto read-aloud OFF'}
                className={`rounded-md p-1.5 hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark ${
                  autoSpeak
                    ? 'text-healthcare-primary dark:text-healthcare-primary-dark'
                    : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                }`}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={startNewConversation}
                aria-label="New conversation"
                title="New conversation"
                className="rounded-md p-1.5 text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={exportMarkdown}
                disabled={messages.length === 0}
                aria-label="Export conversation as Markdown"
                title="Export transcript"
                className="rounded-md p-1.5 text-healthcare-text-secondary hover:bg-healthcare-surface-hover disabled:opacity-40 dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleWide}
                aria-label={wide ? 'Compact Eddy panel' : 'Expand Eddy panel'}
                title={wide ? 'Compact width' : 'Wide view'}
                className="rounded-md p-1.5 text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
              >
                {wide ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={close}
                aria-label="Close Eddy"
                className="rounded-md p-1.5 text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 4-tab switcher */}
          <div className="mt-2.5 flex items-center gap-1" role="tablist" aria-label="Eddy sections">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-healthcare-primary text-healthcare-on-fill dark:text-healthcare-on-fill-dark dark:bg-healthcare-primary-dark'
                    : 'text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* PHI / BAA transparency bar */}
        {status?.phi_mode === 'deidentified' && (
          <div className="border-b border-healthcare-warning/40 bg-healthcare-background px-4 py-1.5 text-xs text-healthcare-warning dark:bg-healthcare-background-dark dark:text-healthcare-warning-dark">
            ▲ Cloud AI without a signed BAA: aggregate operational metrics only. Do not enter patient identifiers.
          </div>
        )}

        {/* Main Body + Expanded Right Live Context Rail */}
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            {activeTab === 'chat' && (
              <>
                <EddyMessageList
                  messages={messages}
                  isSending={isSending}
                  surface={ctx.surface}
                  onSelectPrompt={(prompt) => void send(prompt)}
                  onUndoEntry={handleUndoEntry}
                  onSpeakMessage={(content) => void speakEddyText(content, { voice: voiceId, volume })}
                />

                {/* Composer */}
                <form onSubmit={onSubmit} className="border-t border-healthcare-border p-3 dark:border-healthcare-border-dark">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setModelMode(modelMode === 'fast' ? 'deep' : 'fast')}
                      title="Switch between Fast and Deep reasoning mode"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs ${
                        modelMode === 'deep'
                          ? 'border-healthcare-primary text-healthcare-primary dark:border-healthcare-primary-dark dark:text-healthcare-primary-dark'
                          : 'border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark'
                      }`}
                    >
                      {modelMode === 'deep' ? <Brain className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
                      <span>{modelMode === 'deep' ? 'Deep reasoning' : 'Fast'}</span>
                    </button>
                    <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      Alt+E voice · / commands
                    </span>
                  </div>
                  {slashMatches.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Slash commands"
                      className="mb-2 space-y-0.5 rounded-md border border-healthcare-border bg-healthcare-background p-1.5 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    >
                      {slashMatches.map((item) => (
                        <button
                          key={item.cmd}
                          type="button"
                          onClick={() => setText(item.cmd)}
                          className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark"
                        >
                          <span className="font-mono font-semibold text-healthcare-primary dark:text-healthcare-primary-dark">
                            {item.cmd}
                          </span>
                          <span className="truncate text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            {item.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      onClick={toggleDictation}
                      aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}
                      title={listening ? 'Stop voice dictation' : 'Dictate message (Alt+E)'}
                      className={`rounded-md border p-2 ${
                        listening
                          ? 'border-healthcare-critical text-healthcare-critical dark:border-healthcare-critical-dark dark:text-healthcare-critical-dark'
                          : 'border-healthcare-border text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark'
                      }`}
                    >
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                    <textarea
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      onKeyDown={onComposerKeyDown}
                      rows={1}
                      placeholder="Ask Eddy… (type / for commands)"
                      aria-label="Message Eddy"
                      className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary placeholder:text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                    />
                    {isSending ? (
                      <button
                        type="button"
                        onClick={() => abortRef.current?.abort()}
                        aria-label="Stop generating"
                        title="Stop generating"
                        className="inline-flex items-center gap-1 rounded-md border border-healthcare-critical/50 px-3 py-2 text-sm font-medium text-healthcare-critical hover:bg-healthcare-surface-hover dark:text-healthcare-critical-dark"
                      >
                        <Square className="h-3.5 w-3.5" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={text.trim().length === 0}
                        className="rounded-md bg-healthcare-primary px-3 py-2 text-sm font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark"
                      >
                        Send
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}

            {activeTab === 'threads' && <EddyThreadsTab />}
            {activeTab === 'tools' && <EddyOpsToolsTab onRunPlaybook={runConfirmedPlaybook} />}
            {activeTab === 'memory' && <EddyMemoryTab status={status} />}
          </div>

          {wide && (
            <EddyLiveRail
              surface={ctx.surface}
              onRunPrompt={(prompt) => void send(prompt)}
              onRunHuddlePrep={() => void runHuddlePrep()}
            />
          )}
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
