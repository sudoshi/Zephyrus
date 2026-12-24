import {
    contextLabel,
    formatTimestamp,
    isClaimable,
    type CommunicationInbox,
    type QueueFilter,
} from "@/Pages/PatientCommunications/communicationModel";
import { StatusBadge } from "@/Pages/PatientCommunications/StatusBadge";
import { Inbox, Search } from "lucide-react";
import { useMemo, useState } from "react";

interface CommunicationQueueProps {
    inbox: CommunicationInbox;
    loadingInbox: boolean;
    selectedUuid: string | null;
    onSelect: (workItemUuid: string) => void;
}

export function CommunicationQueue({
    inbox,
    loadingInbox,
    selectedUuid,
    onSelect,
}: CommunicationQueueProps) {
    const [query, setQuery] = useState("");
    const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
    const [unitFilter, setUnitFilter] = useState("all");
    const [poolFilter, setPoolFilter] = useState("all");

    const availableUnits = useMemo(
        () =>
            Array.from(
                new Map(
                    inbox.items
                        .filter((item) => item.unit !== null)
                        .map((item) => [
                            String(item.unit!.id),
                            item.unit!.label,
                        ]),
                ).entries(),
            ).sort((left, right) => left[1].localeCompare(right[1])),
        [inbox.items],
    );

    const availablePools = useMemo(
        () =>
            Array.from(
                new Map(
                    inbox.items.map((item) => [
                        item.pool.pool_uuid,
                        item.pool.label,
                    ]),
                ).entries(),
            ).sort((left, right) => left[1].localeCompare(right[1])),
        [inbox.items],
    );

    const filteredItems = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();

        return inbox.items.filter((item) => {
            const matchesFilter =
                queueFilter === "all" ||
                (queueFilter === "escalated" &&
                    (item.is_escalation_due ||
                        item.ownership_state === "escalated")) ||
                (queueFilter === "due" && item.is_response_due) ||
                (queueFilter === "unassigned" && isClaimable(item)) ||
                (queueFilter === "mine" && item.assigned_to_me);
            if (!matchesFilter) return false;
            if (
                unitFilter !== "all" &&
                String(item.unit?.id ?? "") !== unitFilter
            )
                return false;
            if (poolFilter !== "all" && item.pool.pool_uuid !== poolFilter)
                return false;
            if (!needle) return true;

            return [
                item.topic.label,
                item.unit?.label,
                item.pool.label,
                contextLabel(item.patient_context_ref),
            ].some((value) => value?.toLocaleLowerCase().includes(needle));
        });
    }, [inbox.items, poolFilter, query, queueFilter, unitFilter]);

    return (
        <section
            className="overflow-hidden rounded-md border border-healthcare-border bg-healthcare-surface dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
            aria-labelledby="queue-heading"
        >
            <div className="border-b border-healthcare-border p-4 dark:border-healthcare-border-dark">
                <div className="flex items-center justify-between gap-3">
                    <h2
                        id="queue-heading"
                        className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                    >
                        Team inbox
                    </h2>
                    <span className="rounded-full bg-healthcare-background px-2 py-1 text-xs font-semibold text-healthcare-text-secondary dark:bg-white/5 dark:text-healthcare-text-secondary-dark">
                        {inbox.count} open
                    </span>
                </div>
                <label className="relative mt-3 block">
                    <span className="sr-only">
                        Search patient communications
                    </span>
                    <Search
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark"
                        aria-hidden="true"
                    />
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search topic, unit, or team"
                        className="min-h-10 w-full rounded-md border border-healthcare-border bg-healthcare-background py-2 pl-9 pr-3 text-sm text-healthcare-text-primary placeholder:text-healthcare-text-secondary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-white/5 dark:text-healthcare-text-primary-dark dark:placeholder:text-healthcare-text-secondary-dark"
                    />
                </label>
                <label className="mt-3 block text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    Queue view
                    <select
                        value={queueFilter}
                        onChange={(event) =>
                            setQueueFilter(event.target.value as QueueFilter)
                        }
                        className="mt-1 min-h-10 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                    >
                        <option value="all">All open communications</option>
                        <option value="escalated">Escalated</option>
                        <option value="due">Response due</option>
                        <option value="unassigned">Unassigned</option>
                        <option value="mine">Assigned to me</option>
                    </select>
                </label>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Unit
                        <select
                            value={unitFilter}
                            onChange={(event) =>
                                setUnitFilter(event.target.value)
                            }
                            className="mt-1 min-h-10 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                        >
                            <option value="all">All authorized units</option>
                            {availableUnits.map(([id, label]) => (
                                <option key={id} value={id}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Responsible team
                        <select
                            value={poolFilter}
                            onChange={(event) =>
                                setPoolFilter(event.target.value)
                            }
                            className="mt-1 min-h-10 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary focus:border-healthcare-primary focus:ring-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                        >
                            <option value="all">All authorized teams</option>
                            {availablePools.map(([uuid, label]) => (
                                <option key={uuid} value={uuid}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <p className="mt-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    Facility and service-line filters remain unavailable until
                    those governed fields are added to the content-free staff
                    projection.
                </p>
            </div>

            <div
                className="max-h-[31rem] overflow-y-auto"
                aria-busy={loadingInbox}
            >
                {filteredItems.length === 0 && (
                    <div className="p-8 text-center text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        <Inbox
                            className="mx-auto mb-3 size-8 opacity-60"
                            aria-hidden="true"
                        />
                        {inbox.count === 0
                            ? "No open communications are routed to your current teams."
                            : "No communications match these filters."}
                    </div>
                )}
                {filteredItems.map((item) => (
                    <button
                        key={item.work_item_uuid}
                        type="button"
                        onClick={() => onSelect(item.work_item_uuid)}
                        aria-current={
                            selectedUuid === item.work_item_uuid
                                ? "true"
                                : undefined
                        }
                        className={`block w-full border-b border-healthcare-border p-4 text-left transition-colors last:border-b-0 dark:border-healthcare-border-dark ${
                            selectedUuid === item.work_item_uuid
                                ? "bg-healthcare-primary/10 dark:bg-healthcare-primary-dark/15"
                                : "hover:bg-healthcare-background dark:hover:bg-white/5"
                        }`}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <div className="truncate font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                    {item.topic.label}
                                </div>
                                <div className="mt-1 truncate text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                    {contextLabel(item.patient_context_ref)} ·{" "}
                                    {item.unit?.label ?? "Unit unavailable"}
                                </div>
                            </div>
                            <StatusBadge item={item} />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            <span className="truncate">{item.pool.label}</span>
                            <time dateTime={item.last_message_at ?? undefined}>
                                {formatTimestamp(item.last_message_at)}
                            </time>
                        </div>
                    </button>
                ))}
            </div>
        </section>
    );
}
