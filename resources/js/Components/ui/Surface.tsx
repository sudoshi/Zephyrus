// resources/js/Components/ui/Surface.tsx
//
// THE single surface primitive for Zephyrus. Every card and panel resolves to
// this so there is exactly one definition of depth.
//
//   raised (default)  something you act on, or a group of related content
//   inset             an input, a track or a data well
//   flat              a region inside a raised panel that needs an edge only
//
// A shadow never carries meaning alone: every elevation has a border.
// `interactive` upgrades that border to the 3:1 control edge and adds hover
// lift; use it when the whole surface is a button or link. Do not nest one
// raised surface directly inside another: step the inner one to `inset` or
// `flat`.
//
// Consumers (do not re-implement this treatment elsewhere):
//   - Components/Dashboard/Card.jsx        (Card root)
//   - Components/CommandCenter/Panel.tsx   (re-exports Surface as Panel)
//   - Components/ui/Panel.jsx              (title/header convenience wrapper)
//   - Components/ui/MetricCard.jsx         (compact metric tile)
import { forwardRef, type HTMLAttributes } from 'react';

export type SurfaceElevation = 'raised' | 'inset' | 'flat';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  elevation?: SurfaceElevation;
  interactive?: boolean;
}

const ELEVATION: Record<SurfaceElevation, string> = {
  raised: 'bg-healthcare-surface dark:bg-healthcare-surface-dark shadow-raised',
  inset: 'bg-healthcare-well dark:bg-healthcare-well-dark shadow-inset',
  flat: 'bg-healthcare-surface dark:bg-healthcare-surface-dark',
};

const EDGE = 'border border-healthcare-border dark:border-healthcare-border-dark';
const INTERACTIVE_EDGE =
  'border border-healthcare-border-control dark:border-healthcare-border-control-dark ' +
  'cursor-pointer transition-shadow duration-150 hover:shadow-raised-hover';

export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(
  function Surface({ elevation = 'raised', interactive = false, className = '', children, ...rest }, ref) {
    return (
      <div
        ref={ref}
        {...rest}
        data-elevation={elevation}
        className={[
          'relative rounded-xl overflow-hidden',
          ELEVATION[elevation],
          interactive ? INTERACTIVE_EDGE : EDGE,
          'forced-colors:border-[CanvasText]',
          className,
        ].join(' ')}
      >
        {children}
      </div>
    );
  },
);
