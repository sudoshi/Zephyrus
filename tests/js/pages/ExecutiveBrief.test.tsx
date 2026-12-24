import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const useRun = vi.hoisted(() => vi.fn());
const useSaved = vi.hoisted(() => vi.fn());
vi.mock('@/features/ops/hooks', () => ({ useRunAgent: useRun, useAgentRun: useSaved }));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

import ExecutiveBrief from '@/Pages/Ops/ExecutiveBrief';

const output = {
  status: 'warning',
  headline: 'Needs review: Staffing. No actions are pending approval.',
  situation: [],
  recommendedPlan: { pendingApprovals: 0, draftActions: 0, openRecommendations: 0, topRecommendations: [] },
  measuredImpact: {
    totalInterventions: 0, estimatedNetBedGain: 0, primaryOutcomesImproved: 0, primaryOutcomeCount: 0,
    confidenceLevel: 'insufficient', confidenceLanguage: 'No measured intervention outcomes are available yet.',
  },
};
const run = (over: Record<string, unknown> = {}) => ({
  agentKey: 'executive_briefing_agent',
  status: 'completed', output, completedAtIso: '2026-12-23T12:00:00Z', blockedReason: null, toolCalls: [], evaluations: [], ...over,
});
const mutation = (over: Record<string, unknown>) => ({ mutate: vi.fn(), isIdle: false, isPending: false, isError: false, error: null, data: undefined, ...over });

beforeEach(() => {
  useRun.mockReset();
  useSaved.mockReset().mockReturnValue(mutation({}));
  window.history.replaceState({}, '', '/ops/executive-brief');
});

describe('Executive brief', () => {
  it('opens the brief the cockpit linked to without composing another', () => {
    window.history.replaceState({}, '', '/ops/executive-brief?run=42');
    const compose = mutation({ isIdle: true });
    useRun.mockReturnValue(compose);
    useSaved.mockReturnValue(mutation({ data: run() }));
    render(<ExecutiveBrief />);
    expect(useSaved).toHaveBeenCalledWith(42);
    expect(screen.getByText(output.headline)).toBeVisible();
    expect(compose.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh brief' }));
    expect(compose.mutate).toHaveBeenCalledWith('executive_briefing_agent');
  });

  it('does not present another agent run as the brief', () => {
    window.history.replaceState({}, '', '/ops/executive-brief?run=42');
    useRun.mockReturnValue(mutation({ isIdle: true }));
    useSaved.mockReturnValue(mutation({ data: run({ agentKey: 'capacity_commander' }) }));
    render(<ExecutiveBrief />);
    expect(screen.getByRole('alert')).toHaveTextContent('This brief could not be opened');
    expect(screen.queryByText(output.headline)).toBeNull();
  });

  it('composes when the link carries no valid brief number', () => {
    window.history.replaceState({}, '', '/ops/executive-brief?run=../1');
    const compose = mutation({ isIdle: true });
    useRun.mockReturnValue(compose);
    render(<ExecutiveBrief />);
    expect(compose.mutate).toHaveBeenCalledTimes(1);
  });

  it('shows when the brief was composed', () => {
    useRun.mockReturnValue(mutation({ data: run() }));
    render(<ExecutiveBrief />);
    expect(screen.getByText(/^Composed /)).toHaveTextContent(new Date('2026-12-23T12:00:00Z').toLocaleString());
    expect(screen.getByText(output.headline)).toBeVisible();
  });

  it('shows a failed request as a failure that can be retried', () => {
    const failed = mutation({ isError: true, error: new Error('500') });
    useRun.mockReturnValue(failed);
    render(<ExecutiveBrief />);
    failed.mutate.mockClear();
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' }));
    expect(failed.mutate).toHaveBeenCalledWith('executive_briefing_agent');
    expect(screen.queryByText(/No brief/)).toBeNull();
  });

  it('treats a run that ended in failure as a failure', () => {
    useRun.mockReturnValue(mutation({ data: run({ status: 'failed', output: {} }) }));
    render(<ExecutiveBrief />);
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('separates an empty brief from a failure', () => {
    useRun.mockReturnValue(mutation({ data: run({ output: {} }) }));
    render(<ExecutiveBrief />);
    expect(screen.getByText(/The brief has no content/)).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('never colours an unknown status as healthy', () => {
    useRun.mockReturnValue(mutation({ data: run({ output: { ...output, status: undefined } }) }));
    render(<ExecutiveBrief />);
    expect(screen.getByText(output.headline).parentElement?.className).not.toMatch(/success/);
  });

  it('does not show unmeasured impact as zero', () => {
    useRun.mockReturnValue(mutation({ data: run() }));
    render(<ExecutiveBrief />);
    expect(screen.getByText(/No interventions have been measured/)).toBeVisible();
    expect(screen.queryByText('Estimated net bed gain')).toBeNull();
    expect(screen.queryByText('0/0')).toBeNull();
  });
});
