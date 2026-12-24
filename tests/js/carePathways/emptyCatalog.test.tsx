import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

vi.mock('@inertiajs/react', () => ({ Head: () => null, Link: () => null, usePage: () => ({ props: {} }) }));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => children }));

import Index from '@/Pages/CarePathways/Catalog/Index';

it('says that no catalog is imported', () => {
  render(<Index initialSummary={null} initialPathways={null} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Care Pathways Catalog' })).toBeVisible();
  expect(screen.getByText(/No pathway catalog has been imported/)).toBeVisible();
});
