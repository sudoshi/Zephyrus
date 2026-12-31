import { describe, expect, it } from 'vitest';
import { chartToken, resolveChartColor } from '@/Components/Dashboard/Charts/chartTokens';

describe('chart tokens for canvas charts', () => {
  it('resolves a token reference to the colour for the theme', () => {
    expect(resolveChartColor('rgb(var(--color-healthcare-primary))', true)).toBe('#38bdf8');
    expect(resolveChartColor('rgb(var(--color-healthcare-primary))', false)).toBe('#006397');
  });

  it('keeps an alpha channel', () => {
    expect(resolveChartColor('rgba(var(--color-healthcare-border), 0.5)', true)).toBe('#2b374680');
  });

  it('leaves real colours, unknown tokens and non-strings alone', () => {
    expect(resolveChartColor('#F59E0B', true)).toBe('#F59E0B');
    expect(resolveChartColor('rgb(var(--color-healthcare-nope))', true)).toBe('rgb(var(--color-healthcare-nope))');
    expect(resolveChartColor(undefined, true)).toBeUndefined();
  });

  it('gives axis text a readable colour in both themes', () => {
    expect(chartToken('text-secondary', true)).toBe('#b3c6db');
    expect(chartToken('text-secondary', false)).toBe('#354c66');
  });
});
