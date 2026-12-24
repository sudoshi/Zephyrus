import {
    CLOSE_REASONS,
    endpointFor,
    hasSelectedProjectionDrift,
    isVerifiedMutationOutcome,
    responseError,
    UnverifiedMutationOutcomeError,
    type CommunicationEndpoints,
    type CommunicationInbox,
    type CommunicationWorkItem,
    type DataEnvelope,
} from "@/Pages/PatientCommunications/communicationModel";
import {
    createMutationCommand,
    isUnknownMutationOutcome,
    mutationRequest,
    type PatientCommunicationMutationCommand,
    type PatientCommunicationMutationKind,
} from "@/Pages/PatientCommunications/mutationSafety";
import {
    parsePatientCommunicationRouteCandidates,
    type PatientCommunicationRouteCandidates,
} from "@/Pages/PatientCommunications/routingPolicy";
import type { RoutingIntent } from "@/Pages/PatientCommunications/RoutingControls";
import { useInboxPolling } from "@/Pages/PatientCommunications/useInboxPolling";
import axios from "axios";
import { useCallback, useRef, useState } from "react";

/**
 * Selection, reads and writes for the staff inbox. They stay in one hook because
 * each of them must be able to fence the others: losing access to an item has to
 * drop its detail, draft, routing options and in-flight command together.
 */
