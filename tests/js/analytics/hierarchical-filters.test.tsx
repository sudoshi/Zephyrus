import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import HierarchicalFilters from '@/Components/Analytics/shared/HierarchicalFilters';

const locations = [{ id: 'or-1', name: 'Main OR', hospitalId: 'marh' }];

const renderFilters = () => {
  const onFilterChange = vi.fn();
  render(
    <HierarchicalFilters
      locations={locations}
      services={['Orthopedics']}
      providers={[{ id: 'p1', name: 'Surgeon One', specialty: 'Orthopedics' }]}
      onFilterChange={onFilterChange}
    />,
  );
  return onFilterChange;
};

describe('HierarchicalFilters', () => {
  it('names every control', () => {
    renderFilters();

    for (const name of ['Hospital', 'OR Location', 'Specialty', 'Surgeon']) {
      expect(screen.getByRole('combobox', { name })).toBeInTheDocument();
    }
    const toggle = screen.getByRole('button', { name: 'Show filters' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('offers no date range, because no dashboard reads one', () => {
    const onFilterChange = renderFilters();

    expect(screen.queryByText(/date range|comparative period/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2024/)).not.toBeInTheDocument();
    expect(onFilterChange).toHaveBeenLastCalledWith({
      selectedHospital: '',
      selectedLocation: '',
      selectedSpecialty: '',
      selectedSurgeon: '',
    });
  });

  it('removes a named filter and the choices under it', () => {
    const onFilterChange = renderFilters();

    fireEvent.change(screen.getByRole('combobox', { name: 'Hospital' }), { target: { value: 'marh' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'OR Location' }), { target: { value: 'or-1' } });
    expect(onFilterChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ selectedHospital: 'marh', selectedLocation: 'or-1' }),
    );

    fireEvent.click(screen.getByRole('button', { name: /remove hospital filter/i }));
    expect(onFilterChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ selectedHospital: '', selectedLocation: '' }),
    );
  });
});
