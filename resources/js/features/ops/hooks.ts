import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { decideApproval, fetchAgentDefinitions, fetchAgentInbox, fetchAgentRun, runAgent } from './api';

export function useAgentDefinitions() {
  return useQuery({ queryKey: ['ops', 'agent-definitions'], queryFn: fetchAgentDefinitions });
}

export function useAgentInbox(enabled = true) {
  return useQuery({ queryKey: ['ops', 'agent-inbox'], queryFn: fetchAgentInbox, enabled });
}

/** A finished run never changes, so it is read once and kept. */
export function useAgentRun(runId: number | null) {
  return useQuery({
    queryKey: ['ops', 'agent-run', runId],
    queryFn: () => fetchAgentRun(runId as number),
    enabled: runId !== null,
    staleTime: Infinity,
  });
}

export function useRunAgent() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (agentKey: string) => runAgent(agentKey),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ops'] }),
  });
}

/** P6 WS-5: approve/reject from the cockpit inbox modal (same FSM). */
export function useDecideApproval() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ approvalId, decision, reason }: { approvalId: number; decision: 'approved' | 'rejected'; reason?: string }) =>
      decideApproval(approvalId, decision, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ops'] }),
  });
}
