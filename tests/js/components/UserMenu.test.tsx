import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getUserMenuItems, UserMenu } from '@/Components/Navigation/UserMenu';
import { priorityTasks } from '@/config/navigationConfig';
import { useNavigationAccess } from '@/hooks/useNavigationAccess';
import { useDutyStore } from '@/stores/dutyStore';

const page = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock('@inertiajs/react', () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
  router: { post: vi.fn() },
  usePage: () => page,
}));
vi.mock('@/Components/UserAvatar', () => ({ default: () => null }));

const signIn = (id: number, effective_roles: string[]) => {
  page.props = { auth: { user: { id }, effective_roles } };
};

function Menu() {
  const access = useNavigationAccess();
  return <><UserMenu access={access} /><p data-testid="tasks">{priorityTasks(access).map(({ label }) => label).join(', ')}</p></>;
}

describe('duty switching', () => {
  beforeEach(() => useDutyStore.getState().clear());

  const choose = (name: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'User menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name }));
  };

  it('narrows the suggested tasks to one duty and back, without hiding anything', () => {
    signIn(7, ['charge_nurse', 'or_nurse']);
    render(<Menu />);
    expect(screen.getByTestId('tasks')).toHaveTextContent('Bed Tracking, Room Status');

    choose(/^OR nurse/);
    expect(screen.getByTestId('tasks')).toHaveTextContent(/^Room Status$/);

    choose(/^All my duties/);
    expect(screen.getByTestId('tasks')).toHaveTextContent('Bed Tracking, Room Status');
  });

  it('is not offered when every duty starts with the same task', () => {
    signIn(7, ['bed_manager', 'house_supervisor', 'user']);
    render(<Menu />);
    fireEvent.click(screen.getByRole('button', { name: 'User menu' }));
    expect(screen.queryByRole('group', { name: 'Working as' })).not.toBeInTheDocument();
  });

  it('ignores a duty the account lost, and one chosen by another account', () => {
    useDutyStore.getState().setDuty(7, 'or_nurse');
    signIn(7, ['charge_nurse', 'ed_nurse']);
    const { unmount } = render(<Menu />);
    expect(screen.getByTestId('tasks')).toHaveTextContent('Bed Tracking, Triage');
    unmount();

    signIn(8, ['charge_nurse', 'or_nurse']);
    render(<Menu />);
    expect(screen.getByTestId('tasks')).toHaveTextContent('Bed Tracking, Room Status');
  });
});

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
    expect(labels).toEqual(['Profile', 'Enterprise Setup', 'Hospital Branding', 'Logout']);
  });

  it('marks Logout as an action, not a link', () => {
    const logout = getUserMenuItems({}).find((i) => i.label === 'Logout')!;
    expect(logout.action).toBe('logout');
    expect(logout.href).toBeUndefined();
  });
});
