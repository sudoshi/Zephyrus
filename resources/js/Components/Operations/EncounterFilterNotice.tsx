import { Link } from '@inertiajs/react';

/** Says that a link narrowed this list to one encounter, and how to widen it. */
export function EncounterFilterNotice({
  encounterId,
  found,
  missing,
  allHref,
}: {
  encounterId?: number | null;
  found: boolean;
  /** What the encounter is absent from, e.g. "the active inpatient list". */
  missing: string;
  allHref: string;
}) {
  if (!encounterId) return null;

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-healthcare-info/30 bg-healthcare-info/5 px-3 py-2 text-sm dark:border-healthcare-info/30 dark:bg-healthcare-info/10">
      <span>{found ? `Showing encounter ${encounterId} only.` : `Encounter ${encounterId} is not on ${missing}.`}</span>
      <Link href={allHref} className="font-medium text-healthcare-primary underline underline-offset-2 dark:text-healthcare-primary-dark">
        Show all encounters
      </Link>
    </div>
  );
}
