import type { FlatNavEntry } from '@/config/navigationConfig';
import { containsPotentialPhi } from './eddyActionPolicy';

export interface EddySlashCommand {
  readonly cmd: string;
  readonly desc: string;
  readonly local: boolean;
}

export const EDDY_SLASH_COMMANDS: readonly EddySlashCommand[] = [
  { cmd: '/brief', desc: 'Live shift operational brief for this surface', local: false },
  { cmd: '/huddle', desc: 'Bounded 15-minute Huddle Prep Dossier (instant live telemetry)', local: true },
  { cmd: '/barriers', desc: 'Summarize active throughput & discharge barriers', local: false },
  { cmd: '/approvals', desc: 'Review pending operational approvals & queue pressure', local: false },
  { cmd: '/freshness', desc: 'Audit feed freshness and live vs simulated sources', local: false },
  { cmd: '/draft ', desc: 'Draft shift handoff, huddle brief, escalation memo, or PDSA', local: false },
  { cmd: '/go ', desc: 'Navigate to an authorized Zephyrus screen (e.g. /go bed tracking)', local: true },
  { cmd: '/task ', desc: 'Add a non-PHI shift follow-up task', local: true },
  { cmd: '/wait ', desc: 'Track a team dependency (e.g. /wait EVS | Room 412 clean)', local: true },
  { cmd: '/timer ', desc: 'Start a shift countdown (e.g. /timer 15m re-check 3W)', local: true },
  { cmd: '/remember ', desc: 'Save a non-PHI standing operational rule', local: true },
  { cmd: '/dark', desc: 'Switch interface to dark mode', local: true },
  { cmd: '/light', desc: 'Switch interface to light mode', local: true },
  { cmd: '/new', desc: 'Start a fresh conversation thread', local: true },
  { cmd: '/export', desc: 'Export current conversation as Markdown', local: true },
  { cmd: '/help', desc: 'List Eddy slash commands and operational helpers', local: true },
] as const;

export interface ParsedTimerSpec {
  readonly durationSec: number;
  readonly label: string;
}

/**
 * Parse natural short timer durations ("15m re-check 3W", "1h 10m huddle", "45s", "at 14:30 huddle").
 */
export function parseTimerSpec(raw: string, nowMs = Date.now()): ParsedTimerSpec | null {
  const text = raw.trim();
  if (!text) return null;

  const clockMatch = /^at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+(.*))?$/i.exec(text);
  if (clockMatch?.[1]) {
    let h = Number(clockMatch[1]);
    const m = Number(clockMatch[2] ?? 0);
    const ap = (clockMatch[3] ?? '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h >= 0 && h < 24 && m >= 0 && m < 60) {
      const target = new Date(nowMs);
      target.setHours(h, m, 0, 0);
      if (target.getTime() <= nowMs) target.setDate(target.getDate() + 1);
      const diffSec = Math.round((target.getTime() - nowMs) / 1000);
      if (diffSec >= 5 && diffSec <= 86_400) {
        return { durationSec: diffSec, label: (clockMatch[4] ?? '').trim().slice(0, 80) || 'Shift check-in' };
      }
    }
  }

  let totalSec = 0;
  let remaining = text;
  const units: ReadonlyArray<[RegExp, number]> = [
    [/\b(\d{1,2})\s*(?:hours?|hrs?|h)\b/gi, 3600],
    [/\b(\d{1,3})\s*(?:minutes?|mins?|m)\b/gi, 60],
    [/\b(\d{1,4})\s*(?:seconds?|secs?|s)\b/gi, 1],
  ];
  for (const [re, mult] of units) {
    remaining = remaining.replace(re, (_m, num: string) => {
      totalSec += Number(num) * mult;
      return '';
    });
  }
  if (totalSec <= 0) {
    const bareMin = /^(\d{1,3})(?:\s+(.*))?$/.exec(text);
    if (bareMin?.[1]) {
      totalSec = Number(bareMin[1]) * 60;
      remaining = bareMin[2] ?? '';
    }
  }
  if (totalSec < 5 || totalSec > 86_400) return null;
  const label = remaining.replace(/^[-:,\s]+|[-:,\s]+$/g, '').trim() || 'Shift timer';
  return { durationSec: totalSec, label: label.slice(0, 80) };
}

