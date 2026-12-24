/**
 * 3-tier security policy for Eddy actions (adapted from DayFlow Glance policy.ts).
 *
 * - `forbidden`: Permanently blocked from model invocation.
 * - `confirm`: Domain-affecting operational proposals or durable playbooks; must render
 *   an explicit human confirmation / governance approval card.
 * - `auto`: Safe, reversible client UI helpers (navigation validated against
 *   navigationConfig.ts, theme toggle, shift scratchpad timers/tasks with 1-click Undo).
 */

export type EddyActionPolicyTier = 'forbidden' | 'confirm' | 'auto';

export const FORBIDDEN_EDDY_ACTIONS = new Set<string>([
  'ops:approve',
  'approve_action',
  'toggle_wall_mode',
  'bypass_phi_gate',
  'modify_provider_policy',
  'switch_user_role',
]);

export const CONFIRM_EDDY_ACTIONS = new Set<string>([
  'flag_barrier',
  'propose_huddle_action',
  'propose_transport_dispatch',
  'propose_bed_placement',
  'propose_surge_plan',
  'flag_pathway_deviation',
  'propose_pdsa_cycle',
  'propose_pathway_correction',
  'propose_escalation_response',
  'propose_hah_enrollment',
  'propose_stepdown_cohort',
  'propose_visit_reschedule',
  'flag_rpm_gap',
  'propose_home_discharge',
  'flag_transition_barrier',
  'run_playbook',
  'forget_standing_rule',
]);

export const AUTO_EDDY_ACTIONS = new Set<string>([
  'navigate',
  'set_theme',
  'add_shift_task',
  'add_waiting_on',
  'set_timer',
  'add_standing_rule',
]);

export function classifyEddyAction(actionType: string): EddyActionPolicyTier {
  const normalized = actionType.trim().toLowerCase();
  if (FORBIDDEN_EDDY_ACTIONS.has(normalized)) return 'forbidden';
  if (CONFIRM_EDDY_ACTIONS.has(normalized)) return 'confirm';
  if (AUTO_EDDY_ACTIONS.has(normalized)) return 'auto';
  // Fail-closed: unknown actions require confirmation rather than auto-executing.
  return 'confirm';
}

const PHI_PATTERNS: ReadonlyArray<RegExp> = [
  /\b\d{3}-\d{2}-\d{4}\b/, // SSN
  /\b(?:mrn|medical\s+record(?:\s+number)?)\s*[:#]?\s*\d{5,12}\b/i, // MRN
  /\b(?:dob|date\s+of\s+birth)\s*[:#]?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/i, // DOB
  /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/, // Phone
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, // Email
  /\b(?:encounter|enc|csn|fin)\s*[:#]?\s*[A-Z0-9]{6,}\b/i, // Encounter ref
];

/** Client-side defense-in-depth PHI guard for non-PHI shift scratchpad & standing rules. */
export function containsPotentialPhi(text: string): boolean {
  if (!text) return false;
  return PHI_PATTERNS.some((re) => re.test(text));
}
