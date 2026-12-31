import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

type Theme = { fontFamily?: string; text: { fontFamily: string; fontSize: number }; axis: { ticks: { text: { fontSize: number; fill: string } } } };
const seen = vi.hoisted(() => ({ theme: null as Theme | null }));
vi.mock('@nivo/bar', () => ({ ResponsiveBar: ({ theme }: { theme: Theme }) => { seen.theme = theme; return null; } }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: () => null }));
vi.mock('@nivo/pie', () => ({ ResponsivePie: () => null }));

import { mergeChartTheme, ResponsiveBar } from '@/Components/ui/charts/nivo';

describe('themed charts', () => {
  it('gives a chart with no theme of its own the app theme', () => {
    render(<ResponsiveBar data={[]} keys={[]} />);
    const theme = seen.theme as Theme;
    expect(theme.text).toMatchObject({ fontFamily: 'inherit', fontSize: 12 });
    expect(theme.axis.ticks.text.fontSize).toBeGreaterThanOrEqual(12);
    expect(theme.axis.ticks.text.fill).toMatch(/^#/);
  });

  it('keeps a chart-specific setting but not small text or retired gray variables', () => {
    const base = { fontSize: 12, axis: { ticks: { text: { fontSize: 12, fill: '#b3c6db' } } } };
    const merged = mergeChartTheme(base, {
      axis: { ticks: { text: { fontSize: 9, fill: 'var(--color-gray-600)' }, line: { strokeWidth: 2 } } },
    });
    expect(merged.axis.ticks.text).toEqual({ fontSize: 12, fill: '#b3c6db' });
    expect(merged.axis.ticks.line).toEqual({ strokeWidth: 2 });
    expect(mergeChartTheme(base, undefined)).toBe(base);
  });
});
