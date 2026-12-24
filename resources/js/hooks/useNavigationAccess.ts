import { usePage } from '@inertiajs/react';
import { navigationAccess, type NavigationAccess } from '@/config/navigationConfig';
import { useDutyStore } from '@/stores/dutyStore';
import type { PageProps } from '@/types';

/** Navigation access for the signed-in account, ranked by the duty it chose. */
export function useNavigationAccess(): NavigationAccess {
  const { props } = usePage<PageProps>();
  const { userId, role } = useDutyStore();
  const access = navigationAccess(props);

  return userId !== null && userId === props.auth?.user?.id ? { ...access, duty: role } : access;
}
