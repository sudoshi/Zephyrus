/**
 * Confirmation-gated Hospital Operations Shift Playbooks (Glance Routine pattern).
 *
 * Playbooks NEVER execute automatically and NEVER mutate domain tables or approve
 * operational actions. Each step is a read-only briefing, copyable draft, or local
 * shift timer/scratchpad helper confirmed explicitly by the operator.
 */

export interface EddyPlaybookStep {
  readonly kind: 'huddle_dossier' | 'send_prompt' | 'start_timer' | 'add_task';
  readonly label: string;
  readonly value: string;
  readonly durationSec?: number;
}

export interface EddyPlaybook {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly steps: readonly EddyPlaybookStep[];
}

export const EDDY_SHIFT_PLAYBOOKS: readonly EddyPlaybook[] = [
  {
    id: 'morning_huddle',
    name: 'Morning Bed Huddle Prep',
    summary: 'Pull live Huddle Prep Dossier + set a 15m follow-up timer + track discharge check',
    steps: [
      { kind: 'huddle_dossier', label: 'Build 15-minute Huddle Prep Dossier', value: 'huddle' },
      { kind: 'start_timer', label: 'Start 15m post-huddle check timer', value: 'Post-huddle capacity check', durationSec: 900 },
      { kind: 'add_task', label: 'Add shift task: Confirm priority discharges', value: 'Confirm priority discharges from huddle' },
    ],
  },
  {
    id: 'red_stretch_sweep',
    name: 'Red-Stretch Readiness Sweep',
    summary: 'Audit live feed freshness, ED/RTDC pressure, and draft an escalation memo',
    steps: [
      {
        kind: 'send_prompt',
        label: 'Run freshness + ED/RTDC surge sweep & draft escalation memo',
        value: 'Audit feed freshness and ED/RTDC capacity pressure right now, list any stale or simulated sources, and include a copyable escalation_memo draft card.',
      },
      { kind: 'start_timer', label: 'Start 20m surge re-evaluation timer', value: 'Re-evaluate ED/RTDC surge pressure', durationSec: 1200 },
    ],
  },
  {
    id: 'shift_handoff_wrap',
    name: 'Shift-Change Handoff Wrap',
    summary: 'Compile live capacity, open barriers, and governance queue into an SBAR handoff draft',
    steps: [
      {
        kind: 'send_prompt',
        label: 'Draft structured shift handoff (SBAR)',
        value: 'Prepare a concise end-of-shift operational handoff summarizing capacity pressure, active barriers, pending approvals, and feed freshness, and include a copyable shift_handoff draft card.',
      },
    ],
  },
] as const;

export function matchShiftPlaybook(query: string): EddyPlaybook | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  return (
    EDDY_SHIFT_PLAYBOOKS.find((p) => p.id.toLowerCase() === q) ??
    EDDY_SHIFT_PLAYBOOKS.find((p) => p.name.toLowerCase().includes(q)) ??
    null
  );
}
