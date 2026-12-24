import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

/** Says that a link narrowed this page, and how to widen it. */
export function LinkFilterNotice({ children, allHref, allLabel }: { children: ReactNode; allHref: string; allLabel: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-healthcare-info/30 bg-healthcare-info/5 px-3 py-2 text-sm dark:border-healthcare-info/30 dark:bg-healthcare-info/10">
      <span>{children}</span>
      <Link href={allHref} className="font-medium text-healthcare-primary underline underline-offset-2 dark:text-healthcare-primary-dark">
        {allLabel}
      </Link>
    </div>
  );
}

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
    <LinkFilterNotice allHref={allHref} allLabel="Show all encounters">
      {found ? `Showing encounter ${encounterId} only.` : `Encounter ${encounterId} is not on ${missing}.`}
    </LinkFilterNotice>
  );
}
