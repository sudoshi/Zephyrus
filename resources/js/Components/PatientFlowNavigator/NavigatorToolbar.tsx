import React from 'react';
import { Bookmark, Bot, Grid3x3, Home, Link2, Pause, Play, Radio, ScanSearch } from 'lucide-react';
import type {
  OccupancySummary,
  PatientFlowAmbient,
  PatientFlowFilters,
  PatientFlowSummary,
  PatientLayerState,
} from '@/features/patientFlowNavigator/types';
import type { RunStatus } from '@/features/virtualRounds/types';
// One label map for run states — the 4D HUD and the Rounds board must never
// word the same status differently.
import { RUN_STATUS_LABEL } from '@/Components/VirtualRounds/format';
import { formatDurationMinutes } from '@/lib/duration';

export interface RoundsHudModel {
  status: RunStatus;
  scopeLabel: string | null;
  total: number;
  rounded: number;
  awaitingInput: number;
}

export interface NavigatorMetrics {
  active: number;
  events: number;
  occupiedLocations: number;
}

/**
 * Task mode (E6, WN-6): progressive disclosure of the ballooned control
 * surface. Monitor is the resting at-a-glance set; Investigate adds the
 * replay/search/bookmark kit; Rounds foregrounds the walk and hides the
 * census-analysis rollup. Default Monitor = the old layout minus the
 * investigation-only controls.
 */
export type NavigatorTaskMode = 'monitor' | 'investigate' | 'rounds';

const TASK_MODES: Array<{ mode: NavigatorTaskMode; label: string; title: string }> = [
  { mode: 'monitor', label: 'Monitor', title: 'At-a-glance: status, layers, census — the resting wall' },
  { mode: 'investigate', label: 'Investigate', title: 'Adds replay speed, find, and saved views' },
  { mode: 'rounds', label: 'Rounds', title: 'Foregrounds the rounds walk; hides the census rollup' },
];

export interface LayerControl {
  key: keyof PatientLayerState;
  label: string;
  id: string;
  /** Optional tooltip disambiguating the layer (e.g. Barriers vs Delayed). */
  title?: string;
}

interface NavigatorToolbarProps {
  onExplore?: () => void;
  summary: PatientFlowSummary | null;
  ambient: PatientFlowAmbient | null;
  lensTitle: string | null;
  chronobar: React.ReactNode;
  playing: boolean;
  live: boolean;
  speed: number;
  filters: PatientFlowFilters;
  floors: string[];
  services: string[];
  categories: string[];
  layers: PatientLayerState;
  layerControls: LayerControl[];
  /** E6 task mode — progressive disclosure of the control surface (WN-6). */
  taskMode: NavigatorTaskMode;
  onTaskModeChange: (mode: NavigatorTaskMode) => void;
  /** Census scope (B-1 family + §7.2 C3): which occupancy disks render. */
  censusScope: 'all' | 'delayed' | 'deviations';
  /** Phase C: the third radio only exists when the adherence surface is on. */
  showDeviationScope: boolean;
  metrics: NavigatorMetrics;
  occupancy: OccupancySummary;
  eddyEnabled: boolean;
  onTogglePlay: () => void;
  onToggleLive: () => void;
  onResetCamera: () => void;
  onFocusPatients: () => void;
  /** E2 canonical views — Top / House / Floor / Bed, each a van Wijk arc. */
  onCanonicalView: (view: 'top' | 'house' | 'floor' | 'bed') => void;
  /** E3: whether the top-down orthographic plan view is active. */
  orthoActive: boolean;
  onToggleOrtho: () => void;
  /** Explicit camera flight to the narrowed census set (B-4). */
  onFocusCensusScope: () => void;
  onAskEddy: () => void;
  onSpeedChange: (speed: number) => void;
  onFiltersChange: (patch: Partial<PatientFlowFilters>) => void;
  /** Explicit floor choice: filters AND frames the floor (N-4). */
  onFloorSelect: (floor: string) => void;
  onLayerChange: (key: keyof PatientLayerState, value: boolean) => void;
  onCensusScopeChange: (scope: 'all' | 'delayed' | 'deviations') => void;
  /** Token count for the active search, null when the field is empty (N-5). */
  searchMatches: number | null;
  /** First matches as a selectable list — the non-pointer path (H1.2). */
  searchResults: Array<{ patientId: string; label: string }>;
  onSelectSearchResult: (patientId: string) => void;
  /** Enter in Find — fly to the matched tokens (N-5). */
  onSearchSubmit: () => void;
  /** Which saved-view slots hold a view (N-7). */
  savedViews: boolean[];
  onSaveView: (slot: number) => void;
  onApplyView: (slot: number) => void;
  /** E5: copy the exact current view (camera/floor/layers/time/selection) as a URL. */
  onCopyViewLink: () => void;
  /** E5: copy a saved-view bookmark as a URL. */
  onCopySavedViewLink: (slot: number) => void;
  /** Virtual Rounds run HUD + tour controls (R-5/R-6a); null → no run. */
  roundsHud: RoundsHudModel | null;
  tourAuto: boolean;
  onTourPrev: () => void;
  onTourNext: () => void;
  onTourAutoToggle: () => void;
}