/**
 * Resolve a destination query strictly against the operator's server-authorized
 * navigationConfig.ts entries. Never invents or exposes unauthorized URLs.
 */
export function matchAuthorizedDestination(
  query: string,
  entries: readonly FlatNavEntry[],
): FlatNavEntry | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  return (
    entries.find((e) => e.label.toLowerCase() === q) ??
    entries.find((e) => e.href.toLowerCase() === q) ??
    entries.find((e) => e.label.toLowerCase().includes(q)) ??
    entries.find((e) => e.group.toLowerCase().includes(q) || e.href.toLowerCase().includes(q)) ??
    null
  );
}

export type LocalBrainCommand =
  | { readonly type: 'navigate'; readonly href: string; readonly label: string }
  | { readonly type: 'set_theme'; readonly dark: boolean }
  | { readonly type: 'add_task'; readonly title: string }
  | { readonly type: 'add_waiting_on'; readonly team: string; readonly item: string }
  | { readonly type: 'add_timer'; readonly label: string; readonly durationSec: number }
  | { readonly type: 'add_rule'; readonly rule: string }
  | { readonly type: 'huddle_dossier' }
  | { readonly type: 'new_thread' }
  | { readonly type: 'export_thread' };

export type LocalBrainOutcome =
  | {
      readonly handled: true;
      readonly reply: string;
      readonly command?: LocalBrainCommand;
      readonly followUps?: string[];
    }
  | {
      readonly handled: false;
      readonly promptForBackend: string;
    };

