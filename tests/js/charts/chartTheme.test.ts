import { describe, expect, it } from 'vitest';
import getChartTheme from '@/utils/chartTheme';

describe('perioperative chart theme', () => {
  it('uses dark text on the light theme and light text on the dark theme', () => {
    const light = getChartTheme(false) as { axis: { ticks: { text: { fill: string; fontSize: number } } } };
    const dark = getChartTheme(true) as typeof light;

    expect(light.axis.ticks.text.fill).not.toBe(dark.axis.ticks.text.fill);
    expect(light.axis.ticks.text.fill.toLowerCase()).not.toBe('#ffffff');
    expect(light.axis.ticks.text.fontSize).toBeGreaterThanOrEqual(12);
  });
});
