/** Hospital branding as shared with every page by HandleInertiaRequests. */
export interface Branding {
  isDefault: boolean;
  displayName: string | null;
  brandColor: string | null;
  secondaryColor: string | null;
  accent: { dark: string; light: string; applies: boolean };
  logos: { light: string | null; dark: string | null; mark: string | null };
}

export type BrandTheme = 'dark' | 'light';

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value);
}

/**
 * The logo to show on a theme. A hospital may upload only one variant, so the
 * other variant and then the compact mark stand in.
 */
export function logoFor(logos: Branding['logos'], theme: BrandTheme): string | null {
  return theme === 'dark'
    ? logos.dark ?? logos.light ?? logos.mark
    : logos.light ?? logos.dark ?? logos.mark;
}
