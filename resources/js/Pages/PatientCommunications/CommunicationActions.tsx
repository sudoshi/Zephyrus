import {
    CLOSE_REASONS,
    isClaimable,
    type CommunicationWorkItem,
} from "@/Pages/PatientCommunications/communicationModel";
import RoutingControls from "@/Pages/PatientCommunications/RoutingControls";
import type { PatientCommunicationsState } from "@/Pages/PatientCommunications/usePatientCommunications";
import {
    CheckCircle2,
    LoaderCircle,
    LockKeyhole,
    Send,
    UserCheck,
} from "lucide-react";

interface CommunicationActionsProps {
    detail: CommunicationWorkItem;
    canRespond: boolean;
    state: PatientCommunicationsState;
}

/** Every write on the page. The server checks the same permission again. */
export function CommunicationActions({
    detail,
    canRespond,
    state,
}: CommunicationActionsProps) {
    const {
        claim,
        close,
        closeReason,
        mutation,
        reply,
        replyBody,
        routing,
        setCloseReason,
        setReplyBody,
        uncertainCommand,
    } = state;

    return (
        <div className="space-y-3 border-t border-healthcare-border p-4 dark:border-healthcare-border-dark">
            {!canRespond && (
                <div className="flex items-center gap-2 rounded-md bg-healthcare-background p-3 text-sm text-healthcare-text-secondary dark:bg-white/5 dark:text-healthcare-text-secondary-dark">
                    <LockKeyhole className="size-4" aria-hidden="true" /> Your
                    role has read-only access to this communication.
                </div>
            )}

            {canRespond && isClaimable(detail) && detail.status === "open" && (
                <button
                    type="button"
                    onClick={claim}
                    disabled={mutation !== null || uncertainCommand !== null}
                    className="inline-flex min-h-10 items-center gap-2 rounded-md bg-healthcare-primary px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {mutation === "claim" ? (
                        <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <UserCheck className="size-4" aria-hidden="true" />
                    )}
                    Assign to me
                </button>
            )}

            {canRespond &&
                !detail.assigned_to_me &&
                !isClaimable(detail) &&
                detail.status === "open" && (
                    <div className="flex items-center gap-2 rounded-md bg-healthcare-background p-3 text-sm text-healthcare-text-secondary dark:bg-white/5 dark:text-healthcare-text-secondary-dark">
                        <LockKeyhole className="size-4" aria-hidden="true" />{" "}
                        This communication is assigned to another responder.
                    </div>
                )}

            {canRespond && detail.status === "open" && (
                <RoutingControls
                    candidates={routing.routingCandidates}
                    loading={routing.loadingRouting}
                    blocked={uncertainCommand !== null}
                    mutation={mutation}
                    intent={routing.routingIntent}
                    releaseReason={routing.releaseReason}
                    reassignReason={routing.reassignReason}
                    rerouteReason={routing.rerouteReason}
                    targetMembershipUuid={routing.targetMembershipUuid}
                    targetPoolUuid={routing.targetPoolUuid}
                    onLoad={() => void routing.loadRoutingCandidates(detail)}
                    onHide={routing.hideRouting}
                    onReleaseReason={routing.setReleaseReason}
                    onReassignReason={routing.setReassignReason}
                    onRerouteReason={routing.setRerouteReason}
                    onTargetMembership={routing.setTargetMembershipUuid}
                    onTargetPool={routing.setTargetPoolUuid}
                    onReviewRelease={routing.reviewRelease}
                    onReviewReassign={routing.reviewReassign}
                    onReviewReroute={routing.reviewReroute}
                    onCancelIntent={() => routing.setRoutingIntent(null)}
                    onConfirmIntent={routing.confirmRoutingIntent}
                />
            )}

            {canRespond &&
                detail.assigned_to_me &&
                detail.status === "open" && (
                    <>
                        <label className="block text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            Patient-visible response
                            <textarea
                                value={replyBody}
                                onChange={(event) =>
                                    setReplyBody(event.target.value)
                                }
                                disabled={uncertainCommand !== null}
                                maxLength={4000}
                                rows={4}
                                placeholder="Write a clear, non-urgent response for the patient…"
                                className="mt-1 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm font-normal text-healthcare-text-primary placeholder:text-healthcare-text-secondary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:placeholder:text-healthcare-text-secondary-dark"
                            />
                        </label>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                {replyBody.length.toLocaleString()}
                                /4,000 characters · sent exactly as
                                patient-visible text
                            </span>
                            <button
                                type="button"
                                onClick={reply}
                                disabled={
                                    mutation !== null ||
                                    uncertainCommand !== null ||
                                    replyBody.trim().length === 0
                                }
                                className="inline-flex min-h-10 items-center gap-2 rounded-md bg-healthcare-primary px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {mutation === "reply" ? (
                                    <LoaderCircle
                                        className="size-4 animate-spin"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Send
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                Send response
                            </button>
                        </div>

                        <div className="flex flex-wrap items-end gap-3 border-t border-healthcare-border pt-3 dark:border-healthcare-border-dark">
                            <label className="min-w-60 flex-1 text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                Closure reason
                                <select
                                    value={closeReason}
                                    onChange={(event) =>
                                        setCloseReason(
                                            event.target
                                                .value as (typeof CLOSE_REASONS)[number][0],
                                        )
                                    }
                                    disabled={uncertainCommand !== null}
                                    className="mt-1 min-h-10 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                                >
                                    {CLOSE_REASONS.map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button
                                type="button"
                                onClick={close}
                                disabled={
                                    mutation !== null ||
                                    uncertainCommand !== null ||
                                    detail.ownership_state !== "responded"
                                }
                                title={
                                    detail.ownership_state !== "responded"
                                        ? "Send a patient-visible response before closing."
                                        : undefined
                                }
                                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-healthcare-border px-4 py-2 text-sm font-semibold text-healthcare-text-primary hover:bg-healthcare-background disabled:cursor-not-allowed disabled:opacity-50 dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-white/5"
                            >
                                {mutation === "close" ? (
                                    <LoaderCircle
                                        className="size-4 animate-spin"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <CheckCircle2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                Close communication
                            </button>
                        </div>
                    </>
                )}
        </div>
    );
}
