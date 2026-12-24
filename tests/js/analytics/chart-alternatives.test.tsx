import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChart } from '@/Components/ui/charts/BarChart';
import { LineChart } from '@/Components/ui/charts/LineChart';
import { PieChart } from '@/Components/ui/charts/PieChart';

describe('chart text alternatives', () => {
  it('lists bar chart values in a table and says when one is missing', () => {
    render(<BarChart data={[{ name: 'Main OR', used: 72 }, { name: 'Cath Lab', used: null }]} keys={['used']} />);

    const table = screen.getByRole('table');
    expect(within(table).getByRole('row', { name: 'Main OR 72' })).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: 'Cath Lab No data' })).toBeInTheDocument();
  });

  it('names line and pie charts', () => {
    render(
      <>
        <LineChart data={[{ id: 'Used', data: [{ x: 'Mon', y: 1 }] }]} />
        <PieChart data={[{ id: 'ortho', label: 'Orthopedics', value: 12 }]} />
      </>,
    );

    expect(screen.getByRole('img', { name: 'Line chart: Used' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pie chart: Orthopedics 12' })).toBeInTheDocument();
  });
});
