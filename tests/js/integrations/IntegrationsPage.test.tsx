import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import IntegrationsIndex from '@/Pages/Integrations/Index';
import { integrationControlPlaneSchema } from '@/features/integrations/api';
import * as hooks from '@/features/integrations/hooks';
import { schemaSample } from '../support/schemaSample';

const page = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
const replace = vi.hoisted(() => vi.fn());
vi.mock('@inertiajs/react', () => ({ Head: () => null, router: { replace }, usePage: () => page }));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/Components/Admin/AdminScopeSelector', () => ({ default: () => null }));
vi.mock('@/features/integrations/hooks');

const idle = () => ({ data: undefined, isLoading: false, isError: false, isPending: false, mutate: vi.fn(), mutateAsync: vi.fn(), reset: vi.fn(), refetch: vi.fn() });

function open(tab: string, can: Record<string, boolean>, status = 'pending') {
  page.props = {
    auth: { user: { id: 99 }, can },
    adminScope: { current: { organization: { id: 1 }, facility: { id: 1 }, source: { id: 1 } } },
  };
  window.history.replaceState({}, '', `/admin/integrations?tab=${tab}`);
  vi.mocked(hooks.useIntegrationControlPlane).mockReturnValue({
    ...idle(), isFetching: false,
    data: schemaSample(integrationControlPlaneSchema, { status, actionType: 'activate_production_source' }),
  } as never);
  return render(<IntegrationsIndex />);
}

describe('Integrations page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.values(hooks).forEach((hook) => vi.mocked(hook as () => unknown).mockReturnValue(idle()));
  });

  it('opens the tab named in the address and keeps the address in step', () => {
    open('audit', {});
    expect(screen.getByRole('tab', { name: 'Audit' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Mappings' }));
    expect(replace).toHaveBeenCalledWith(expect.objectContaining({ url: '/admin/integrations?tab=mappings' }));
  });

  it.each(['overview', 'observability', 'sources', 'fhir', 'hl7', 'applications', 'mappings', 'runs', 'dead-letters', 'outbound', 'credentials', 'audit'])(
    'renders the %s tab from a complete payload',
    (tab) => {
      open(tab, { manage_integrations: true, operate_integrations: true, approve_integration_changes: true });
      expect(screen.getByRole('tabpanel')).not.toBeEmptyDOMElement();
    },
  );

  it('gives a read-only auditor the ledger without a decision or an execution', () => {
    const { unmount } = open('audit', {});
    expect(screen.getByRole('heading', { name: 'Governed Change Ledger' })).toBeInTheDocument();
    expect(screen.getByText(/capability required to decide/)).toBeInTheDocument();
    unmount();

    open('audit', {}, 'approved');
    expect(screen.queryByRole('button', { name: /execute/i })).not.toBeInTheDocument();
    expect(screen.getByText('Approved, not executed')).toBeInTheDocument();
  });

  it('separates approving a change from executing it', () => {
    const { unmount } = open('audit', { approve_integration_changes: true }, 'approved');
    expect(screen.queryByRole('button', { name: /execute/i })).not.toBeInTheDocument();
    unmount();

    open('audit', { manage_integrations: true }, 'approved');
    expect(screen.getByRole('button', { name: 'Execute approved change' })).toBeInTheDocument();
  });

  it('reports an unavailable control plane instead of an empty one', () => {
    vi.mocked(hooks.useIntegrationControlPlane).mockReturnValue({ ...idle(), isError: true, isFetching: false } as never);
    render(<IntegrationsIndex />);
    expect(screen.getByRole('alert')).toHaveTextContent('Integration status is unavailable.');
  });
});
