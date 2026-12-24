/** A positive id carried by a link such as ?encounterId=42, or null. */
export function linkedId(name: string): number | null {
  const value = Number(new URLSearchParams(window.location.search).get(name));
  return Number.isInteger(value) && value > 0 ? value : null;
}
