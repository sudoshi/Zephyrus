import type { CommunicationInbox } from "@/Pages/PatientCommunications/communicationModel";
import { useEffect } from "react";

const INBOX_POLL_INTERVAL_MS = 20_000;

/**
 * Re-reads the inbox while the tab is visible and focused, one read at a time.
 * Both callbacks must be stable: a new identity restarts the schedule.
 */
export function useInboxPolling(
    refreshInbox: () => Promise<CommunicationInbox | null>,
    cancelInboxRead: () => void,
): void {
    useEffect(() => {
        let disposed = false;
        let pollTimer: number | null = null;
        let immediateTimer: number | null = null;
        let automatedRequest: Promise<CommunicationInbox | null> | null = null;
        let refreshRequestedAfterCurrent = false;

        const isActiveVisibleTab = (): boolean =>
            document.visibilityState === "visible" && document.hasFocus();

        const clearPollTimer = (): void => {
            if (pollTimer !== null) {
                window.clearTimeout(pollTimer);
                pollTimer = null;
            }
        };

        const clearImmediateTimer = (): void => {
            if (immediateTimer !== null) {
                window.clearTimeout(immediateTimer);
                immediateTimer = null;
            }
        };

        const schedulePoll = (): void => {
            clearPollTimer();
            if (disposed || !isActiveVisibleTab()) return;
            pollTimer = window.setTimeout(() => {
                pollTimer = null;
                triggerAutomatedRefresh();
            }, INBOX_POLL_INTERVAL_MS);
        };

        const triggerAutomatedRefresh = (): void => {
            if (disposed || !isActiveVisibleTab()) return;
            if (automatedRequest !== null) {
                refreshRequestedAfterCurrent = true;
                return;
            }

            const request = refreshInbox();
            automatedRequest = request;
            void request.finally(() => {
                if (automatedRequest === request) automatedRequest = null;
                if (disposed) return;
                if (refreshRequestedAfterCurrent && isActiveVisibleTab()) {
                    refreshRequestedAfterCurrent = false;
                    triggerAutomatedRefresh();
                    return;
                }
                refreshRequestedAfterCurrent = false;
                schedulePoll();
            });
        };

        const requestImmediateRefresh = (): void => {
            clearPollTimer();
            if (disposed || !isActiveVisibleTab() || immediateTimer !== null)
                return;
            // Focus and visibilitychange commonly arrive together. Coalesce
            // them into one immediate read without losing a refresh requested
            // while the previous automated read is still in flight.
            immediateTimer = window.setTimeout(() => {
                immediateTimer = null;
                triggerAutomatedRefresh();
            }, 0);
        };

        const pauseAutomatedRefresh = (): void => {
            clearPollTimer();
            clearImmediateTimer();
            refreshRequestedAfterCurrent = false;
            // A response initiated while this tab was active cannot publish
            // after the page becomes hidden or loses focus.
            cancelInboxRead();
        };

        const handleVisibilityChange = (): void => {
            if (isActiveVisibleTab()) requestImmediateRefresh();
            else pauseAutomatedRefresh();
        };

        window.addEventListener("focus", requestImmediateRefresh);
        window.addEventListener("blur", pauseAutomatedRefresh);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        schedulePoll();

        return () => {
            disposed = true;
            clearPollTimer();
            clearImmediateTimer();
            refreshRequestedAfterCurrent = false;
            cancelInboxRead();
            window.removeEventListener("focus", requestImmediateRefresh);
            window.removeEventListener("blur", pauseAutomatedRefresh);
            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange,
            );
        };
    }, [cancelInboxRead, refreshInbox]);
}
