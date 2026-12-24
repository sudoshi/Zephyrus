import { AlertTriangle, CheckCircle2, OctagonAlert, type LucideIcon } from 'lucide-react';

export interface FigureBand {
  tone: 'success' | 'warning' | 'critical';
  label: string;
}

interface BandedFigureProps {
  value: string;
  band: FigureBand | null;
  recorded?: boolean;
  size?: 'text-lg' | 'text-2xl';
  align?: 'start' | 'end';
}

const icons: Record<FigureBand['tone'], { Icon: LucideIcon; color: string }> = {
  success: { Icon: CheckCircle2, color: 'text-healthcare-success dark:text-healthcare-success-dark' },
  warning: { Icon: AlertTriangle, color: 'text-healthcare-warning dark:text-healthcare-warning-dark' },
  critical: { Icon: OctagonAlert, color: 'text-healthcare-critical dark:text-healthcare-critical-dark' },
};

/**
 * Amber and green text fall below 4.5:1 on light surfaces, so the figure and
 * its band stay in text colors and only the decorative icon carries the status color.
 */
export function BandedFigure({ value, band, recorded = true, size = 'text-lg', align = 'start' }: BandedFigureProps) {
  const status = band ? icons[band.tone] : null;

  return (
    <>
      <div
        className={`${size} font-semibold tabular-nums ${
          recorded
            ? 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
            : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
        }`}
      >
        {value}
      </div>
      {band && status ? (
        <div
          className={`flex items-center gap-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark ${
            align === 'end' ? 'justify-end' : ''
          }`}
        >
          <status.Icon aria-hidden="true" className={`h-3 w-3 shrink-0 ${status.color}`} />
          <span>{band.label}</span>
        </div>
      ) : null}
    </>
  );
}
