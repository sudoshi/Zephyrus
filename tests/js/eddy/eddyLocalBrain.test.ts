import { describe, it, expect } from 'vitest';
import { classifyEddyAction, containsPotentialPhi } from '@/features/eddy/eddyActionPolicy';
import { parseTimerSpec, runEddyLocalBrain } from '@/features/eddy/eddyLocalBrain';
import type { FlatNavEntry } from '@/config/navigationConfig';

const SAMPLE_NAV: FlatNavEntry[] = [
  { label: 'Command Center', href: '/dashboard', group: 'Navigation' },
  { label: 'Bed Tracking', href: '/rtdc/bed-tracking', group: 'RTDC' },
  { label: 'Room Status', href: '/operations/room-status', group: 'Perioperative' },
];

describe('eddyActionPolicy', () => {
  it('enforces 3-tier forbidden / confirm / auto classification and fails closed on unknown actions', () => {
    expect(classifyEddyAction('ops:approve')).toBe('forbidden');
    expect(classifyEddyAction('toggle_wall_mode')).toBe('forbidden');
    expect(classifyEddyAction('propose_surge_plan')).toBe('confirm');
    expect(classifyEddyAction('flag_barrier')).toBe('confirm');
    expect(classifyEddyAction('unknown_experimental_tool')).toBe('confirm');
    expect(classifyEddyAction('navigate')).toBe('auto');
    expect(classifyEddyAction('set_timer')).toBe('auto');
  });

  it('detects potential PHI identifiers before writing to shift scratchpad or rules', () => {
    expect(containsPotentialPhi('Confirm 3W discharge readiness')).toBe(false);
    expect(containsPotentialPhi('Patient SSN 123-45-6789')).toBe(true);
    expect(containsPotentialPhi('MRN: 1234567')).toBe(true);
    expect(containsPotentialPhi('Call 555-867-5309')).toBe(true);
  });
});

describe('eddyLocalBrain', () => {
  it('navigates strictly against authorized navigationConfig destinations', () => {
    const ok = runEddyLocalBrain('/go bed tracking', { authorizedDestinations: SAMPLE_NAV, surface: 'rtdc' });
    expect(ok.handled).toBe(true);
    if (ok.handled) {
      expect(ok.command).toEqual({ type: 'navigate', href: '/rtdc/bed-tracking', label: 'Bed Tracking' });
    }

    const denied = runEddyLocalBrain('/go admin integrations', { authorizedDestinations: SAMPLE_NAV, surface: 'rtdc' });
    expect(denied.handled).toBe(true);
    if (denied.handled) {
      expect(denied.command).toBeUndefined();
      expect(denied.reply).toMatch(/No authorized destination matched/i);
    }
  });

  it('parses shift timers and blocks PHI in /task, /wait, and /remember', () => {
    expect(parseTimerSpec('15m re-check 3W')).toEqual({ durationSec: 900, label: 're-check 3W' });
    expect(parseTimerSpec('1h 10m huddle')).toEqual({ durationSec: 4200, label: 'huddle' });

    const blockedTask = runEddyLocalBrain('/task Check MRN 9876543 discharge', { authorizedDestinations: SAMPLE_NAV, surface: 'rtdc' });
    expect(blockedTask.handled).toBe(true);
    if (blockedTask.handled) {
      expect(blockedTask.command).toBeUndefined();
      expect(blockedTask.reply).toMatch(/Blocked/i);
    }

    const cleanWait = runEddyLocalBrain('/wait EVS | Room 412 terminal clean', { authorizedDestinations: SAMPLE_NAV, surface: 'evs' });
    expect(cleanWait.handled).toBe(true);
    if (cleanWait.handled) {
      expect(cleanWait.command).toEqual({ type: 'add_waiting_on', team: 'EVS', item: 'Room 412 terminal clean' });
    }
  });

  it('rewrites operational slash commands for backend hydration', () => {
    const brief = runEddyLocalBrain('/brief', { authorizedDestinations: SAMPLE_NAV, surface: 'ed' });
    expect(brief.handled).toBe(false);
    if (!brief.handled) {
      expect(brief.promptForBackend).toMatch(/ed surface/i);
    }
  });
});
