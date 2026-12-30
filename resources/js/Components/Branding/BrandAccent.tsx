import { useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import type { PageProps } from '@/types';
import { isHexColor } from './branding';

/**
 * Publishes the hospital's accent to CSS. It sets two custom properties that
 * the theme tokens read for --brand-accent, and nothing else: the brand never
 * reaches status colours, charts, buttons, focus, text or surfaces.
 */
export function BrandAccent() {
  const { branding } = usePage<PageProps>().props;
  const applies = branding?.accent.applies === true;
  const dark = applies && isHexColor(branding?.accent.dark) ? branding.accent.dark : null;
  const light = applies && isHexColor(branding?.accent.light) ? branding.accent.light : null;

  useEffect(() => {
    const root = document.documentElement;
    const set = (name: string, value: string | null) => {
      if (value === null) {
        root.style.removeProperty(name);
      } else {
        root.style.setProperty(name, value);
      }
    };

    set('--brand-accent-dark', dark);
    set('--brand-accent-light', light);
  }, [dark, light]);

  return null;
}
