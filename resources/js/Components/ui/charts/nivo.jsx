import React from 'react';
import { ResponsiveBar as NivoBar } from '@nivo/bar';
import { ResponsiveLine as NivoLine } from '@nivo/line';
import { ResponsivePie as NivoPie } from '@nivo/pie';
import { useNivoTheme } from '../NivoThemeProvider';

/** Smallest chart text allowed: the same floor as `text-xs`. */
const MIN_FONT_SIZE = 12;

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Lay a chart's own theme over the app theme. Two things never win over the
 * app theme: text below the type floor, and the retired gray palette variables
 * (unreadable on the dark canvas).
 */
export function mergeChartTheme(base, override) {
  if (!isPlainObject(override)) return base;

  const merged = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (isPlainObject(value)) {
      merged[key] = mergeChartTheme(isPlainObject(base?.[key]) ? base[key] : {}, value);
    } else if (key === 'fontSize' && typeof value === 'number' && value < MIN_FONT_SIZE) {
      merged[key] = MIN_FONT_SIZE;
    } else if (typeof value === 'string' && value.includes('var(--color-gray-') && base?.[key] !== undefined) {
      merged[key] = base[key];
    } else {
      merged[key] = value;
    }
  }

  return merged;
}

/**
 * Nivo applies only the `theme` prop, so an unthemed chart falls back to the
 * library defaults (11px, a generic font, dark-gray text). These exports give
 * every chart the app theme; import charts from here, not from `@nivo/*`.
 */
function themed(Chart, name) {
  function ThemedChart({ theme, ...props }) {
    const base = useNivoTheme();
    return <Chart {...props} theme={mergeChartTheme(base, theme)} />;
  }
  ThemedChart.displayName = `Themed${name}`;

  return ThemedChart;
}

export const ResponsiveBar = themed(NivoBar, 'ResponsiveBar');
export const ResponsiveLine = themed(NivoLine, 'ResponsiveLine');
export const ResponsivePie = themed(NivoPie, 'ResponsivePie');
