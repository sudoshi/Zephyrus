// resources/js/Components/cockpit/CockpitOverview.tsx
//
// The A0 Glance surface (Zephyrus 2.0 P2): one screen assembling the cockpit
// grammar — CommandBar, AlertTicker, CensusStrip, the 8-domain panel grid,
// the OKR scorecard, and the status legend. Pure presentation: everything
// arrives parsed (cockpitSnapshotSectionsSchema) from the page.
//
// Role behavior preserves the pre-2.0 HeroWall↔OKR swap: the executive
// persona reads Outcomes-first (OKR scorecard above the domain grid); command
// reads operations-first. Same information either way — arrangement, not
// content, changes (PRODUCT.md: density with clarity).
import type { ReactNode } from 'react';
import type { CockpitAlert, CockpitAttentionItem, CockpitDrillDomain, CockpitSnapshotSections } from '@/types/cockpit';
import type { CommandRole } from '@/stores/commandCenterStore';
import { statusLevels } from '@/types/commandCenter';
import { statusStyle } from './statusStyle';
import { CommandBar } from './CommandBar';
import { AlertTicker } from './AlertTicker';
import { AttentionList } from './AttentionList';
import { CensusStrip } from './CensusStrip';
import { DomainGrid } from './DomainGrid';
import { OkrScorecard } from './OkrScorecard';

interface CockpitOverviewProps {
  sections: CockpitSnapshotSections;
  role: CommandRole;
  updatedLabel: string | null;
  refreshing: boolean;
  aging: boolean;
  stale: boolean;
  onRefresh?: () => void;
  /** D2: held drill state — P3 opens the matching DrillModal from this. */
  activeDrill: CockpitDrillDomain | null;
  onDrillChange?: (domain: CockpitDrillDomain | null) => void;
  /** Static kiosk presentation: preserve live data, remove every control. */
  wall?: boolean;
  /** P6 WS-4: ticker → EddyDock hand-off (wired by the page when Eddy is on). */
  onAlertEngage?: (alert: CockpitAlert) => void;
  /** P6 WS-5: CommandBar affordance for the in-cockpit action inbox. */
  onOpenInbox?: () => void;
  inboxCount?: number;
  /** P6 WS-5: executive-role brief panel, slotted below the OKR scorecard. */
  briefPanel?: ReactNode;
  /** Hands an attention item to Eddy to draft its catalog action. */
  onAttentionDraft?: (item: CockpitAttentionItem) => void;
  /** Pending decisions, shown beside the action list at the desk. */
  decisionsPanel?: ReactNode;
}

function Legend({ asOf }: { asOf: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
      {statusLevels.map((level) => {
        const s = statusStyle(level);
        return (
          <span key={level} className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="leading-none" style={{ color: s.color }}>{s.glyph}</span>
            {s.label}
          </span>
        );
      })}
      <span className="inline-flex items-center gap-1">
        <span className="rounded border border-healthcare-border dark:border-healthcare-border-dark px-1 py-px font-medium uppercase tracking-wide">
          demo
        </span>
        seeded demonstration data
      </span>
      <span className="ml-auto tabular-nums">As of {new Date(asOf).toLocaleTimeString([], { hour12: false })}</span>
    </div>
  );
}

export function CockpitOverview({
  sections,
  role,
  updatedLabel,
  refreshing,
  aging,
  stale,
  onRefresh,
  activeDrill,
  onDrillChange,
  wall = false,
  onAlertEngage,
  onOpenInbox,
  inboxCount,
  briefPanel,
  onAttentionDraft,
  decisionsPanel,
}: CockpitOverviewProps) {
  const okrsFirst = role === 'executive';
  const deskDrill = wall ? undefined : onDrillChange;
  const scorecard = <OkrScorecard okrs={sections.okrs} onDrill={deskDrill} />;
  const grid = <DomainGrid domains={sections.domains} onDrill={deskDrill} />;

  return (
    <div
      className={wall ? 'flex flex-col gap-3' : 'z-overview flex flex-col gap-3'}
      data-testid="cockpit-overview"
      data-display={wall ? 'wall' : undefined}
      data-drill={!wall ? activeDrill ?? undefined : undefined}
    >
      <CommandBar
        facility={sections.facility}
        capacityStatus={sections.capacityStatus}
        updatedLabel={updatedLabel}
        refreshing={refreshing}
        aging={aging}
        stale={stale}
        onRefresh={wall ? undefined : onRefresh}
        onOpenInbox={wall ? undefined : onOpenInbox}
        inboxCount={wall ? undefined : inboxCount}
      />

      {/* The loud stale banner now lives app-chrome-wide (StaleDataBanner in
          CommandCenter) so it fires at every scope, not just the house overview.
          CommandBar still carries the subtle aging/stale cue for this surface. */}

      {sections.attention !== undefined ? (
        // What needs action, why, who owns it and the next step come first.
        <div className={!wall && decisionsPanel ? 'grid items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : undefined}>
          <AttentionList
            items={sections.attention}
            wall={wall}
            onDrill={deskDrill}
            onDraft={wall ? undefined : onAttentionDraft}
          />
          {!wall && decisionsPanel}
        </div>
      ) : (
        // A snapshot stored before the attention section existed.
        <AlertTicker alerts={sections.alerts} onEngage={wall ? undefined : onAlertEngage} />
      )}
      <CensusStrip census={sections.census} />

      {okrsFirst ? scorecard : grid}
      {/* P6 WS-5: the executive persona reads the narrative brief right after
          its Outcomes scorecard; other roles never mount the panel. */}
      {okrsFirst && !wall && briefPanel}
      {okrsFirst ? grid : scorecard}

      <Legend asOf={sections.asOf} />
    </div>
  );
}
