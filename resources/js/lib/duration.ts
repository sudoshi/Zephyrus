export interface RelativeDurationLabels {
  future?: string;
  past?: string;
  unavailable?: string;
}

function finiteNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * A duration measured in seconds. Under a minute it keeps its seconds, because
 * that is all there is to show ("12 sec ago"); from a minute up it follows the
 * operational format and drops them.
 */
export function formatDurationSeconds(
  value: number | null | undefined,
  unavailable = 'N/A',
): string {
  const numeric = finiteNumber(value);
  if (numeric === null) return unavailable;

  const totalSeconds = Math.round(Math.abs(numeric));
  if (totalSeconds < 60) return `${numeric < 0 && totalSeconds > 0 ? '-' : ''}${totalSeconds} sec`;

  return formatDurationMinutes((numeric < 0 ? -totalSeconds : totalSeconds) / 60, unavailable);
}

/**
 * Coarse operational age for alert/handoff surfaces: at most two units, never
 * seconds past a minute, never minutes past a day — "12 days 8 hr" reads at a
 * glance where "308 hr 22 min 15 sec" does not.
 */
export function formatCoarseDurationSeconds(
  value: number | null | undefined,
  unavailable = 'N/A',
): string {
  const numeric = finiteNumber(value);
  if (numeric === null) return unavailable;

  const totalSeconds = Math.round(Math.abs(numeric));
  const sign = numeric < 0 && totalSeconds > 0 ? '-' : '';

  if (totalSeconds < 60) return `${sign}${totalSeconds} sec`;

  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);

  if (days > 0) return `${sign}${days} ${days === 1 ? 'day' : 'days'}${hours > 0 ? ` ${hours} hr` : ''}`;
  if (hours > 0) return `${sign}${hours} hr${minutes > 0 ? ` ${minutes} min` : ''}`;
  return `${sign}${minutes} min`;
}

/** Hours stop being readable past three days; the design rule caps them there. */
const MAX_HOURS_SHOWN = 72;

/**
 * The one duration format for operational screens (DESIGN.md): whole minutes,
 * `45 min`, `6 hr 10 min`, `12 days`. Never seconds, never hours past 72. A
 * measured duration under half a minute reads `<1 min` so it is not mistaken
 * for zero.
 */
export function formatDurationMinutes(
  value: number | null | undefined,
  unavailable = 'N/A',
): string {
  const numeric = finiteNumber(value);
  if (numeric === null) return unavailable;

  const totalMinutes = Math.round(Math.abs(numeric));
  if (totalMinutes === 0) return numeric === 0 ? '0 min' : '<1 min';

  const sign = numeric < 0 ? '-' : '';
  const totalHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (totalHours > MAX_HOURS_SHOWN) {
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    return `${sign}${days} days${hours > 0 ? ` ${hours} hr` : ''}`;
  }
  if (totalHours > 0) return `${sign}${totalHours} hr${minutes > 0 ? ` ${minutes} min` : ''}`;
  return `${sign}${minutes} min`;
}

export function formatDurationHours(
  value: number | null | undefined,
  unavailable = 'N/A',
): string {
  const numeric = finiteNumber(value);

  return numeric === null ? unavailable : formatDurationMinutes(numeric * 60, unavailable);
}

/** Return null when a unit is not an elapsed-time unit. */
export function formatDurationForUnit(
  value: number | null | undefined,
  unit: string | null | undefined,
  unavailable = 'N/A',
): string | null {
  const normalized = unit?.trim().toLowerCase();

  if (['s', 'sec', 'secs', 'second', 'seconds'].includes(normalized ?? '')) {
    return formatDurationSeconds(value, unavailable);
  }
  if (['m', 'min', 'mins', 'minute', 'minutes'].includes(normalized ?? '')) {
    return formatDurationMinutes(value, unavailable);
  }
  if (['h', 'hr', 'hrs', 'hour', 'hours'].includes(normalized ?? '')) {
    return formatDurationHours(value, unavailable);
  }
  return null;
}

export function formatRelativeDurationMinutes(
  value: number | null | undefined,
  labels: RelativeDurationLabels = {},
): string {
  const numeric = finiteNumber(value);
  if (numeric === null) return labels.unavailable ?? 'No target';

  const duration = formatDurationMinutes(Math.abs(numeric));
  const suffix = numeric < 0 ? labels.past ?? 'overdue' : labels.future ?? 'remaining';

  return `${duration} ${suffix}`;
}
