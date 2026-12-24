import type { PatientCommunicationMutationCommand } from "@/Pages/PatientCommunications/mutationSafety";
import type { PageProps } from "@/types";
import { AxiosError } from "axios";

export interface CommunicationTopic {
    code: string;
    label: string;
}

export interface CommunicationUnit {
    id: number;
    label: string;
}

export interface CommunicationPool {
    pool_uuid: string;
    label: string;
}

export interface CommunicationMessage {
    message_uuid: string;
    sender_display_role: string;
    visibility: string;
    message_kind: string;
    body: string | null;
    delivery_state: string;
    sent_at: string | null;
}

export interface CommunicationWorkItem {
    work_item_uuid: string;
    thread_uuid: string;
    patient_context_ref: string | null;
    topic: CommunicationTopic;
    unit: CommunicationUnit | null;
    pool: CommunicationPool;
    status: string;
    ownership_state: string;
    assigned_to_me: boolean;
    work_item_version: number;
    thread_version: number;
    last_message_at: string | null;
    due_at: string | null;
    escalate_at: string | null;
    is_response_due: boolean;
    is_escalation_due: boolean;
    closed_at: string | null;
    messages?: CommunicationMessage[];
    has_earlier_messages?: boolean;
}

export interface CommunicationInbox {
    items: CommunicationWorkItem[];
    count: number;
}

export interface CommunicationEndpoints {
    inbox: string;
    thread: string;
    claim: string;
    reply: string;
    close: string;
    routeCandidates: string;
    release: string;
    reassign: string;
    reroute: string;
}

export interface CommunicationPageProps extends PageProps {
    initialInbox: CommunicationInbox;
    endpoints: CommunicationEndpoints;
}

export interface DataEnvelope<T> {
    data: T;
    meta: {
        as_of: string;
        classification: string;
        offline_writes_allowed: false;
    };
}

export interface CommunicationMutationOutcome {
    work_item: CommunicationWorkItem | null;
    message: CommunicationMessage | null;
    event_uuid: string | null;
    replayed: boolean;
}

export class UnverifiedMutationOutcomeError extends Error {
    constructor() {
        super("The mutation response could not be verified.");
        this.name = "UnverifiedMutationOutcomeError";
    }
}

export type QueueFilter = "all" | "escalated" | "due" | "unassigned" | "mine";

export const CLOSE_REASONS = [
    ["question_answered", "Question answered"],
    ["duplicate", "Duplicate"],
    ["transferred", "Transferred to another team"],
    ["patient_requested", "Patient requested closure"],
    ["other", "Other"],
] as const;

export function endpointFor(template: string, workItemUuid: string): string {
    return template.replace(
        "__WORK_ITEM_UUID__",
        encodeURIComponent(workItemUuid),
    );
}

export function formatTimestamp(value: string | null): string {
    if (!value) return "Not available";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Not available";

    return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(parsed);
}

export function contextLabel(value: string | null): string {
    if (!value) return "Patient context unavailable";
    return `Patient context …${value.slice(-6)}`;
}

export function isClaimable(item: CommunicationWorkItem): boolean {
    return (
        !item.assigned_to_me &&
        ["pool_owned", "rerouted", "escalated"].includes(item.ownership_state)
    );
}

export function hasSelectedProjectionDrift(
    previous: CommunicationWorkItem,
    next: CommunicationWorkItem,
): boolean {
    return (
        previous.work_item_uuid !== next.work_item_uuid ||
        previous.thread_uuid !== next.thread_uuid ||
        previous.patient_context_ref !== next.patient_context_ref ||
        previous.topic.code !== next.topic.code ||
        previous.unit?.id !== next.unit?.id ||
        previous.pool.pool_uuid !== next.pool.pool_uuid ||
        previous.status !== next.status ||
        previous.ownership_state !== next.ownership_state ||
        previous.assigned_to_me !== next.assigned_to_me ||
        previous.work_item_version !== next.work_item_version ||
        previous.thread_version !== next.thread_version
    );
}

export function responseError(error: unknown): {
    status: number | null;
    code: string | null;
    message: string;
} {
    if (error instanceof AxiosError) {
        const payload = error.response?.data as
            | { error?: { code?: string; message?: string }; message?: string }
            | undefined;

        return {
            status: error.response?.status ?? null,
            code: payload?.error?.code ?? null,
            message:
                payload?.error?.message ??
                payload?.message ??
                "The request could not be completed.",
        };
    }

    return {
        status: null,
        code: null,
        message: "The request could not be completed.",
    };
}

export function isVerifiedMutationOutcome(
    value: unknown,
    command: PatientCommunicationMutationCommand,
): value is CommunicationMutationOutcome {
    if (value === null || typeof value !== "object" || Array.isArray(value))
        return false;

    const outcome = value as Record<string, unknown>;
    const keys = Object.keys(outcome).sort();
    if (
        keys.length !== 4 ||
        keys.join("|") !==
            ["event_uuid", "message", "replayed", "work_item"]
                .sort()
                .join("|") ||
        typeof outcome.replayed !== "boolean"
    )
        return false;

    const canonicalEventUuid =
        typeof outcome.event_uuid === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            outcome.event_uuid,
        );

    if (outcome.work_item === null) {
        return (
            command.kind === "reroute" &&
            outcome.replayed === true &&
            outcome.message === null &&
            canonicalEventUuid
        );
    }

    if (
        typeof outcome.work_item !== "object" ||
        Array.isArray(outcome.work_item)
    )
        return false;

    const workItem = outcome.work_item as Record<string, unknown>;
    const rawWorkItemVersion = command.payload.work_item_version;
    const rawThreadVersion = command.payload.thread_version;
    const submittedWorkItemVersion =
        typeof rawWorkItemVersion === "number" &&
        Number.isSafeInteger(rawWorkItemVersion)
            ? rawWorkItemVersion
            : null;
    const submittedThreadVersion =
        typeof rawThreadVersion === "number" &&
        Number.isSafeInteger(rawThreadVersion)
            ? rawThreadVersion
            : null;
    if (submittedWorkItemVersion === null || submittedThreadVersion === null)
        return false;

    const responseWorkItemVersion = workItem.work_item_version;
    const responseThreadVersion = workItem.thread_version;
    if (
        typeof responseWorkItemVersion !== "number" ||
        !Number.isSafeInteger(responseWorkItemVersion) ||
        typeof responseThreadVersion !== "number" ||
        !Number.isSafeInteger(responseThreadVersion)
    )
        return false;

    const verifiedProjectionIdentity =
        workItem.work_item_uuid === command.workItemUuid;
    const verifiedVersions =
        verifiedProjectionIdentity &&
        (outcome.replayed
            ? responseWorkItemVersion >= submittedWorkItemVersion + 1 &&
              responseThreadVersion >= submittedThreadVersion + 1
            : responseWorkItemVersion === submittedWorkItemVersion + 1 &&
              responseThreadVersion === submittedThreadVersion + 1);
    const verifiedMessage =
        command.kind === "reply"
            ? typeof outcome.message === "object" &&
              outcome.message !== null &&
              !Array.isArray(outcome.message)
            : outcome.message === null;

    if (command.kind === "reroute") {
        return (
            verifiedProjectionIdentity &&
            outcome.replayed === false &&
            outcome.message === null &&
            canonicalEventUuid &&
            responseWorkItemVersion === submittedWorkItemVersion + 1 &&
            responseThreadVersion === submittedThreadVersion + 1
        );
    }

    return verifiedVersions && verifiedMessage && canonicalEventUuid;
}
