/**
 * Format a calendar date (YYYY-MM-DD) without shifting it across time zones.
 * `new Date('2026-12-20')` is UTC midnight, which reads as Dec 19 in the US.
 */
export function formatOperatingDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}
