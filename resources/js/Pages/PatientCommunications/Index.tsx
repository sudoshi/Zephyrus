import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { CommunicationActions } from "@/Pages/PatientCommunications/CommunicationActions";
import { CommunicationConversation } from "@/Pages/PatientCommunications/CommunicationConversation";
import type { CommunicationPageProps } from "@/Pages/PatientCommunications/communicationModel";
import { CommunicationQueue } from "@/Pages/PatientCommunications/CommunicationQueue";
import { usePatientCommunications } from "@/Pages/PatientCommunications/usePatientCommunications";
import type { PageProps } from "@/types";
import { Head, usePage } from "@inertiajs/react";
import {
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    LockKeyhole,
    RefreshCw,
    ShieldAlert,
} from "lucide-react";

export default function PatientCommunicationsIndex({
    initialInbox,
    endpoints,
}: CommunicationPageProps) {
    const page = usePage<PageProps>();
    const canRespond =
        page.props.auth.can?.respond_patient_communications === true;
    const state = usePatientCommunications(initialInbox, endpoints);
    const {
        detail,
        error,
        inbox,
        loadDetail,
        loadingDetail,
        loadingInbox,
        mutation,
        notice,
        refreshAll,
        retryUncertainMutation,
        selectedUuid,
        uncertainCommand,
    } = state;

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            Patient Communications
                        </h1>
                        <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            Accountable care-team responses to non-urgent
                            inpatient questions
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={refreshAll}
                        disabled={loadingInbox || loadingDetail}
                        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm font-semibold text-healthcare-text-primary hover:bg-healthcare-background disabled:cursor-not-allowed disabled:opacity-60 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-white/5"
                    >
                        <RefreshCw
                            className={`size-4 ${loadingInbox || loadingDetail ? "animate-spin" : ""}`}
                            aria-hidden="true"
                        />
                        Refresh
                    </button>
                </div>
            }
        >
            <Head title="Patient Communications" />

            <div className="space-y-4 p-4 sm:p-6">
                <section
                    className="flex items-start gap-3 rounded-md border border-healthcare-warning/30 bg-healthcare-warning/5 p-4 text-sm text-healthcare-text-primary dark:border-healthcare-warning-dark/30 dark:bg-healthcare-warning-dark/10 dark:text-healthcare-text-primary-dark"
                    aria-label="Clinical escalation reminder"
                >
                    <ShieldAlert
                        className="mt-0.5 size-5 shrink-0 text-healthcare-warning dark:text-healthcare-warning-dark"
                        aria-hidden="true"
                    />
                    <div>
                        <div className="font-semibold">
                            This inbox is not an emergency channel.
                        </div>
                        <p className="mt-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            Continue to use approved bedside and clinical
                            escalation pathways for urgent needs.
                            Patient-visible replies must not include staff-only
                            notes.
                        </p>
                    </div>
                </section>

                {(error || notice) && (
                    <div
                        role={error ? "alert" : "status"}
                        aria-live="polite"
                        className={`rounded-md border p-3 text-sm ${
                            error
                                ? "border-healthcare-critical/30 bg-healthcare-critical/5 text-healthcare-critical dark:border-healthcare-critical-dark/30 dark:bg-healthcare-critical-dark/10 dark:text-healthcare-critical-dark"
                                : "border-healthcare-success/30 bg-healthcare-success/5 text-healthcare-success dark:border-healthcare-success-dark/30 dark:bg-healthcare-success-dark/10 dark:text-healthcare-success-dark"
                        }`}
                    >
                        <div className="flex items-start gap-2">
                            {error ? (
                                <AlertCircle
                                    className="mt-0.5 size-4 shrink-0"
                                    aria-hidden="true"
                                />
                            ) : (
                                <CheckCircle2
                                    className="mt-0.5 size-4 shrink-0"
                                    aria-hidden="true"
                                />
                            )}
                            <span>{error ?? notice}</span>
                        </div>
                    </div>
                )}

                {uncertainCommand && (
                    <section
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-healthcare-critical/30 bg-healthcare-critical/5 p-4 dark:border-healthcare-critical-dark/30 dark:bg-healthcare-critical-dark/10"
                    >
                        <div className="flex min-w-0 items-start gap-3">
                            <LockKeyhole
                                className="mt-0.5 size-5 shrink-0 text-healthcare-critical dark:text-healthcare-critical-dark"
                                aria-hidden="true"
                            />
                            <div>
                                <div className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                    Unconfirmed {uncertainCommand.kind} request
                                </div>
                                <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                    New actions and edits are locked. Exact
                                    retry reuses the original payload, client
                                    message UUID, and idempotency key so a
                                    committed response cannot be duplicated.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={retryUncertainMutation}
                            disabled={mutation !== null}
                            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md bg-healthcare-primary px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {mutation ? (
                                <LoaderCircle
                                    className="size-4 animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <RefreshCw
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            Retry exact request
                        </button>
                    </section>
                )}

                <div className="grid min-h-[38rem] gap-4 lg:grid-cols-[minmax(19rem,0.8fr)_minmax(28rem,1.4fr)]">
                    <CommunicationQueue
                        inbox={inbox}
                        loadingInbox={loadingInbox}
                        selectedUuid={selectedUuid}
                        onSelect={(workItemUuid) =>
                            void loadDetail(workItemUuid)
                        }
                    />

                    <CommunicationConversation
                        selectedUuid={selectedUuid}
                        loadingDetail={loadingDetail}
                        detail={detail}
                        actions={
                            detail && (
                                <CommunicationActions
                                    detail={detail}
                                    canRespond={canRespond}
                                    state={state}
                                />
                            )
                        }
                    />
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
