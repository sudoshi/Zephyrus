import { describe, it, expect } from 'vitest';
import { getUserMenuItems } from '@/Components/Navigation/UserMenu';

describe('getUserMenuItems', () => {
  it('shows Profile and Logout for a normal user, no User Management', () => {
    const labels = getUserMenuItems({}).map((i) => i.label);
    expect(labels).toEqual(['Profile', 'Logout']);
  });

  it('lists the administration pages the account can open, from navigationConfig', () => {
    const labels = getUserMenuItems({
      can: {
        view_administration: true, view_identity: true, view_user_audit: true,
        view_access_reviews: true, view_cockpit_policy: true, view_system_health: true, view_authorization: true,
      },
    }).map((i) => i.label);
    expect(labels).toEqual([
      'Profile',
      'Administration Overview',
      'User Audit',
      'Access Reviews',
      'System Health',
      'Roles & Capabilities',
      'User Management',
      'Cockpit Thresholds',
      'Authentication Providers',
      'Logout',
    ]);
  });

  it('does not offer identity or policy pages to an administrator without those duties', () => {
    const labels = getUserMenuItems({ can: { view_administration: true } }).map((i) => i.label);
    expect(labels).toEqual(['Profile', 'Administration Overview', 'Logout']);
  });

  it('supports delegated administration and audit capabilities', () => {
    const labels = getUserMenuItems({
      can: { view_administration: true, view_user_audit: true, view_access_reviews: true },
    }).map((i) => i.label);

    expect(labels).toEqual(['Profile', 'Administration Overview', 'User Audit', 'Access Reviews', 'Logout']);
  });

  it('shows Enterprise Setup only from its server capability', () => {
    const labels = getUserMenuItems({
      can: { view_enterprise_setup: true },
    }).map((i) => i.label);
    expect(labels).toEqual(['Profile', 'Enterprise Setup', 'Logout']);
  });

  it('marks Logout as an action, not a link', () => {
    const logout = getUserMenuItems({}).find((i) => i.label === 'Logout')!;
    expect(logout.action).toBe('logout');
    expect(logout.href).toBeUndefined();
  });
});