export function runEddyLocalBrain(
  rawInput: string,
  ctx: {
    readonly authorizedDestinations: readonly FlatNavEntry[];
    readonly surface: string;
    readonly nowMs?: number;
  },
): LocalBrainOutcome {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/')) {
    return { handled: false, promptForBackend: trimmed };
  }

  const spaceIdx = trimmed.indexOf(' ');
  const cmd = (spaceIdx >= 0 ? trimmed.slice(0, spaceIdx) : trimmed).toLowerCase();
  const arg = spaceIdx >= 0 ? trimmed.slice(spaceIdx + 1).trim() : '';

  if (cmd === '/help') {
    const rows = EDDY_SLASH_COMMANDS.map((c) => `| \`${c.cmd.trim()}\` | ${c.desc} |`).join('\n');
    return {
      handled: true,
      reply: `### Eddy Operational Commands\n\n| Command | Action |\n| --- | --- |\n${rows}`,
      followUps: ['/brief', '/freshness', '/huddle'],
    };
  }

  if (cmd === '/new') {
    return { handled: true, reply: 'Started a fresh conversation thread.', command: { type: 'new_thread' } };
  }

  if (cmd === '/export') {
    return { handled: true, reply: 'Exported current transcript as Markdown.', command: { type: 'export_thread' } };
  }

  if (cmd === '/dark') {
    return {
      handled: true,
      reply: 'Switched Zephyrus to **Dark** mode.',
      command: { type: 'set_theme', dark: true },
    };
  }

  if (cmd === '/light') {
    return {
      handled: true,
      reply: 'Switched Zephyrus to **Light** mode.',
      command: { type: 'set_theme', dark: false },
    };
  }

  if (cmd === '/go') {
    if (!arg) {
      const sample = ctx.authorizedDestinations
        .slice(0, 6)
        .map((d) => `- **${d.label}** (\`${d.href}\`)`)
        .join('\n');
      return {
        handled: true,
        reply: `Specify a destination after \`/go\`. Examples you can access:\n${sample || '- Command Center (`/dashboard`)'}`,
      };
    }
    const match = matchAuthorizedDestination(arg, ctx.authorizedDestinations);
    if (!match) {
      return {
        handled: true,
        reply: `No authorized destination matched **"${arg}"**. Only screens granted to your current role and enabled features are reachable.`,
      };
    }
    return {
      handled: true,
      reply: `Navigating to **${match.label}** (\`${match.href}\`).`,
      command: { type: 'navigate', href: match.href, label: match.label },
    };
  }

  if (cmd === '/task') {
    if (!arg) {
      return { handled: true, reply: 'Usage: `/task Confirm 3W discharge readiness` (unit/team scope only, no PHI).' };
    }
    if (containsPotentialPhi(arg)) {
      return {
        handled: true,
        reply: 'Blocked: that task appears to contain a patient identifier (SSN, MRN, DOB, phone, email, or encounter ID). Keep shift tasks at unit/team scope only.',
      };
    }
    return {
      handled: true,
      reply: `Added shift follow-up task: **${arg}**.`,
      command: { type: 'add_task', title: arg },
    };
  }

  if (cmd === '/wait') {
    const [team, ...rest] = arg.split('|').map((s) => s.trim());
    const item = rest.join(' | ').trim();
    if (!team || !item) {
      return { handled: true, reply: 'Usage: `/wait EVS | Room 412 terminal clean` (team | dependency, no PHI).' };
    }
    if (containsPotentialPhi(`${team} ${item}`)) {
      return {
        handled: true,
        reply: 'Blocked: Waiting-On dependencies must stay PHI-free (use unit/room/team labels only).',
      };
    }
    return {
      handled: true,
      reply: `Tracking dependency — **${team}:** ${item}.`,
      command: { type: 'add_waiting_on', team, item },
    };
  }

  if (cmd === '/timer') {
    const parsed = parseTimerSpec(arg, ctx.nowMs);
    if (!parsed) {
      return {
        handled: true,
        reply: 'Usage: `/timer 15m re-check 3W discharges` or `/timer at 14:30 bed huddle`.',
      };
    }
    if (containsPotentialPhi(parsed.label)) {
      return {
        handled: true,
        reply: 'Blocked: timer labels must stay PHI-free (unit/team labels only).',
      };
    }
    const mins = Math.round(parsed.durationSec / 60);
    const durLabel = mins >= 1 ? `${mins}m` : `${parsed.durationSec}s`;
    return {
      handled: true,
      reply: `Started **${durLabel}** shift timer: **${parsed.label}**.`,
      command: { type: 'add_timer', label: parsed.label, durationSec: parsed.durationSec },
    };
  }

  if (cmd === '/remember') {
    if (!arg) {
      return { handled: true, reply: 'Usage: `/remember Always highlight EVS turnaround before bed moves` (non-PHI standing rule).' };
    }
    if (containsPotentialPhi(arg)) {
      return {
        handled: true,
        reply: 'Blocked: standing operational rules cannot contain patient identifiers or PHI.',
      };
    }
    return {
      handled: true,
      reply: `Saved non-PHI standing rule: **"${arg}"**.`,
      command: { type: 'add_rule', rule: arg },
    };
  }

  // Operational shortcuts forwarded to the live backend / offline ops core
  if (cmd === '/brief') {
    return {
      handled: false,
      promptForBackend: `Give me a concise live operational shift brief for the ${ctx.surface} surface with capacity, key risks, and feed freshness.`,
    };
  }
  if (cmd === '/huddle') {
    return {
      handled: true,
      reply: 'Building bounded 15-minute Huddle Prep Dossier…',
      command: { type: 'huddle_dossier' },
    };
  }
  if (cmd === '/barriers') {
    return {
      handled: false,
      promptForBackend: `Summarize active throughput and discharge barriers affecting ${ctx.surface} right now.`,
    };
  }
  if (cmd === '/approvals') {
    return {
      handled: false,
      promptForBackend: 'Summarize pending operational approvals, open recommendations, and draft actions in the governance queue.',
    };
  }
  if (cmd === '/freshness') {
    return {
      handled: false,
      promptForBackend: 'Audit current census lag and integration feed freshness, highlighting any stale, degraded, or simulated sources.',
    };
  }
  if (cmd === '/draft') {
    return {
      handled: false,
      promptForBackend: arg ? `/draft ${arg}` : '/draft shift_handoff',
    };
  }

  return { handled: false, promptForBackend: trimmed };
}
