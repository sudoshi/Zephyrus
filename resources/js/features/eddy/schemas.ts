import { z } from 'zod';

// A draft action Eddy proposes for human approval (it never executes).
export const eddyProposedActionSchema = z.object({
  action_type: z.string(),
  title: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
  rationale: z.string().nullable().optional(),
  runner_up: z.string().nullable().optional(),
  tier: z.string(),
  risk: z.string(),
  label: z.string(),
});

export const eddyDraftCardSchema = z.object({
  kind: z.string(),
  label: z.string().optional(),
  subject: z.string(),
  body: z.string(),
});

export const eddySourceBadgeSchema = z.object({
  label: z.string(),
  status: z.enum(['live', 'stale', 'simulated', 'unavailable']),
  detail: z.string().optional(),
});

// The assistant turn (present whenever an answer was produced, even a degraded one).
export const eddyAssistantMessageSchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  role: z.literal('assistant'),
  content: z.string(),
  provider: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  route_reason: z.string().nullable().optional(),
  fallback_reason: z.string().nullable().optional(),
  proposed_action: eddyProposedActionSchema.nullable().optional(),
  drafts: z.array(eddyDraftCardSchema).optional().default([]),
  follow_ups: z.array(z.string()).optional().default([]),
  sources: z.array(eddySourceBadgeSchema).optional().default([]),
});

export const eddyChatResponseSchema = z.object({
  conversation_id: z.string(),
  status: z.enum(['success', 'error']),
  // object when an assistant turn exists; string when Eddy was unreachable.
  message: z.union([eddyAssistantMessageSchema, z.string()]),
});

// The result of proposing/approving an action through the governance backbone.
export const eddyProposeResultSchema = z.object({
  action_uuid: z.string(),
  approval_id: z.number(),
  approval_uuid: z.string().optional(),
  action_type: z.string(),
  tier: z.string(),
  risk: z.string(),
  title: z.string().optional(),
  rationale: z.string().nullable().optional(),
  runner_up: z.string().nullable().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
  version: z.number().int().min(1).optional().default(1),
  status: z.string(),
  approved: z.boolean(),
});

export type EddyProposedAction = z.infer<typeof eddyProposedActionSchema>;
export type EddyDraftCard = z.infer<typeof eddyDraftCardSchema>;
export type EddySourceBadge = z.infer<typeof eddySourceBadgeSchema>;
export type EddyAssistantMessage = z.infer<typeof eddyAssistantMessageSchema>;
export type EddyChatResponse = z.infer<typeof eddyChatResponseSchema>;
export type EddyProposeResult = z.infer<typeof eddyProposeResultSchema>;

export const eddyConversationSummarySchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  surface: z.string(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const eddyConversationDetailSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  surface: z.string(),
  messages: z.array(
    z.object({
      id: z.union([z.number(), z.string()]).optional(),
      role: z.enum(['user', 'assistant']),
      content: z.string(),
      provider: z.string().nullable().optional(),
      model: z.string().nullable().optional(),
      route_reason: z.string().nullable().optional(),
      fallback_reason: z.string().nullable().optional(),
      proposed_action: eddyProposedActionSchema.nullable().optional(),
      drafts: z.array(eddyDraftCardSchema).optional().default([]),
      follow_ups: z.array(z.string()).optional().default([]),
      sources: z.array(eddySourceBadgeSchema).optional().default([]),
      createdAt: z.string().optional(),
    }),
  ),
});

export type EddyConversationSummary = z.infer<typeof eddyConversationSummarySchema>;
export type EddyConversationDetail = z.infer<typeof eddyConversationDetailSchema>;

export const eddyStatusSchema = z.object({
  enabled: z.boolean(),
  surface: z.string(),
  provider: z.string(),
  model: z.string(),
  mode: z.string(),
  allow_cloud: z.boolean(),
  phi_mode: z.enum(['full', 'deidentified']),
  baa: z.object({
    enforce: z.boolean().optional().default(false),
    anthropic_signed: z.boolean(),
    gemini_signed: z.boolean(),
  }),
  capabilities: z.object({
    streaming: z.boolean(),
    actions: z.boolean(),
    learning: z.boolean(),
    embeddings: z.boolean(),
    deep_mode: z.boolean(),
    voice: z.boolean(),
    vision: z.boolean(),
  }),
  voice: z
    .object({
      enabled: z.boolean(),
      default_voice: z.string(),
      voices: z.array(z.object({ id: z.string(), label: z.string() })),
    })
    .optional(),
  is_admin: z.boolean(),
});

export type EddyStatus = z.infer<typeof eddyStatusSchema>;

export const eddyPendingApprovalSchema = z.object({
  approval_uuid: z.string(),
  action_uuid: z.string().nullable().optional(),
  action_type: z.string(),
  title: z.string(),
  rationale: z.string().nullable().optional(),
  tier: z.string(),
  risk: z.string(),
  version: z.number().int().min(1),
  created_at: z.string().nullable().optional(),
});

export const eddyRailSchema = z.object({
  generated_at: z.string().nullable().optional(),
  surface: z.string(),
  capacity: z.record(z.string(), z.unknown()).default({}),
  source_freshness: z.record(z.string(), z.unknown()).default({}),
  sources: z.array(eddySourceBadgeSchema).default([]),
  findings: z
    .array(
      z.object({
        key: z.string().optional(),
        status: z.string(),
        detail: z.string(),
      }),
    )
    .default([]),
  pending_approvals: z.array(eddyPendingApprovalSchema).default([]),
});

export const eddyHuddlePrepSchema = z.object({
  surface: z.string(),
  generated_at: z.string().nullable().optional(),
  markdown: z.string(),
  sources: z.array(eddySourceBadgeSchema).default([]),
  pending_count: z.number().int().min(0),
  draft: eddyDraftCardSchema,
  follow_ups: z.array(z.string()).default([]),
});

export const eddyLearningSummarySchema = z.object({
  enabled: z.boolean(),
  learned_at: z.string().nullable().optional(),
  weights: z.array(
    z.object({
      action_type: z.string(),
      approved: z.number().int(),
      rejected: z.number().int(),
      net: z.number().int(),
    }),
  ),
});

export type EddyPendingApproval = z.infer<typeof eddyPendingApprovalSchema>;
export type EddyRailSnapshot = z.infer<typeof eddyRailSchema>;
export type EddyHuddlePrep = z.infer<typeof eddyHuddlePrepSchema>;
export type EddyLearningSummary = z.infer<typeof eddyLearningSummarySchema>;
