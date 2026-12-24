import {
    contextLabel,
    formatTimestamp,
    type CommunicationWorkItem,
} from "@/Pages/PatientCommunications/communicationModel";
import { StatusBadge } from "@/Pages/PatientCommunications/StatusBadge";
import { LoaderCircle, MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

interface CommunicationConversationProps {
    selectedUuid: string | null;
    loadingDetail: boolean;
    detail: CommunicationWorkItem | null;
    actions: ReactNode;
}

export function CommunicationConversation({
    selectedUuid,
    loadingDetail,
    detail,
    actions,
}: CommunicationConversationProps) {
    return (
        <section
            className="rounded-md border border-healthcare-border bg-healthcare-surface dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
            aria-labelledby="conversation-heading"
        >
            {!selectedUuid && (
                <div className="flex min-h-[38rem] flex-col items-center justify-center p-8 text-center text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    <MessageSquare
                        className="mb-4 size-10 opacity-60"
                        aria-hidden="true"
                    />
                    <h2
                        id="conversation-heading"
                        className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                    >
                        Select a communication
                    </h2>
                    <p className="mt-2 max-w-md text-sm">
                        Message content is loaded only after you open a
                        communication routed to one of your active
                        responsibility pools.
                    </p>
                </div>
            )}

            {selectedUuid && loadingDetail && (
                <div
                    className="flex min-h-[38rem] items-center justify-center gap-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark"
                    aria-live="polite"
                >
                    <LoaderCircle
                        className="size-5 animate-spin"
                        aria-hidden="true"
                    />{" "}
                    Loading authorized conversation…
                </div>
            )}

            {selectedUuid && !loadingDetail && detail && (
                <div className="flex min-h-[38rem] flex-col">
                    <div className="border-b border-healthcare-border p-4 dark:border-healthcare-border-dark">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2
                                    id="conversation-heading"
                                    className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                                >
                                    {detail.topic.label}
                                </h2>
                                <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                    {contextLabel(detail.patient_context_ref)} ·{" "}
                                    {detail.unit?.label ?? "Unit unavailable"} ·{" "}
                                    {detail.pool.label}
                                </p>
                            </div>
                            <StatusBadge item={detail} />
                        </div>
                        <div className="mt-3 grid gap-2 text-xs text-healthcare-text-secondary sm:grid-cols-2 dark:text-healthcare-text-secondary-dark">
                            <span>
                                Response target:{" "}
                                {formatTimestamp(detail.due_at)}
                            </span>
                            <span>
                                Escalation target:{" "}
                                {formatTimestamp(detail.escalate_at)}
                            </span>
                        </div>
                    </div>

                    <div
                        className="max-h-[24rem] flex-1 space-y-3 overflow-y-auto bg-healthcare-background/60 p-4 dark:bg-black/10"
                        aria-label="Conversation messages"
                    >
                        {detail.has_earlier_messages && (
                            <div className="rounded-md border border-healthcare-border bg-healthcare-surface p-2 text-center text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-secondary-dark">
                                Earlier messages are not included in this
                                safety-bounded view.
                            </div>
                        )}
                        {(detail.messages ?? []).map((message) => {
                            const fromCareTeam =
                                message.sender_display_role.startsWith(
                                    "Care team",
                                );
                            return (
                                <article
                                    key={message.message_uuid}
                                    className={`max-w-[88%] rounded-md border p-3 ${
                                        fromCareTeam
                                            ? "ml-auto border-healthcare-primary/25 bg-healthcare-primary/10 dark:bg-healthcare-primary-dark/15"
                                            : "border-healthcare-border bg-healthcare-surface dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                                    }`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                            {message.sender_display_role}
                                        </span>
                                        <time
                                            className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark"
                                            dateTime={
                                                message.sent_at ?? undefined
                                            }
                                        >
                                            {formatTimestamp(message.sent_at)}
                                        </time>
                                    </div>
                                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                        {message.body ??
                                            "Message content is unavailable."}
                                    </p>
                                    <div className="mt-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                        {message.visibility ===
                                        "patient_visible"
                                            ? "Patient visible"
                                            : "Care-team internal"}{" "}
                                        · {message.delivery_state}
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {actions}
                </div>
            )}
        </section>
    );
}
