import { formatOperatingDay } from '@/features/operations/operatingDay';

export const NOT_RECORDED = 'Not recorded';

export const CYCLE_STATUS = {
  planned: 'Planned',
  active: 'Active',
  completed: 'Completed',
  abandoned: 'Abandoned',
};

/** A saved target is a calendar day, so it must not move with the viewer's time zone. */
export const formatDay = (day) => (day ? formatOperatingDay(day) : NOT_RECORDED);

export const formatMoment = (iso) => (iso
  ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  : NOT_RECORDED);

/**
 * Address of the PDSA form with a draft to review; following it saves nothing.
 * Addresses reach browser history and server logs, so never pass a barrier's free
 * text, which can describe a patient.
 */
export function pdsaDraftHref({ title, objective, rationale, source }) {
  const params = new URLSearchParams();
  Object.entries({ title, objective, rationale, source }).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return `/improvement/pdsa/create?${params}`;
}
