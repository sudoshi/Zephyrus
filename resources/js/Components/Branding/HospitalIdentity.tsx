import { usePage } from '@inertiajs/react';
import type { PageProps } from '@/types';
import { logoFor } from './branding';

/**
 * The hospital's logo (or its name when no logo is set) in the top-bar logo
 * area. Renders nothing for the default Zephyrus identity. The box is fixed,
 * so a very wide logo scales down instead of pushing the navigation.
 */
export function HospitalIdentity({ isDarkMode }: { isDarkMode: boolean }) {
  const { branding } = usePage<PageProps>().props;
  if (!branding || branding.isDefault) {
    return null;
  }

  const logo = logoFor(branding.logos, isDarkMode ? 'dark' : 'light');
  if (logo === null && !branding.displayName) {
    return null;
  }

  return (
    <div className="hidden min-w-0 flex-shrink items-center gap-3 md:flex">
      <span aria-hidden="true" className="h-6 w-px bg-healthcare-border dark:bg-healthcare-border-dark" />
      {logo !== null ? (
        <img
          src={logo}
          alt={branding.displayName ?? 'Hospital logo'}
          className="h-7 w-auto max-w-[180px] object-contain object-left"
        />
      ) : (
        <span className="max-w-[220px] truncate text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          {branding.displayName}
        </span>
      )}
    </div>
  );
}