export function usePatientCommunications(
    initialInbox: CommunicationInbox,
    endpoints: CommunicationEndpoints,
) {
    const [inbox, setInbox] = useState(initialInbox);
    const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
    const [detail, setDetail] = useState<CommunicationWorkItem | null>(null);
    const [replyBody, setReplyBody] = useState("");
    const [closeReason, setCloseReason] =
        useState<(typeof CLOSE_REASONS)[number][0]>("question_answered");
    const [loadingInbox, setLoadingInbox] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [loadingRouting, setLoadingRouting] = useState(false);
    const [routingCandidates, setRoutingCandidates] =
        useState<PatientCommunicationRouteCandidates | null>(null);
    const [releaseReason, setReleaseReason] = useState("");
    const [reassignReason, setReassignReason] = useState("");
    const [rerouteReason, setRerouteReason] = useState("");
    const [targetMembershipUuid, setTargetMembershipUuid] = useState("");
    const [targetPoolUuid, setTargetPoolUuid] = useState("");
    const [routingIntent, setRoutingIntent] = useState<RoutingIntent | null>(
        null,
    );
    const [mutation, setMutation] =
        useState<PatientCommunicationMutationKind | null>(null);
    const [uncertainCommand, setUncertainCommand] =
        useState<PatientCommunicationMutationCommand | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    // A user can move between queue rows faster than the network responds.
    // Only the newest authorized detail request may populate the reading pane.
    const inboxRequestSequence = useRef(0);
    const detailRequestSequence = useRef(0);
    const routingRequestSequence = useRef(0);
    const mutationRequestSequence = useRef(0);
    const inboxRef = useRef(inbox);
    const selectedUuidRef = useRef(selectedUuid);
    const detailRef = useRef(detail);
    const uncertainCommandRef = useRef(uncertainCommand);
    const inFlightMutationCommandRef =
        useRef<PatientCommunicationMutationCommand | null>(null);

    inboxRef.current = inbox;
    selectedUuidRef.current = selectedUuid;
    detailRef.current = detail;
    uncertainCommandRef.current = uncertainCommand;

    const setRetainedUncertainCommand = useCallback(
        (command: PatientCommunicationMutationCommand | null): void => {
            uncertainCommandRef.current = command;
            setUncertainCommand(command);
        },
        [],
    );

    const clearRoutingState = useCallback((): void => {
        routingRequestSequence.current += 1;
        setRoutingCandidates(null);
        setReleaseReason("");
        setReassignReason("");
        setRerouteReason("");
        setTargetMembershipUuid("");
        setTargetPoolUuid("");
        setRoutingIntent(null);
        setLoadingRouting(false);
    }, []);

    const purgeCommunicationState = useCallback(
        (
            workItemUuid: string | null,
            purgeInbox: boolean,
            preserveSafeUncertainReroute = false,
        ): void => {
            inboxRequestSequence.current += 1;
            detailRequestSequence.current += 1;
            clearRoutingState();

            const nextInbox = (() => {
                if (purgeInbox) return { items: [], count: 0 };
                if (workItemUuid === null) return inboxRef.current;
                const items = inboxRef.current.items.filter(
                    (item) => item.work_item_uuid !== workItemUuid,
                );
                return { items, count: items.length };
            })();
            inboxRef.current = nextInbox;
            setInbox(nextInbox);

            const affectsSelection =
                purgeInbox ||
                workItemUuid === null ||
                selectedUuidRef.current === workItemUuid ||
                detailRef.current?.work_item_uuid === workItemUuid;
            if (affectsSelection) {
                selectedUuidRef.current = null;
                detailRef.current = null;
                setSelectedUuid(null);
                setDetail(null);
                setReplyBody("");
                setCloseReason("question_answered");
                setLoadingDetail(false);
                setNotice(null);
            }

            const pendingCommand = uncertainCommandRef.current;
            const inFlightCommand = inFlightMutationCommandRef.current;
            const commandIsAffected = (
                command: PatientCommunicationMutationCommand | null,
            ): command is PatientCommunicationMutationCommand =>
                command !== null &&
                (purgeInbox ||
                    workItemUuid === null ||
                    command.workItemUuid === workItemUuid);
            const affectedPending = commandIsAffected(pendingCommand);
            const affectedInFlight = commandIsAffected(inFlightCommand);

            if (affectedInFlight) {
                mutationRequestSequence.current += 1;
                inFlightMutationCommandRef.current = null;
                setMutation(null);
            }

            if (affectedPending || affectedInFlight) {
                let safeReroute: PatientCommunicationMutationCommand | null =
                    null;
                if (preserveSafeUncertainReroute) {
                    if (affectedPending && pendingCommand?.kind === "reroute") {
                        safeReroute = pendingCommand;
                    } else if (
                        affectedInFlight &&
                        inFlightCommand?.kind === "reroute"
                    ) {
                        safeReroute = inFlightCommand;
                    }
                }
                setRetainedUncertainCommand(safeReroute);
            }

            setLoadingInbox(false);
        },
        [clearRoutingState, setRetainedUncertainCommand],
    );

    const loadDetail = useCallback(
        async (workItemUuid: string): Promise<boolean> => {
            const requestSequence = ++detailRequestSequence.current;
            clearRoutingState();
            selectedUuidRef.current = workItemUuid;
            setSelectedUuid(workItemUuid);
            setLoadingDetail(true);
            setError(null);
            setNotice(null);

            try {
                const response = await axios.get<
                    DataEnvelope<CommunicationWorkItem>
                >(endpointFor(endpoints.thread, workItemUuid), {
                    headers: { Accept: "application/json" },
                });
                if (detailRequestSequence.current !== requestSequence)
                    return false;
                detailRef.current = response.data.data;
                setDetail(response.data.data);
                return true;
            } catch (requestError) {
                if (detailRequestSequence.current !== requestSequence)
                    return false;
                const failure = responseError(requestError);
                if (failure.status === 401) {
                    purgeCommunicationState(null, true);
                } else if (failure.status === 403 || failure.status === 404) {
                    purgeCommunicationState(workItemUuid, false, true);
                } else {
                    detailRef.current = null;
                    setDetail(null);
                }
                setError(failure.message);
                return false;
            } finally {
                if (detailRequestSequence.current === requestSequence) {
                    setLoadingDetail(false);
                }
            }
        },
        [clearRoutingState, endpoints.thread, purgeCommunicationState],
    );

    const loadRoutingCandidates = useCallback(
        async (workItem: CommunicationWorkItem): Promise<void> => {
            const requestSequence = ++routingRequestSequence.current;
            setLoadingRouting(true);
            setRoutingCandidates(null);
            setRoutingIntent(null);
            setError(null);

            try {
                const response = await axios.get<DataEnvelope<unknown>>(
                    endpointFor(
                        endpoints.routeCandidates,
                        workItem.work_item_uuid,
                    ),
                    {
                        headers: {
                            Accept: "application/json",
                            "Cache-Control": "no-store",
                            Pragma: "no-cache",
                        },
                    },
                );
                if (routingRequestSequence.current !== requestSequence) return;

                const parsed = parsePatientCommunicationRouteCandidates(
                    response.data.data,
                    workItem.work_item_uuid,
                );
                if (
                    parsed === null ||
                    parsed.work_item_version !== workItem.work_item_version ||
                    parsed.thread_version !== workItem.thread_version
                ) {
                    setError(
                        "Routing controls could not be verified against the current communication. Refresh the conversation before trying again.",
                    );
                    return;
                }

                setRoutingCandidates(parsed);
                setReleaseReason(parsed.reason_options.release[0]?.code ?? "");
                setReassignReason(
                    parsed.reason_options.reassign[0]?.code ?? "",
                );
                setRerouteReason(parsed.reason_options.reroute[0]?.code ?? "");
                setTargetMembershipUuid(
                    parsed.reassign_candidates[0]?.membership_uuid ?? "",
                );
                setTargetPoolUuid(
                    parsed.reroute_candidates[0]?.pool_uuid ?? "",
                );
            } catch (requestError) {
                if (routingRequestSequence.current !== requestSequence) return;
                const failure = responseError(requestError);
                setRoutingCandidates(null);
                setRoutingIntent(null);
                if (failure.status === 401) {
                    purgeCommunicationState(null, true);
                } else if (failure.status === 403 || failure.status === 404) {
                    purgeCommunicationState(
                        workItem.work_item_uuid,
                        false,
                        true,
                    );
                }
                setError(failure.message);
            } finally {
                if (routingRequestSequence.current === requestSequence) {
                    setLoadingRouting(false);
                }
            }
        },
        [endpoints.routeCandidates, purgeCommunicationState],
    );

    const clearRetainedProjectionForRefresh = useCallback(
        (workItemUuid: string): void => {
            detailRequestSequence.current += 1;
            clearRoutingState();
            detailRef.current = null;
            setDetail(null);
            setReplyBody("");
            setCloseReason("question_answered");
            setLoadingDetail(false);
            setNotice(null);

            const inFlightCommand = inFlightMutationCommandRef.current;
            if (inFlightCommand?.workItemUuid === workItemUuid) {
                mutationRequestSequence.current += 1;
                inFlightMutationCommandRef.current = null;
                setMutation(null);
                if (uncertainCommandRef.current === null) {
                    setRetainedUncertainCommand(inFlightCommand);
                }
            }
        },
        [clearRoutingState, setRetainedUncertainCommand],
    );

    const refreshInbox = useCallback(
        async (
            refreshSelectedDetail = false,
        ): Promise<CommunicationInbox | null> => {
            const requestSequence = ++inboxRequestSequence.current;
            setLoadingInbox(true);
            setError(null);

            const selectedAtRequest = selectedUuidRef.current;
            const previousSelectedProjection = selectedAtRequest
                ? detailRef.current?.work_item_uuid === selectedAtRequest
                    ? detailRef.current
                    : (inboxRef.current.items.find(
                          (item) => item.work_item_uuid === selectedAtRequest,
                      ) ?? null)
                : null;

            try {
                const response = await axios.get<
                    DataEnvelope<CommunicationInbox>
                >(endpoints.inbox, {
                    headers: {
                        Accept: "application/json",
                        "Cache-Control": "no-store",
                        Pragma: "no-cache",
                    },
                });
                if (inboxRequestSequence.current !== requestSequence)
                    return null;
                const nextInbox = response.data.data;
                inboxRef.current = nextInbox;
                setInbox(nextInbox);

                const currentSelectedUuid = selectedUuidRef.current;
                if (currentSelectedUuid) {
                    const retainedItem = nextInbox.items.find(
                        (item) => item.work_item_uuid === currentSelectedUuid,
                    );
                    if (!retainedItem) {
                        // Omission can mean discharge, transfer, closure, or a
                        // source-pool access change. Purge every affected
                        // projection; only an already-retained content-free
                        // uncertain reroute command is safe to keep.
                        purgeCommunicationState(
                            currentSelectedUuid,
                            false,
                            true,
                        );
                    } else {
                        const comparisonProjection =
                            currentSelectedUuid === selectedAtRequest
                                ? previousSelectedProjection
                                : detailRef.current?.work_item_uuid ===
                                    currentSelectedUuid
                                  ? detailRef.current
                                  : (inboxRef.current.items.find(
                                        (item) =>
                                            item.work_item_uuid ===
                                            currentSelectedUuid,
                                    ) ?? null);
                        const projectionDrifted =
                            comparisonProjection !== null &&
                            hasSelectedProjectionDrift(
                                comparisonProjection,
                                retainedItem,
                            );
                        if (projectionDrifted) {
                            clearRetainedProjectionForRefresh(
                                currentSelectedUuid,
                            );
                            await loadDetail(currentSelectedUuid);
                        } else if (refreshSelectedDetail) {
                            await loadDetail(currentSelectedUuid);
                        }
                    }
                }

                return nextInbox;
            } catch (requestError) {
                if (inboxRequestSequence.current !== requestSequence)
                    return null;
                const failure = responseError(requestError);
                if (failure.status === 401) {
                    purgeCommunicationState(null, true);
                } else if (failure.status === 403 || failure.status === 404) {
                    purgeCommunicationState(null, true);
                }
                setError(failure.message);
                return null;
            } finally {
                if (inboxRequestSequence.current === requestSequence) {
                    setLoadingInbox(false);
                }
            }
        },
        [
            clearRetainedProjectionForRefresh,
            endpoints.inbox,
            loadDetail,
            purgeCommunicationState,
        ],
    );

    const cancelInboxRead = useCallback((): void => {
        inboxRequestSequence.current += 1;
        setLoadingInbox(false);
    }, []);
    useInboxPolling(refreshInbox, cancelInboxRead);

    const reconcileAfterConflict = useCallback(
        async (workItemUuid: string): Promise<boolean> => {
            // A 409 is never blindly retried. Re-read both projections so the clinician
            // must make a fresh decision against the newest versions.
            const nextInbox = await refreshInbox(true);
            return (
                nextInbox !== null &&
                (selectedUuidRef.current === null ||
                    nextInbox.items.some(
                        (item) => item.work_item_uuid === workItemUuid,
                    ))
            );
        },
        [refreshInbox],
    );

    const executeMutation = useCallback(
        async (command: PatientCommunicationMutationCommand): Promise<void> => {
            if (
                inFlightMutationCommandRef.current !== null ||
                (uncertainCommandRef.current !== null &&
                    uncertainCommandRef.current !== command)
            )
                return;

            const mutationSequence = ++mutationRequestSequence.current;
            inFlightMutationCommandRef.current = command;
            const request = mutationRequest(command);
            setMutation(command.kind);
            setError(null);
            setNotice(null);

            try {
                const response = await axios.post<DataEnvelope<unknown>>(
                    request.url,
                    request.payload,
                    { headers: request.headers },
                );
                if (mutationRequestSequence.current !== mutationSequence)
                    return;
                if (!isVerifiedMutationOutcome(response.data.data, command)) {
                    throw new UnverifiedMutationOutcomeError();
                }
                inFlightMutationCommandRef.current = null;
                setRetainedUncertainCommand(null);
                clearRoutingState();
                if (command.kind === "reply") setReplyBody("");
                if (command.kind === "reroute") {
                    // Crossing responsibility pools is an access-revocation
                    // boundary. Never keep decrypted detail in memory while a
                    // fresh authorized inbox read determines current access.
                    detailRequestSequence.current += 1;
                    selectedUuidRef.current = null;
                    detailRef.current = null;
                    setSelectedUuid(null);
                    setDetail(null);
                    setReplyBody("");
                    const items = inboxRef.current.items.filter(
                        (item) => item.work_item_uuid !== command.workItemUuid,
                    );
                    inboxRef.current = { items, count: items.length };
                    setInbox(inboxRef.current);
                }

                const nextInbox = await refreshInbox(
                    command.kind !== "close" && command.kind !== "reroute",
                );
                if (mutationRequestSequence.current !== mutationSequence)
                    return;
                if (
                    command.kind === "close" ||
                    command.kind === "reroute" ||
                    !nextInbox?.items.some(
                        (item) => item.work_item_uuid === command.workItemUuid,
                    )
                ) {
                    detailRequestSequence.current += 1;
                    selectedUuidRef.current = null;
                    detailRef.current = null;
                    setSelectedUuid(null);
                    setDetail(null);
                }
                setNotice(command.successMessage);
            } catch (requestError) {
                if (mutationRequestSequence.current !== mutationSequence)
                    return;
                if (requestError instanceof UnverifiedMutationOutcomeError) {
                    if (command.kind === "reroute") {
                        // A malformed 2xx cannot prove whether the cross-pool
                        // transfer committed. Treat possible source-access
                        // revocation as a privacy boundary while retaining only
                        // the content-free exact command tuple for explicit retry.
                        purgeCommunicationState(
                            command.workItemUuid,
                            false,
                            true,
                        );
                    } else {
                        inFlightMutationCommandRef.current = null;
                        setRetainedUncertainCommand(command);
                    }
                    clearRoutingState();
                    setError(
                        "The outcome could not be confirmed. Actions are locked until you retry this exact request with its original replay key.",
                    );
                    return;
                }
                const failure = responseError(requestError);
                if (failure.status === 409) {
                    inFlightMutationCommandRef.current = null;
                    setRetainedUncertainCommand(null);
                    clearRoutingState();
                    const reconciled = await reconcileAfterConflict(
                        command.workItemUuid,
                    );
                    if (mutationRequestSequence.current !== mutationSequence)
                        return;
                    if (reconciled) {
                        setError(
                            `${failure.message} The latest communication state has been loaded; review it before acting again.`,
                        );
                    }
                } else if (isUnknownMutationOutcome(failure.status)) {
                    if (command.kind === "reroute") {
                        // A transport/5xx loss may follow a committed reroute.
                        // Do not retain the old pool's decrypted projection while
                        // its exact idempotent receipt remains unresolved.
                        purgeCommunicationState(
                            command.workItemUuid,
                            false,
                            true,
                        );
                    } else {
                        inFlightMutationCommandRef.current = null;
                        setRetainedUncertainCommand(command);
                    }
                    clearRoutingState();
                    setError(
                        "The outcome could not be confirmed. Actions are locked until you retry this exact request with its original replay key.",
                    );
                } else {
                    inFlightMutationCommandRef.current = null;
                    setRetainedUncertainCommand(null);
                    if (failure.status === 401) {
                        purgeCommunicationState(null, true);
                    } else if (
                        failure.status === 403 ||
                        failure.status === 404
                    ) {
                        purgeCommunicationState(command.workItemUuid, false);
                        await refreshInbox();
                    }
                    setError(failure.message);
                }
            } finally {
                if (mutationRequestSequence.current === mutationSequence) {
                    if (inFlightMutationCommandRef.current === command) {
                        inFlightMutationCommandRef.current = null;
                    }
                    setMutation(null);
                }
            }
        },
        [
            clearRoutingState,
            purgeCommunicationState,
            reconcileAfterConflict,
            refreshInbox,
            setRetainedUncertainCommand,
        ],
    );

    const performMutation = useCallback(
        (
            kind: PatientCommunicationMutationKind,
            payload: Record<string, string | number>,
            successMessage: string,
        ): void => {
            if (!detail || mutation !== null || uncertainCommand !== null)
                return;

            const command = createMutationCommand(
                kind,
                detail.work_item_uuid,
                endpointFor(endpoints[kind], detail.work_item_uuid),
                payload,
                successMessage,
            );
            void executeMutation(command);
        },
        [detail, endpoints, executeMutation, mutation, uncertainCommand],
    );

    const claim = (): void => {
        if (!detail) return;
        void performMutation(
            "claim",
            {
                work_item_version: detail.work_item_version,
                thread_version: detail.thread_version,
            },
            "The communication is now assigned to you.",
        );
    };

    const reply = (): void => {
        if (!detail || !replyBody.trim()) return;
        void performMutation(
            "reply",
            {
                work_item_version: detail.work_item_version,
                thread_version: detail.thread_version,
                message: replyBody.trim(),
                client_message_uuid: crypto.randomUUID(),
            },
            "Your patient-visible response was sent.",
        );
    };

    const close = (): void => {
        if (!detail) return;
        void performMutation(
            "close",
            {
                work_item_version: detail.work_item_version,
                thread_version: detail.thread_version,
                reason_code: closeReason,
            },
            "The communication was closed.",
        );
    };

    const reviewRelease = (): void => {
        if (!routingCandidates || !releaseReason) return;
        setRoutingIntent({
            kind: "release",
            title: "Release to the team queue?",
            description:
                "The current individual assignment will be removed. The conversation remains open and visible to eligible responders on the same team.",
            payload: {
                work_item_version: routingCandidates.work_item_version,
                thread_version: routingCandidates.thread_version,
                reason_code: releaseReason,
            },
            successMessage: "The communication was released to the team queue.",
        });
    };

    const reviewReassign = (): void => {
        if (!routingCandidates || !targetMembershipUuid || !reassignReason)
            return;
        const target = routingCandidates.reassign_candidates.find(
            (candidate) => candidate.membership_uuid === targetMembershipUuid,
        );
        if (!target) return;
        setRoutingIntent({
            kind: "reassign",
            title: `Reassign to ${target.label}?`,
            description:
                "This changes the accountable responder within the current team. The patient conversation and its audit history remain intact.",
            payload: {
                work_item_version: routingCandidates.work_item_version,
                thread_version: routingCandidates.thread_version,
                target_membership_uuid: target.membership_uuid,
                reason_code: reassignReason,
            },
            successMessage: `The communication was reassigned to ${target.label}.`,
        });
    };

    const reviewReroute = (): void => {
        if (!routingCandidates || !targetPoolUuid || !rerouteReason) return;
        const target = routingCandidates.reroute_candidates.find(
            (candidate) => candidate.pool_uuid === targetPoolUuid,
        );
        if (!target) return;
        setRoutingIntent({
            kind: "reroute",
            title: `Reroute to ${target.label}?`,
            description:
                "The current assignment will be removed and response timers will restart under the selected team's governed policy. You may lose access after confirmation.",
            payload: {
                work_item_version: routingCandidates.work_item_version,
                thread_version: routingCandidates.thread_version,
                target_pool_uuid: target.pool_uuid,
                reason_code: rerouteReason,
            },
            successMessage:
                "The communication was rerouted to the destination care team.",
        });
    };

    const confirmRoutingIntent = (): void => {
        if (!routingIntent) return;
        performMutation(
            routingIntent.kind,
            routingIntent.payload,
            routingIntent.successMessage,
        );
    };

    const retryUncertainMutation = (): void => {
        if (uncertainCommand && mutation === null) {
            void executeMutation(uncertainCommand);
        }
    };

    const refreshAll = (): void => {
        void refreshInbox(true);
    };

    const hideRouting = (): void => {
        routingRequestSequence.current += 1;
        setLoadingRouting(false);
        setRoutingCandidates(null);
        setRoutingIntent(null);
    };

    return {
        inbox,
        selectedUuid,
        detail,
        loadingInbox,
        loadingDetail,
        error,
        notice,
        mutation,
        uncertainCommand,
        replyBody,
        setReplyBody,
        closeReason,
        setCloseReason,
        loadDetail,
        refreshAll,
        retryUncertainMutation,
        claim,
        reply,
        close,
        routing: {
            routingCandidates,
            loadingRouting,
            routingIntent,
            setRoutingIntent,
            releaseReason,
            setReleaseReason,
            reassignReason,
            setReassignReason,
            rerouteReason,
            setRerouteReason,
            targetMembershipUuid,
            setTargetMembershipUuid,
            targetPoolUuid,
            setTargetPoolUuid,
            loadRoutingCandidates,
            hideRouting,
            reviewRelease,
            reviewReassign,
            reviewReroute,
            confirmRoutingIntent,
        },
    };
}

export type PatientCommunicationsState = ReturnType<
    typeof usePatientCommunications
>;