export default function NavigatorToolbar({
  onExplore,
  summary,
  ambient,
  lensTitle,
  chronobar,
  playing,
  live,
  speed,
  filters,
  floors,
  services,
  categories,
  layers,
  layerControls,
  taskMode,
  onTaskModeChange,
  censusScope,
  showDeviationScope,
  metrics,
  occupancy,
  eddyEnabled,
  onTogglePlay,
  onToggleLive,
  onResetCamera,
  onFocusPatients,
  onCanonicalView,
  orthoActive,
  onToggleOrtho,
  onFocusCensusScope,
  onAskEddy,
  onSpeedChange,
  onFiltersChange,
  onFloorSelect,
  onLayerChange,
  onCensusScopeChange,
  searchMatches,
  searchResults,
  onSelectSearchResult,
  onSearchSubmit,
  savedViews,
  onSaveView,
  onApplyView,
  onCopyViewLink,
  onCopySavedViewLink,
  roundsHud,
  tourAuto,
  onTourPrev,
  onTourNext,
  onTourAutoToggle,
}: NavigatorToolbarProps) {
  // E6 progressive disclosure: which control groups this mode reveals.
  const investigate = taskMode === 'investigate';
  const rounds = taskMode === 'rounds';
  return (
    <aside className="patient-flow-toolbar" aria-label="Navigator controls">
      <div className="patient-flow-brand">
        <strong>Patient Flow 4D</strong>
        <span>
          {summary ? `${summary.patients} pts / ${summary.normalized_events} events` : 'Loading'}
          {lensTitle ? ` · ${lensTitle}` : ''}
        </span>
      </div>

      {onExplore && <button type="button" className="hospital-entry" onClick={onExplore}>Explore virtual hospital</button>}

      {/* E6 task mode — the one control that reshapes the rest (WN-6). */}
      <div className="patient-flow-task-mode" role="radiogroup" aria-label="Task mode">
        {TASK_MODES.map((entry) => (
          <label key={entry.mode} className={taskMode === entry.mode ? 'active' : ''} title={entry.title}>
            <input
              type="radio"
              name="flow-task-mode"
              checked={taskMode === entry.mode}
              onChange={() => onTaskModeChange(entry.mode)}
            />
            {entry.label}
          </label>
        ))}
      </div>

      {summary?.source && (
        <div className={`patient-flow-source-status ${summary.source.freshness}`} role="status">
          <strong>{summary.source.freshness === 'stale' ? 'Historical data' : `${summary.source.freshness} data`}</strong>
          <span>{summary.source.mode} · {summary.source.system}</span>
          <small>
            {summary.data_extent.first_event_at && summary.data_extent.last_event_at
              ? `${new Date(summary.data_extent.first_event_at).toLocaleString()} to ${new Date(summary.data_extent.last_event_at).toLocaleString()}`
              : 'No event extent available'}
          </small>
        </div>
      )}

      {/* R-5: run HUD — colored by run state, never coral. Tour controls
          (R-6a) walk the itinerary; Auto pauses on any camera input. */}
      {roundsHud && (
        <div className={`patient-flow-rounds-hud run-${roundsHud.status}`} role="status">
          <div className="patient-flow-rounds-hud-text">
            <strong>
              Rounds · {RUN_STATUS_LABEL[roundsHud.status]}
              {roundsHud.scopeLabel ? ` · ${roundsHud.scopeLabel}` : ''}
            </strong>
            <span>
              {roundsHud.rounded}/{roundsHud.total} rounded
              {roundsHud.awaitingInput > 0 ? ` · ${roundsHud.awaitingInput} awaiting input` : ''}
            </span>
          </div>
          <div className="patient-flow-tour-controls">
            <button type="button" aria-label="Previous round stop" title="Previous round stop" onClick={onTourPrev}>◀</button>
            <button type="button" aria-label="Next round stop" title="Next round stop" onClick={onTourNext}>▶</button>
            <button
              type="button"
              aria-pressed={tourAuto}
              className={tourAuto ? 'active' : ''}
              title="Auto-step the tour every 10 seconds; moving the camera pauses it"
              onClick={onTourAutoToggle}
            >
              Auto
            </button>
          </div>
        </div>
      )}

      {chronobar}

      <div className="patient-flow-buttons">
        <button
          className={`patient-flow-icon-button ${playing ? 'active' : ''}`}
          type="button"
          title={playing ? 'Pause replay' : 'Play replay in the displayed window'}
          aria-label={playing ? 'Pause replay' : 'Play replay'}
          aria-pressed={playing}
          onClick={onTogglePlay}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          className={`patient-flow-icon-button ${live ? 'active' : ''}`}
          type="button"
          title="Stream stored replay (not a live feed)"
          aria-label="Stream stored replay"
          aria-pressed={live}
          onClick={onToggleLive}
        >
          <Radio />
        </button>
        <button
          className="patient-flow-icon-button"
          type="button"
          title="Reset view"
          aria-label="Reset view"
          onClick={onResetCamera}
        >
          <Home />
        </button>
        <button
          className="patient-flow-icon-button"
          type="button"
          title="Focus active patients"
          aria-label="Focus active patients"
          onClick={onFocusPatients}
        >
          <ScanSearch />
        </button>
        <button
          className={`patient-flow-icon-button ${orthoActive ? 'active' : ''}`}
          type="button"
          title="Top-down plan view (O) — orthographic, no perspective"
          aria-label="Top-down plan view"
          aria-pressed={orthoActive}
          onClick={onToggleOrtho}
        >
          <Grid3x3 />
        </button>
        <button
          className="patient-flow-icon-button"
          type="button"
          title="Copy a link to this exact view (camera, floor, layers, time, selection)"
          aria-label="Copy view link"
          onClick={onCopyViewLink}
        >
          <Link2 />
        </button>
        {eddyEnabled && (
          <button
            className="patient-flow-icon-button"
            type="button"
            title="Ask Eddy about timer and service-line pressure"
            aria-label="Ask Eddy about timer and service-line pressure"
            onClick={onAskEddy}
          >
            <Bot />
          </button>
        )}
      </div>

      {/* E2 canonical views — the four framings ("where am I / how do I get
          back") as one segmented control; each flies the van Wijk arc. */}
      <div className="patient-flow-canonical-views" role="group" aria-label="Canonical views">
        <button type="button" title="Top-down plan view of the current floor" onClick={() => onCanonicalView('top')}>Top</button>
        <button type="button" title="House overview (default iso view)" onClick={() => onCanonicalView('house')}>House</button>
        <button type="button" title="Frame the current floor" onClick={() => onCanonicalView('floor')}>Floor</button>
        <button type="button" title="Frame the current selection" onClick={() => onCanonicalView('bed')}>Bed</button>
      </div>

      {/* N-7: three persona-keyed camera bookmarks — restore on the left,
          save-current on the right of each chip. Investigation kit (E6). */}
      {investigate && (
      <div className="patient-flow-views" aria-label="Saved views">
        {savedViews.map((hasView, slot) => (
          <div className="patient-flow-view-chip" key={`view-slot-${slot}`}>
            <button
              type="button"
              disabled={!hasView}
              title={hasView ? `Restore view ${slot + 1} (camera, floor, layers)` : `View ${slot + 1} is empty — save one first`}
              onClick={() => onApplyView(slot)}
            >
              View {slot + 1}
            </button>
            <button
              type="button"
              aria-label={`Save current view to slot ${slot + 1}`}
              title={hasView ? `Overwrite view ${slot + 1} with the current view` : `Save the current view as view ${slot + 1}`}
              onClick={() => onSaveView(slot)}
            >
              <Bookmark aria-hidden="true" />
            </button>
            {hasView && (
              <button
                type="button"
                aria-label={`Copy view ${slot + 1} as a link`}
                title={`Copy view ${slot + 1} as a shareable link`}
                onClick={() => onCopySavedViewLink(slot)}
              >
                <Link2 aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>
      )}

      <div className="patient-flow-control-grid">
        <label htmlFor="flow-floor">Floor</label>
        <select
          id="flow-floor"
          value={filters.floor}
          onChange={(event) => onFloorSelect(event.target.value)}
        >
          <option value="all">All</option>
          {floors.map((floor) => (
            <option key={floor} value={floor}>Floor {floor}</option>
          ))}
        </select>

        <label htmlFor="flow-service">Service</label>
        <select
          id="flow-service"
          value={filters.serviceLine}
          onChange={(event) => onFiltersChange({ serviceLine: event.target.value })}
        >
          <option value="all">All</option>
          {services.map((service) => (
            <option key={service} value={service}>{service.replaceAll('_', ' ')}</option>
          ))}
        </select>

        <label htmlFor="flow-category">Event</label>
        <select
          id="flow-category"
          value={filters.category}
          onChange={(event) => onFiltersChange({ category: event.target.value })}
        >
          <option value="all">All</option>
          {categories.map((category) => (
            <option key={category} value={category}>{category.replaceAll('_', ' ')}</option>
          ))}
        </select>

        {/* Speed + Find are the investigation kit (E6) — hidden while just
            monitoring, so the resting control column stays quiet. */}
        {investigate && (
          <>
            <label htmlFor="flow-speed">Speed</label>
            <select id="flow-speed" value={speed} onChange={(event) => onSpeedChange(Number(event.target.value))}>
              <option value={15}>{formatDurationMinutes(15)} / sec</option>
              <option value={60}>{formatDurationMinutes(60)} / sec</option>
              <option value={240}>{formatDurationMinutes(240)} / sec</option>
              <option value={720}>{formatDurationMinutes(720)} / sec</option>
            </select>

            <label htmlFor="flow-search">Find</label>
            <input
              id="flow-search"
              type="search"
              placeholder="PT, bed, service"
              value={filters.search}
              aria-describedby={searchMatches !== null ? 'flow-search-count' : undefined}
              onChange={(event) => onFiltersChange({ search: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  onSearchSubmit();
                } else if (event.key === 'Escape') {
                  onFiltersChange({ search: '' });
                }
              }}
            />
          </>
        )}

        {investigate && searchMatches !== null && (
          <small id="flow-search-count" className="patient-flow-search-count" role="status">
            {searchMatches === 0
              ? '0 matches — check spelling or floor filter'
              : `${searchMatches} ${searchMatches === 1 ? 'match' : 'matches'} · Enter flies to them`}
          </small>
        )}

        {/* H1.2: selectable matches — selection without a pointer or canvas. */}
        {investigate && searchResults.length > 0 && (
          <ul className="patient-flow-search-results" aria-label="Search matches">
            {searchResults.map((result) => (
              <li key={result.patientId}>
                <button type="button" onClick={() => onSelectSearchResult(result.patientId)}>
                  {result.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Census scope, not a layer (B-2): "Delayed" filters the occupancy
            disks by elapsed-timer signal — distinct from the "Barriers"
            layer's logged prod.barriers markers (B-1). "Pathway deviations"
            (Phase C) isolates the locations of glyph-flagged patients; the
            radio only exists when the adherence surface is on. A span, not a
            label: the radios carry their own names. */}
        <span className="patient-flow-control-caption">Census</span>
        <div
          className="patient-flow-census-toggle"
          role="radiogroup"
          aria-label="Census scope"
          title="Elapsed occupancy signal; not a verified operational barrier"
        >
          <label className={censusScope === 'all' ? 'active' : ''}>
            <input
              id="flow-census-all"
              type="radio"
              name="flow-census"
              checked={censusScope === 'all'}
              onChange={() => onCensusScopeChange('all')}
            />
            All
          </label>
          <label className={censusScope === 'delayed' ? 'active' : ''}>
            <input
              id="flow-census-delayed"
              type="radio"
              name="flow-census"
              checked={censusScope === 'delayed'}
              onChange={() => onCensusScopeChange('delayed')}
            />
            Delayed
          </label>
          {showDeviationScope && (
            <label
              className={censusScope === 'deviations' ? 'active' : ''}
              title="Locations of patients with an observed care-pathway deviation (30-minute batch)"
            >
              <input
                id="flow-census-deviations"
                type="radio"
                name="flow-census"
                checked={censusScope === 'deviations'}
                onChange={() => onCensusScopeChange('deviations')}
              />
              Pathway deviations
            </label>
          )}
        </div>
      </div>

      <fieldset className="patient-flow-layer-grid">
        <legend>Layers</legend>
        {layerControls.map(({ key, label, id, title }) => (
          <div className="patient-flow-checkbox-row" key={key}>
            <input
              id={id}
              type="checkbox"
              role="switch"
              checked={layers[key]}
              onChange={(event) => onLayerChange(key, event.target.checked)}
            />
            <label htmlFor={id} title={title}>{label}</label>
          </div>
        ))}
      </fieldset>

      {/* B-3: a narrowed census scope announces itself and relabels the
          metric — and the camera flight is an explicit action (B-4). */}
      {censusScope !== 'all' && (
        <div className="patient-flow-filter-chip" role="status">
          <span>
            {censusScope === 'delayed'
              ? `Filtered: delayed locations only (${metrics.active})`
              : `Filtered: pathway-deviation locations only (${metrics.active})`}
          </span>
          <button
            type="button"
            title={censusScope === 'delayed'
              ? 'Fly the camera to the delayed locations'
              : 'Fly the camera to the flagged patients'}
            onClick={onFocusCensusScope}
          >
            Focus
          </button>
          <button
            type="button"
            aria-label="Clear census scope filter"
            title="Clear census scope filter"
            onClick={() => onCensusScopeChange('all')}
          >
            ×
          </button>
        </div>
      )}

      <div className="patient-flow-metrics">
        <div><span>{metrics.active}</span><small>{censusScope === 'delayed' ? 'Delayed' : censusScope === 'deviations' ? 'Deviations' : 'Active'}</small></div>
        <div><span>{metrics.events}</span><small>Events</small></div>
        <div><span>{metrics.occupiedLocations}</span><small>Locations</small></div>
        <div><span>{ambient?.summary.eventCount ?? summary?.ambient_signals ?? 0}</span><small>Ambient</small></div>
      </div>

      {/* The census-analysis rollup steps back in Rounds mode — the walk is
          the focus there, not demand/capacity (E6). */}
      {!rounds && (
      <section className="patient-flow-occupancy-rollup" aria-label="Occupancy timer rollup">
        <div className="patient-flow-rollup-grid">
          <div><span>{occupancy.delayed}</span><small>Delayed</small></div>
          <div><span>{occupancy.readyToMove}</span><small>Ready</small></div>
          <div><span>{occupancy.transportDelays}</span><small>Transport</small></div>
          <div><span>{occupancy.evsDelays}</span><small>EVS</small></div>
        </div>

        {(occupancy.durationRisks ?? 0) > 0 && (
          <div className="patient-flow-duration-risk">
            <strong>Duration risk</strong>
            <span>{occupancy.durationRisks} elapsed-time signals</span>
            <small>Elapsed occupancy signal; not a verified operational barrier.</small>
          </div>
        )}

        {occupancy.serviceLines.length > 0 && (
          <ol className="patient-flow-service-rollup">
            {occupancy.serviceLines.slice(0, 3).map((item) => (
              <li key={item.serviceLine}>
                <span>{item.serviceLine}</span>
                <strong>{item.occupied}</strong>
                <small>{item.delayed} delayed / {item.watch} watch</small>
              </li>
            ))}
          </ol>
        )}

        {Boolean(occupancy.topBarriers?.length) && (
          <ol className="patient-flow-barrier-rollup">
            {occupancy.topBarriers?.slice(0, 3).map((item) => (
              <li key={item.barrierCode ?? `${item.label}-${item.reason ?? 'none'}`}>
                <span>{item.label}</span>
                <strong>{item.count}</strong>
                <small>
                  {item.reason ?? item.eddySummary ?? 'Barrier active'}
                  {item.ownerRole ? ` · Owner: ${item.ownerRole.replaceAll('_', ' ')}` : ''}
                </small>
              </li>
            ))}
          </ol>
        )}
      </section>
      )}
    </aside>
  );
}
