import { describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('axios', () => ({ default: { get, post: vi.fn() } }));

import { fetchAgentInbox } from '@/features/ops/api';

describe('fetchAgentInbox', () => {
  it('keeps the evidence a reviewer needs before deciding', async () => {
    get.mockResolvedValue({
      data: {
        data: {
          summary: { pendingApprovals: 1, activeActions: 1, approvedActions: 0, assignedActions: 0, executingActions: 0, overdueActions: 0 },
          approvals: [{
            approvalId: 42,
            status: 'pending',
            reason: null,
            requestedAtIso: '2026-12-30T06:58:00+00:00',
            action: {
              actionId: 7,
              type: 'create_capacity_huddle_item',
              status: 'pending_approval',
              ownerName: 'Capacity huddle',
              dueAtIso: '2026-12-30T08:00:00+00:00',
              expiresAtIso: null,
              recommendation: {
                title: '5 admitted ED patients awaiting bed assignment',
                riskLevel: 'critical',
                scopeType: 'facility',
                scopeKey: 'HOSP1',
                rationale: 'Boarding time is over target.',
                confidence: 0.82,
                expectedImpact: { boarders_cleared: 5 },
                source: 'capacity_commander',
              },
            },
          }],
          actions: [],
        },
      },
    });

    const inbox = await fetchAgentInbox();
    const approval = inbox.approvals[0];

    expect(approval.requestedAtIso).toBe('2026-12-30T06:58:00+00:00');
    expect(approval.action?.dueAtIso).toBe('2026-12-30T08:00:00+00:00');
    expect(approval.action?.recommendation).toMatchObject({
      rationale: 'Boarding time is over target.',
      scopeKey: 'HOSP1',
      confidence: 0.82,
      expectedImpact: { boarders_cleared: 5 },
      source: 'capacity_commander',
    });
  });

  it('accepts an empty expected effect, which PHP sends as a list', async () => {
    get.mockResolvedValue({
      data: {
        data: {
          summary: { pendingApprovals: 1, activeActions: 0, approvedActions: 0, assignedActions: 0, executingActions: 0, overdueActions: 0 },
          approvals: [{
            approvalId: 1, status: 'pending', reason: null,
            action: { actionId: 2, type: 'x', status: 'draft', ownerName: null, recommendation: { title: 't', riskLevel: null, expectedImpact: [] } },
          }],
          actions: [],
        },
      },
    });

    const inbox = await fetchAgentInbox();
    expect(inbox.approvals[0].action?.recommendation?.expectedImpact).toEqual({});
  });
});
