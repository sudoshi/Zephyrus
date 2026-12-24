import React, { useState } from 'react';
import { Activity, ChevronRight, ListFilter, Pause, Play, X } from 'lucide-react';
import type { PatientFlowSource, PatientLayerState } from '@/features/patientFlowNavigator/types';
import { formatDurationMinutes } from '@/lib/duration';
import type { HospitalFrame } from './hospitalFlow';
import type { Visit } from './hospitalDirectory';
import type { LayerControl } from './NavigatorToolbar';

const labels = { ok: 'On track', watch: 'Watch', delayed: 'Delayed' };
interface Props {
  filters: string[];
  reset: () => void;
  prioritize: () => void;
  barrierReady: boolean;
  frame: HospitalFrame;
  visit: Visit;
  change: (v: Visit) => void;
  source: PatientFlowSource;
  controls: LayerControl[];
  layers: PatientLayerState;
  toggle: (key: keyof PatientLayerState) => void;
  onJourney: (ref: string) => void;
  onAnalysis: () => void;
}
export function HospitalPanel({
  filters,
  reset,
  prioritize,
  barrierReady,
  frame,
  visit,
  change,
  source,
  controls,
  layers,
  toggle,
  onJourney,
  onAnalysis,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<'census' | 'operations' | 'layers'>('census');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  const { rows, open, rounds, estimates, aggregate, projected, ready } = frame;
  const filtered = rows.filter((row) =>
    [row.location, row.label, row.target?.room?.code, row.target?.department, row.status]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const unavailable = !ready || (aggregate && !!visit.room);
  const target = (v: Visit) => {
    setExpanded(false);
    setQuery('');
    setLimit(12);
    change(v);
  };
  return (
    <>
      <button
        type="button"
        className="hospital-open"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Activity size={16} /> {projected ? 'Forecast' : unavailable ? 'Flow' : rows.length + ' active'}
        {layers.barriers && barrierReady ? ' · ' + open.length + ' barriers' : ''}
      </button>
      <aside className={'hospital-panel' + (expanded ? ' expanded' : '')} aria-label="Hospital flow">
        <div className="hospital-head">
          <strong>Patient Flow 4D</strong>
          <button className="hospital-close" aria-label="Close flow panel" onClick={() => setExpanded(false)}>
            <X size={18} />
          </button>
          <button onClick={onAnalysis}>Analysis ↗</button>
        </div>
        <div className="hospital-source">
          {source.mode} · {source.freshness} ·{' '}
          {projected ? 'Forecast' : frame.server ? 'Census snapshot' : 'Event replay'}
        </div>
        {!projected && !unavailable && (
          <div className="hospital-stats">
            <div>
              <b>{rows.length}</b>Active
            </div>
            <div className="watch">
              <b>{rows.filter((r) => r.status === 'watch').length}</b>Watch
            </div>
            <div className="delayed">
              <b>{rows.filter((r) => r.status === 'delayed').length}</b>Delayed
            </div>
          </div>
        )}
        {!projected && (filters.length > 0 || (!unavailable && !aggregate)) && (
          <div className="hospital-filter">
            {filters.length ? (
              <button onClick={reset}>Clear census filters · {filters.join(' · ')} ×</button>
            ) : (
              <button onClick={prioritize}>Show watches, delays and blockers only</button>
            )}
          </div>
        )}
        <div className="hospital-tabs">
          <button aria-pressed={tab === 'census'} onClick={() => setTab('census')}>
            {projected ? 'Forecast' : 'Census'}
          </button>
          <button aria-pressed={tab === 'operations'} onClick={() => setTab('operations')}>
            Operations{open.length ? ' (' + open.length + ')' : ''}
          </button>
          <button aria-pressed={tab === 'layers'} onClick={() => setTab('layers')}>
            <ListFilter size={14} /> Layers
          </button>
        </div>
        <div className="hospital-body">
          {tab === 'layers' ? (
            <>
              {controls
                .filter((c) => c.key !== 'base' && (!aggregate || c.key !== 'rounds'))
                .map((c) => (
                  <label className="hospital-toggle" key={c.key}>
                    <input type="checkbox" checked={layers[c.key]} onChange={() => toggle(c.key)} />
                    {c.label}
                  </label>
                ))}
              <p>
                Floor bars summarize census. Rings show the highest timer status at each location. Teal dots
                mark patient locations. Arrows link up to 24 recent transfers in this view. They show
                endpoints only.
              </p>
              <p>
                Violet diamonds mark current unit barriers. Blue rings show rounds. Blue diamonds show
                projected unit census.
              </p>
            </>
          ) : tab === 'operations' ? (
            <>
              {!aggregate && !projected && !unavailable && (
                <>
                  <h3>Delayed timers · {frame.delays.length}</h3>
                  {frame.delays.slice(0, limit).map(({ row, timer }, i) => (
                    <button
                      className="hospital-row"
                      key={i}
                      disabled={!row.target}
                      onClick={() => {
                        if (row.target) target(row.target);
                        setTab('census');
                      }}
                    >
                      <span>
                        <strong>{row.location}</strong> · {timer.label}
                        <small>
                          {timer.ownerRole || 'Owner not recorded'} ·{' '}
                          {timer.verified ? 'Verified' : timer.source}
                        </small>
                        {timer.reason && <small>{timer.reason}</small>}
                      </span>
                      {row.target && <ChevronRight size={15} />}
                    </button>
                  ))}
                  {limit < frame.delays.length && (
                    <button className="hospital-link" onClick={() => setLimit(limit + 24)}>
                      More delayed timers
                    </button>
                  )}
                </>
              )}
              <h3>Open barriers · current</h3>
              {!layers.barriers ? (
                <p>Barrier layer off</p>
              ) : !barrierReady ? (
                <p>Barrier data unavailable.</p>
              ) : !open.length ? (
                <p>No open barriers mapped here.</p>
              ) : (
                open.map((b, i) => (
                  <button
                    key={i}
                    className="hospital-row"
                    disabled={!b.target}
                    onClick={() => b.target && target(b.target)}
                  >
                    <span>
                      <strong>
                        {b.unit || b.target?.department || 'Hospital'} · {b.category}
                      </strong>
                      <small>
                        {b.reason?.replaceAll('_', ' ') || 'Reason not recorded'} ·{' '}
                        {b.owner || 'Owner not recorded'}
                      </small>
                    </span>
                    {b.target && <ChevronRight size={15} />}
                  </button>
                ))
              )}
              {!aggregate && rounds.length > 0 && (
                <>
                  <h3>Rounds · current</h3>
                  {rounds.map((r, i) => (
                    <button
                      className="hospital-row"
                      key={i}
                      disabled={!r.target}
                      onClick={() => r.target && target(r.target)}
                    >
                      #{r.order} · {r.target?.room?.code || r.target?.department || 'Unmapped'} ·{' '}
                      {r.status.replaceAll('_', ' ')}
                    </button>
                  ))}
                </>
              )}
              {!aggregate && !projected && (
                <>
                  <h3>Transfers · last 2 hours</h3>
                  {!layers.trails ? (
                    <p>Trails off</p>
                  ) : frame.transfers.length === 0 ? (
                    <p>No recorded transfers here.</p>
                  ) : (
                    frame.transfers.slice(0, limit).map((m, i) => (
                      <button
                        key={i}
                        className="hospital-row"
                        disabled={!m.target}
                        onClick={() => m.target && target(m.target)}
                      >
                        <span>
                          {m.from} → {m.to}
                          <small>{new Date(m.time).toLocaleTimeString()}</small>
                        </span>
                      </button>
                    ))
                  )}
                  {limit < frame.transfers.length && (
                    <button className="hospital-link" onClick={() => setLimit(limit + 24)}>
                      More transfers
                    </button>
                  )}
                </>
              )}
            </>
          ) : projected ? (
            <>
              <h3>Projected unit census</h3>
              {!estimates.length && (
                <p>
                  {!layers.ghosts
                    ? 'Forecast layer off'
                    : visit.room
                      ? 'Forecasts are available at unit level.'
                      : 'No projection recorded for this time.'}
                </p>
              )}
              {estimates.map((e) => (
                <button key={e.target.anchor.code} className="hospital-row" onClick={() => target(e.target)}>
                  {e.target.department}
                  <b>{e.value}</b>
                </button>
              ))}
            </>
          ) : unavailable ? (
            <p>
              {aggregate && visit.room
                ? 'Room details are unavailable for this role.'
                : 'Census unavailable at this time.'}
            </p>
          ) : aggregate ? (
            <p>Aggregate census only for this role. Select a floor or department for local counts.</p>
          ) : (
            <>
              {!visit.room && (
                <input
                  className="hospital-find"
                  type="search"
                  placeholder="Find a location or status"
                  aria-label="Filter census list"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(12);
                  }}
                />
              )}
              {(!rows.length || (!visit.room && !filtered.length)) && (
                <p>{rows.length ? 'No matching locations.' : 'No occupancy recorded here at this time.'}</p>
              )}
              {visit.room ? (
                rows.map((row, i) => (
                  <article key={i}>
                    <h3>
                      {row.label || row.location} · <span className={row.status}>{labels[row.status]}</span>
                    </h3>
                    {row.flagged && <p>Pathway deviation recorded</p>}
                    <p>Stay · {row.stay == null ? 'Not recorded' : formatDurationMinutes(row.stay)}</p>
                    <p>
                      From · {row.from || 'Not recorded'}
                      <br />
                      Next · {row.next || 'Not recorded'}
                    </p>
                    {row.timers.map((timer, j) => (
                      <div className="hospital-timer" key={j}>
                        <strong>{timer.label}</strong> ·{' '}
                        <span className={timer.status}>{labels[timer.status]}</span>
                        <small>
                          {timer.verified ? 'Verified' : timer.source}
                          {timer.ownerRole ? ' · ' + timer.ownerRole : ''}
                        </small>
                        {timer.minutesRemaining != null && (
                          <small>
                            {formatDurationMinutes(Math.abs(timer.minutesRemaining))}{' '}
                            {timer.minutesRemaining < 0 ? 'overdue' : 'remaining'}
                          </small>
                        )}
                        {timer.reason && <small>{timer.reason}</small>}
                      </div>
                    ))}
                    {row.ref && (
                      <button
                        className="hospital-link"
                        onClick={() => {
                          setExpanded(false);
                          onJourney(row.ref!);
                        }}
                      >
                        Open patient journey →
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <>
                  {filtered.slice(0, limit).map((row, i) => (
                    <button
                      key={i}
                      className="hospital-row"
                      disabled={!row.target}
                      onClick={() => row.target && target(row.target)}
                    >
                      <span>
                        <strong>{row.location}</strong>
                        {row.label ? ' · ' + row.label : ''}
                        <small>
                          {row.target?.department || row.target?.level.code || 'Unmapped'}
                          {row.flagged ? ' · Pathway deviation' : ''}
                        </small>
                      </span>
                      <span className={row.status}>
                        {labels[row.status]}
                        <small>{row.stay == null ? 'Not recorded' : formatDurationMinutes(row.stay)}</small>
                      </span>
                    </button>
                  ))}
                  {limit < filtered.length && (
                    <button className="hospital-link" onClick={() => setLimit(limit + 24)}>
                      Show more ({filtered.length - limit})
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}
export function HospitalClock({
  playing,
  speed,
  play,
  setSpeed,
  children,
  canPlay,
}: {
  playing: boolean;
  speed: number;
  play: () => void;
  setSpeed: (s: number) => void;
  children: React.ReactNode;
  canPlay: boolean;
}) {
  return (
    <div className="hospital-clock" aria-label="Replay controls">
      <div className="hospital-transport">
        <button disabled={!canPlay} onClick={play} aria-label={playing ? 'Pause replay' : 'Play replay'}>
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <select aria-label="Replay speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {[1, 5, 15, 60, 240, 720].map((s) => (
            <option key={s} value={s}>
              {s} min/s
            </option>
          ))}
        </select>
      </div>
      {children}
    </div>
  );
}
