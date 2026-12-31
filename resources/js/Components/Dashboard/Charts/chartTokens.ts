// Design-token colours for canvas charts. A canvas cannot read Tailwind
// classes or CSS variables, so the token values from tailwind.config.js are
// repeated here, one set per theme. Keep the two files in step.
export type ChartTokenName =
  | 'text-primary' | 'text-secondary' | 'border' | 'background' | 'surface'
  | 'primary' | 'info' | 'success' | 'warning' | 'critical';

const LIGHT: Record<ChartTokenName, string> = {
  'text-primary': '#101d2e', 'text-secondary': '#354c66', border: '#ccd3db', background: '#ffffff', surface: '#f2f5f9',
  primary: '#006397', info: '#005683', success: '#00583f', warning: '#774100', critical: '#a50f39',
};

const DARK: Record<ChartTokenName, string> = {
  'text-primary': '#eaf2fb', 'text-secondary': '#b3c6db', border: '#2b3746', background: '#1a2535', surface: '#111822',
  primary: '#38bdf8', info: '#54c9ff', success: '#2ee6a6', warning: '#f5b041', critical: '#ff8295',
};

export function chartToken(name: ChartTokenName, isDark: boolean): string {
  return (isDark ? DARK : LIGHT)[name];
}

const TOKEN_REFERENCE = /^rgba?\(var\(--color-healthcare-([a-z-]+)\)(?:,\s*([\d.]+))?\)$/;

/**
 * Resolve a colour a page passed as `rgb(var(--color-healthcare-info))`.
 * Those variables are not defined, and a canvas paints an unknown colour
 * black. Anything else is returned unchanged.
 */
export function resolveChartColor<T>(value: T, isDark: boolean): T | string {
  if (typeof value !== 'string') return value;
  const match = TOKEN_REFERENCE.exec(value.trim());
  if (!match) return value;
  const palette = isDark ? DARK : LIGHT;
  const hex = palette[match[1] as ChartTokenName];
  if (!hex) return value;
  if (match[2] === undefined) return hex;
  const alpha = Math.round(Math.min(1, Math.max(0, Number(match[2]))) * 255).toString(16).padStart(2, '0');
  return `${hex}${alpha}`;
}
