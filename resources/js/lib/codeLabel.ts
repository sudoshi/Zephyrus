// Clinical abbreviations that stay upper-case when a stored code is shown as a label.
const ABBREVIATIONS = new Set(['adc', 'bud', 'ct', 'ed', 'icu', 'ir', 'iv', 'mri', 'mtp', 'or', 'pacu', 'rtdc', 'stat', 'tat']);

/**
 * A stored code ("first_dose", "or_gate", "stat") as a reader-facing label
 * ("First dose", "OR gate", "STAT"). Codes are filter values and URL
 * parameters; this changes only how they are shown.
 */
export function codeLabel(value: string | null | undefined, unavailable = 'Not recorded'): string {
  if (value === null || value === undefined || value.trim() === '') return unavailable;
  const text = value
    .trim()
    .split(/[_\s-]+/)
    .map((word) => (ABBREVIATIONS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
