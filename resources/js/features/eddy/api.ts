import axios from 'axios';
import {
  eddyChatResponseSchema,
  eddyConversationDetailSchema,
  eddyConversationSummarySchema,
  eddyHuddlePrepSchema,
  eddyLearningSummarySchema,
  eddyProposeResultSchema,
  eddyRailSchema,
  eddyStatusSchema,
  type EddyChatResponse,
  type EddyConversationDetail,
  type EddyConversationSummary,
  type EddyHuddlePrep,
  type EddyLearningSummary,
  type EddyProposeResult,
  type EddyRailSnapshot,
  type EddyStatus,
} from './schemas';
import { z } from 'zod';

export interface SendChatInput {
  message: string;
  surface: string;
  page_context?: string | null;
  page_component?: string | null;
  page_data?: Record<string, unknown>;
  standing_rules?: string[];
  mode?: 'fast' | 'deep';
  conversation_id?: string | null;
}

// Controller wraps every payload in { data: ... } (the house envelope).
const envelope = <T extends z.ZodTypeAny>(schema: T) => z.object({ data: schema });

export async function sendEddyChat(input: SendChatInput): Promise<EddyChatResponse> {
  const { data } = await axios.post('/api/eddy/chat', input);
  return envelope(eddyChatResponseSchema).parse(data).data;
}

export async function fetchEddyConversations(): Promise<EddyConversationSummary[]> {
  const { data } = await axios.get('/api/eddy/conversations');
  return envelope(z.array(eddyConversationSummarySchema)).parse(data).data;
}

export async function fetchEddyConversation(uuid: string): Promise<EddyConversationDetail> {
  const { data } = await axios.get(`/api/eddy/conversations/${encodeURIComponent(uuid)}`);
  return envelope(eddyConversationDetailSchema).parse(data).data;
}

export async function archiveEddyConversation(uuid: string): Promise<void> {
  await axios.delete(`/api/eddy/conversations/${encodeURIComponent(uuid)}`);
}

export interface ProposeActionInput {
  action_type: string;
  title?: string;
  surface?: string;
  params?: Record<string, unknown>;
  rationale?: string | null;
  runner_up?: string | null;
  /** P6: provenance — the cockpit alert key that spawned this proposal. */
  alert_key?: string;
  approve?: boolean;
}

/** Create (and, for a human, approve) a governance action proposed by Eddy. */
export async function proposeEddyAction(input: ProposeActionInput): Promise<EddyProposeResult> {
  const { data } = await axios.post('/api/eddy/actions/propose', input);
  return envelope(eddyProposeResultSchema).parse(data).data;
}

export interface EditDraftInput {
  version: number;
  title?: string;
  scope_key?: string;
  rationale?: string | null;
  runner_up?: string | null;
  params?: Record<string, unknown>;
}

/** Edit a pending Eddy draft proposal with optimistic version checking (bumps version). */
export async function editEddyDraft(approvalUuid: string, input: EditDraftInput): Promise<EddyProposeResult> {
  const { data } = await axios.patch(`/api/eddy/actions/${encodeURIComponent(approvalUuid)}`, input);
  return envelope(eddyProposeResultSchema).parse(data).data;
}

/** Atomically approve a pending Eddy draft proposal at its exact expected version. */
export async function approveEddyDraft(approvalUuid: string, version: number): Promise<EddyProposeResult> {
  const { data } = await axios.post(`/api/eddy/actions/${encodeURIComponent(approvalUuid)}/approve`, { version });
  return envelope(eddyProposeResultSchema).parse(data).data;
}

/** Invoke a read-only operational tool through AgentToolRegistry (PHI-redacted). */
export async function queryEddyTool(
  tool: 'query_capacity_snapshot' | 'query_data_quality' | 'query_executive_brief',
  params?: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data } = await axios.post('/api/eddy/tools/query', { tool, params });
  return data.data.result as Record<string, unknown>;
}

/** Record a dismissed Eddy proposal for operator preference learning (never mutates domain state). */
export async function dismissEddyAction(actionType: string): Promise<void> {
  await axios.post('/api/eddy/actions/dismiss', { action_type: actionType });
}

/** Fetch Eddy's active provider, PHI/BAA mode, and capabilities for the current surface. */
export async function fetchEddyStatus(surface: string): Promise<EddyStatus> {
  const { data } = await axios.get('/api/eddy/status', { params: { surface } });
  return envelope(eddyStatusSchema).parse(data).data;
}

/** Fetch live operational rail telemetry + pending Eddy approvals. */
export async function fetchEddyRail(surface: string): Promise<EddyRailSnapshot> {
  const { data } = await axios.get('/api/eddy/rail', { params: { surface } });
  return envelope(eddyRailSchema).parse(data).data;
}

/** Fetch a bounded, deterministic 15-minute Huddle Prep Dossier for the current surface. */
export async function fetchEddyHuddlePrep(surface: string): Promise<EddyHuddlePrep> {
  const { data } = await axios.get('/api/eddy/huddle-prep', { params: { surface } });
  return envelope(eddyHuddlePrepSchema).parse(data).data;
}

/** Fetch transparent operator preference-learning weights. */
export async function fetchEddyLearning(): Promise<EddyLearningSummary> {
  const { data } = await axios.get('/api/eddy/learning');
  return envelope(eddyLearningSummarySchema).parse(data).data;
}

/** Reset operator preference-learning weights. */
export async function resetEddyLearning(): Promise<void> {
  await axios.post('/api/eddy/learning/reset');
}
