import { usePage } from '@inertiajs/react';
import type { PageProps } from '@/types';
import { BrandAccent } from './BrandAccent';
import { logoFor } from './branding';

/**
 * The hospital's logo or name above the sign-in form, so staff can see whose
 * Zephyrus this is. The sign-in pages are dark only, so the dark-theme logo is
 * used. Renders nothing for the default Zephyrus identity.
 */
export function SignInIdentity() {
  const { branding } = usePage<PageProps>().props;
  if (!branding || branding.isDefault) {
    return null;
  }

  const logo = logoFor(branding.logos, 'dark');
  if (logo === null && !branding.displayName) {
    return null;
  }

  return (
    <>
      <BrandAccent />
      <div className="za-hospital">
        {logo !== null ? (
          <img src={logo} alt={branding.displayName ?? 'Hospital logo'} />
        ) : (
          <span>{branding.displayName}</span>
        )}
      </div>
    </>
  );
}
