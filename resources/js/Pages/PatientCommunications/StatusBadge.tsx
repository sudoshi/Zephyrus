import type { CommunicationWorkItem } from "@/Pages/PatientCommunications/communicationModel";
import { Clock3, Inbox, ShieldAlert, UserCheck } from "lucide-react";

export function StatusBadge({ item }: { item: CommunicationWorkItem }) {
    if (item.is_escalation_due || item.ownership_state === "escalated") {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-healthcare-critical/10 px-2 py-1 text-xs font-semibold text-healthcare-critical dark:bg-healthcare-critical-dark/20 dark:text-healthcare-critical-dark">
                <ShieldAlert className="size-3.5" aria-hidden="true" />{" "}
                Escalated
            </span>
        );
    }
    if (item.is_response_due) {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-healthcare-warning/10 px-2 py-1 text-xs font-semibold text-healthcare-warning dark:bg-healthcare-warning-dark/20 dark:text-healthcare-warning-dark">
                <Clock3 className="size-3.5" aria-hidden="true" /> Response due
            </span>
        );
    }
    if (item.assigned_to_me) {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-healthcare-primary/10 px-2 py-1 text-xs font-semibold text-healthcare-primary dark:bg-healthcare-primary-dark/20 dark:text-healthcare-primary-dark">
                <UserCheck className="size-3.5" aria-hidden="true" /> Assigned
                to me
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-healthcare-background px-2 py-1 text-xs font-semibold text-healthcare-text-secondary dark:bg-white/5 dark:text-healthcare-text-secondary-dark">
            <Inbox className="size-3.5" aria-hidden="true" /> Team queue
        </span>
    );
}
