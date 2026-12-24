import type { PatientJourney } from '@/features/patientFlowNavigator/journeySchemas';
import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Pause, Play, Search, X, LocateFixed } from 'lucide-react';
import { SimulatedFieldsNote } from '@/Components/Operations/OperationalDataState';
import { formatDurationMinutes } from '@/lib/duration';
import type { HospitalFrame, indexHospital } from './hospitalFlow';
import type { Visit } from './hospitalDirectory';
import { locationAt, positionAt, stepLabel, type Journey, type Step } from './journeys';

const fmt = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const stamp = (t: number) => (Number.isFinite(t) ? fmt.format(t) : 'Not recorded');
const state = { ok: 'On track', watch: 'Watch', delayed: 'Delayed' };
interface Props {
  issues: Set<string>;
  verified?: PatientJourney | null;
  loading: boolean;
  frame: HospitalFrame;
  expanded: boolean;
  expand: (v: boolean) => void;
  patient?: Journey;
  choose: (ref: string | null) => void;
  visit: Visit;
  move: (v: Visit) => void;
  list: Journey[];
  priority: boolean;
  setPriority: (v: boolean) => void;
  at: number;
  now: number;
  jump: (s: Step) => void;
  follow: boolean;
  setFollow: (v: boolean) => void;
  links: boolean;
  setLinks: (v: boolean) => void;
  projected: boolean;
  failed: boolean;
  reload: () => void;
  status: string;
  demo: boolean;
  toggleDemo: () => void;
  demoCount: number;
  fields?: string[];
  latest: boolean;
  planError: boolean;
  barrierError: boolean;
  last?: string | null;
  missing: boolean;
  index: ReturnType<typeof indexHospital>;
}
function route(s: Step) {
  if (s.plan) return s.note;
  return [s.from, s.to].filter(Boolean).join(' → ') || 'Location not recorded';
}
function Requests({ journey }: { journey: PatientJourney }) {
  const { next, logistics } = journey;
  const active = logistics.filter(
    (r) =>
      !r.completed_at && !['completed', 'cancelled', 'canceled', 'failed', 'resolved'].includes(r.status),
  );
  if (!next.target_location && !next.expected_discharge_date && !active.length) return null;
  return (
    <>
      <h3>Current requests</h3>
      {next.target_location && <p>Requested destination · {next.target_location}</p>}
      {next.transport_needed_at && <p>Transport due · {stamp(Date.parse(next.transport_needed_at))}</p>}
      {next.expected_discharge_date && <p>Estimated discharge · {next.expected_discharge_date}</p>}
      {active.map((r, i) => (
        <p key={i}>
          {r.domain.replaceAll('_', ' ')} · {r.status.replaceAll('_', ' ')}
          <small>{[r.origin, r.destination].filter(Boolean).join(' → ')}</small>
        </p>
      ))}
    </>
  );
}
export function HospitalPanel(p: Props) {
  const { frame, patient, choose, move, visit, list, at, now, projected, index } = p;
  const { rows, aggregate } = frame;
  const stale = p.status.includes('stale') || p.failed || p.status.includes('degraded');
  const [tab, setTab] = useState<'census' | 'patients' | 'next'>('census');
  const [search, searchFor] = useState(''),
    [limit, show] = useState(30);
  const q = search.trim().toLowerCase();
  const match = (...parts: unknown[]) => !q || parts.join(' ').toLowerCase().includes(q);
  const current = patient ? positionAt(patient, at, now) : undefined;
  const code = locationAt(current);
  const here = index.resolve(code);
  const detail = patient ? rows.find((r) => r.ref === patient.ref) : null;
  const conflict = (r: (typeof rows)[number]) => !!r.ref && p.issues.has(r.ref) && p.latest;
  const review = (r: (typeof rows)[number]) => r.status !== 'ok' || conflict(r);
  const local = rows.filter(
    (r) => (!p.priority || review(r)) && match(r.label, r.location, r.target?.department, r.status),
  );
  const all = useMemo(
    () =>
      !q ? list : list.filter((j) => match(j.name) || j.steps.some((s) => match(s.from, s.to, s.title))),
    [list, q],
  );
  const itinerary = useMemo(
    () =>
      list
        .flatMap((j) =>
          j.steps
            .filter((s) => s.plan || s.time > at || s.event?.event_type === 'preadmit')
            .map((s) => ({ j, s })),
        )
        .filter(({ s }) => s.time >= at)
        .sort((a, b) => a.s.time - b.s.time),
    [list, at],
  );
  const queue = itinerary.filter(({ j, s }) => match(j.name, s.title, s.from, s.to));
  const more = (n: number) =>
    n > limit && (
      <button className="flow-more" onClick={() => show(limit + 50)}>
        Show more · {n - limit} remaining
      </button>
    );
  const select = (ref: string | null) => {
    show(30);
    choose(ref);
  };
  const attention = rows.filter(review).length;
  const next = patient?.steps.find((s) => s.time > at);
  const lookAhead = (s: Step) => (
    <>
      <b>{s.title}</b>
      <small>
        {stamp(s.time)} · {stepLabel(s, now)}
      </small>
      <small>{route(s)}</small>
    </>
  );
  return (
    <aside className={'hospital-panel' + (p.expanded ? ' expanded' : '')} aria-label="Patient movement">
      <header>
        <div>
          <strong>
            Patient flow <em>4D</em>
          </strong>
          <small title={p.last ? 'Last event ' + stamp(Date.parse(p.last)) : 'Last event not recorded'}>
            {p.status} · {stamp(now)}
          </small>
        </div>
        <button className="hospital-close" onClick={() => p.expand(false)} aria-label="Close flow panel">
          <X size={18} />
        </button>
      </header>
      {stale && (
        <small className="flow-warning" role="status">
          Last event · {p.last ? stamp(Date.parse(p.last)) : 'Not recorded'} · Locations may have changed
        </small>
      )}
      {p.failed && (
        <button className="flow-alert" onClick={p.reload}>
          Showing last snapshot · Retry
        </button>
      )}
      {p.demo && <SimulatedFieldsNote fields={p.fields} />}
      {p.demo && (
        <button className="flow-more" onClick={p.toggleDemo}>
          Exit simulation
        </button>
      )}
      {p.planError && <small role="status">Forecast feed unavailable</small>}
      {p.loading && <small role="status">Checking journey access…</small>}
      {p.missing && <button onClick={() => select(null)}>Journey unavailable for this view · Dismiss</button>}
      {patient ? (
        <>
          <div className="flow-back">
            <button onClick={() => select(null)}>
              <ArrowLeft size={16} /> Back
            </button>
            <button aria-pressed={p.follow} onClick={() => p.setFollow(!p.follow)}>
              <LocateFixed size={15} />
              {p.follow ? 'Following' : 'Follow'}
            </button>
          </div>
          <div className="flow-scroll" key={patient.ref}>
            <h2>{patient.name}</h2>
            <button className="flow-focus" disabled={!here} onClick={() => here && move(here)}>
              <small>
                {projected
                  ? p.demo
                    ? 'Last simulated location'
                    : 'Last recorded location'
                  : p.latest
                    ? 'At latest snapshot'
                    : 'At replay time'}
              </small>
              <strong>
                {code ??
                  (current?.event?.event_type === 'discharge'
                    ? 'Discharged'
                    : current?.event?.event_type === 'departing_tracking'
                      ? 'Departed · arrival unconfirmed'
                      : 'Location unconfirmed')}
              </strong>
              <small>
                {here?.department}
                {current ? ' · ' + stamp(current.time) : ''}
              </small>
            </button>
            {detail && (
              <p className={detail.status}>
                {state[detail.status]} · Stay{' '}
                {detail.stay == null ? 'not recorded' : formatDurationMinutes(detail.stay)}
              </p>
            )}
            {detail?.timers
              .filter((t) => t.kind !== 'stay')
              .map((t, i) => (
                <p key={i}>
                  <b>
                    {t.label} · {state[t.status]}
                  </b>
                  <small>
                    {[t.ownerRole, t.reason, t.verified ? 'Verified' : t.source].filter(Boolean).join(' · ')}
                  </small>
                </p>
              ))}
            {p.verified && p.latest && <Requests journey={p.verified} />}
            <h3>{p.latest ? 'Upcoming movement' : 'After this point'}</h3>
            {next ? (
              <button className="flow-row" onClick={() => p.jump(next)}>
                <span>{lookAhead(next)}</span>
                <ChevronRight size={15} />
              </button>
            ) : (
              <p>No later movement in the event feed.</p>
            )}
            {patient.issues.length > 0 && (
              <p className="watch">Check history · {patient.issues.join(' · ')}</p>
            )}
            <h3>Journey · {patient.steps.length} entries</h3>
            {!patient.steps.length && <p>No movement history supplied.</p>}
            {patient.steps.map((s, i) => (
              <button
                key={i}
                className={
                  'flow-step' +
                  (s === current ? ' current' : '') +
                  (s.time > now || s.plan ? ' upcoming' : '')
                }
                onClick={() => p.jump(s)}
              >
                <small>
                  {stamp(s.time)} · {stepLabel(s, now)}
                </small>
                <b>{s.title}</b>
                <span>{route(s)}</span>
                {s.event && s.note && <small className="watch">{s.note}</small>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          {!aggregate && (
            <div className="flow-tabs">
              {(['census', 'patients', 'next'] as const).map((t, i) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setTab(t);
                    searchFor('');
                    show(30);
                  }}
                >
                  {[projected ? 'Forecast' : 'Here', 'All patients', 'Upcoming'][i]}
                </button>
              ))}
            </div>
          )}
          <div
            className="flow-scroll"
            key={tab + (visit.room?.code ?? visit.department ?? visit.level?.code ?? '')}
          >
            {tab === 'census' && !projected && frame.ready && !(aggregate && visit.room) && (
              <div className="hospital-stats">
                <button onClick={() => p.setPriority(false)} aria-pressed={!p.priority}>
                  <b>{rows.length}</b>
                  {stale ? 'Last known' : 'Active'}
                </button>
                <button
                  disabled={aggregate}
                  onClick={() => p.setPriority(!p.priority)}
                  aria-pressed={p.priority}
                >
                  <b>{attention}</b>Need review
                </button>
              </div>
            )}
            {!aggregate && !(projected && tab === 'census') && (
              <label className="flow-search">
                <Search size={15} />
                <input
                  type="search"
                  aria-label="Find patient or location"
                  placeholder="Find patient or location"
                  value={search}
                  onChange={(e) => {
                    searchFor(e.target.value);
                    show(30);
                  }}
                />
              </label>
            )}
            {tab === 'patients' ? (
              <>
                <h3>Hospital history · {all.length} patients</h3>
                {p.demoCount > 0 && !p.demo && (
                  <button className="flow-more" onClick={p.toggleDemo}>
                    Simulate incomplete journeys · {p.demoCount}
                  </button>
                )}
                {all.slice(0, limit).map((j) => {
                  const s = positionAt(j, at, now);
                  return (
                    <button key={j.ref} className="flow-row" onClick={() => select(j.ref)}>
                      <span>
                        <b>{j.name}</b>
                        <small>
                          {locationAt(s) ??
                            (s?.event?.event_type === 'discharge'
                              ? 'Discharged'
                              : 'Location unconfirmed')}{' '}
                          · {j.steps.length} entries
                        </small>
                        {!!j.issues.length && <small className="watch">{j.issues[0]}</small>}
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  );
                })}
                {more(all.length)}
              </>
            ) : tab === 'next' ? (
              <>
                <h3>Hospital-wide · After {stamp(at)}</h3>
                {queue.length === 0 && <p>No later movements available in this view.</p>}
                {queue.slice(0, limit).map(({ j, s }, i) => (
                  <button
                    className="flow-row"
                    key={i}
                    onClick={() => {
                      select(j.ref);
                      p.jump(s);
                    }}
                  >
                    <span>
                      <strong>{j.name} · </strong>
                      {lookAhead(s)}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                ))}
                {more(queue.length)}
              </>
            ) : projected ? (
              <>
                <h3>Projected unit census</h3>
                <p>Individual beds are unconfirmed. Check Upcoming for scheduled and estimated movements.</p>
                {!frame.estimates.length && <p>No unit forecast for this time.</p>}
                {frame.estimates.map((e) => (
                  <button className="flow-row" key={e.target.anchor.code} onClick={() => move(e.target)}>
                    {e.target.department}
                    <b>{e.value}</b>
                  </button>
                ))}
              </>
            ) : (
              <>
                <h3>{visit.room?.code ?? visit.department ?? visit.level?.name ?? 'Whole hospital'}</h3>
                {p.latest && !p.demo && p.barrierError && <p>Barrier feed unavailable</p>}
                {frame.open.map((b, i) => (
                  <button
                    className="flow-row"
                    key={i}
                    disabled={!b.target}
                    onClick={() => b.target && move(b.target)}
                  >
                    <span>
                      <b>Barrier · {b.unit || b.category}</b>
                      <small>
                        {b.reason?.replaceAll('_', ' ') || b.category} · {b.owner || 'Owner not recorded'}
                      </small>
                    </span>
                  </button>
                ))}
                {frame.rounds.map((r, i) => (
                  <button
                    className="flow-row"
                    key={i}
                    disabled={!r.target}
                    onClick={() => r.target && move(r.target)}
                  >
                    Round {r.order} · {r.target?.room?.code ?? 'Unit'} · {r.status}
                  </button>
                ))}
                {!frame.ready ? (
                  <p>Census unavailable</p>
                ) : aggregate ? (
                  <p>Unit counts only for this role.</p>
                ) : (
                  <>
                    <button
                      className="flow-more"
                      role="switch"
                      aria-checked={p.links}
                      onClick={() => p.setLinks(!p.links)}
                    >
                      {p.links ? 'Hide' : 'Show'} recent transfers
                    </button>
                    {p.links && (
                      <p>
                        Arrows connect up to 24 recorded transfers within this view over two hours. Check All
                        patients for full histories.
                      </p>
                    )}
                    {!local.length && (
                      <p>{rows.length ? 'No matching patients.' : 'No occupancy recorded here.'}</p>
                    )}
                    {local.slice(0, limit).map((r, i) => (
                      <button
                        className="flow-row"
                        key={i}
                        disabled={!r.ref}
                        onClick={() => select(r.ref ?? null)}
                      >
                        <span>
                          <b>{r.label || r.location}</b>
                          <small>
                            {r.label ? r.location : r.target?.department} ·{' '}
                            {r.stay == null ? 'Stay unknown' : formatDurationMinutes(r.stay)}
                          </small>
                          {r.timers
                            .filter((t) => t.status !== 'ok' && t.kind !== 'stay')
                            .map((t, k) => (
                              <small key={k}>
                                {t.label} · {t.ownerRole || t.source}
                              </small>
                            ))}
                        </span>
                        <span className={conflict(r) ? 'delayed' : r.status}>
                          {conflict(r) ? 'Verify bed' : state[r.status]}
                        </span>
                      </button>
                    ))}
                    {more(local.length)}
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

export function HospitalClock({
  at,
  now,
  start,
  end,
  latest,
  playing,
  speed,
  setSpeed,
  play,
  scrub,
  demo,
  steps,
}: {
  at: number;
  now: number;
  start: number;
  end: number;
  latest: boolean;
  playing: boolean;
  speed: number;
  setSpeed: (s: number) => void;
  play: (b: boolean) => void;
  scrub: (t: number | null) => void;
  demo: boolean;
  steps?: Step[];
}) {
  const before = steps?.filter((s) => s.time < at).at(-1),
    after = steps?.find((s) => s.time > at);
  const back = steps ? before?.time : Math.max(start, at - 900000),
    forward = steps ? after?.time : Math.min(end, at + 900000);
  return (
    <div className="hospital-clock">
      <div>
        <strong>
          {demo ? 'Simulation' : latest ? 'Latest' : at > now ? 'Forecast' : 'Replay'} · {stamp(at)}
        </strong>
        <button
          aria-label={playing ? 'Pause replay' : 'Play replay'}
          onClick={() => {
            if (at >= end) scrub(start);
            play(!playing);
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <select aria-label="Replay speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {[1, 15, 60, 720].map((s) => (
            <option key={s} value={s}>
              {s} min/s
            </option>
          ))}
        </select>
        <button
          disabled={back == null}
          aria-label={steps ? 'Previous movement' : 'Step back 15 minutes'}
          onClick={() => back != null && scrub(back)}
        >
          {steps ? 'Previous' : '−15m'}
        </button>
        <button
          disabled={forward == null}
          aria-label={steps ? 'Next movement' : 'Step forward 15 minutes'}
          onClick={() => forward != null && scrub(forward)}
        >
          {steps ? 'Next' : '+15m'}
        </button>
        <button className="flow-now" onClick={() => scrub(null)}>
          Latest
        </button>
      </div>
      <div className="flow-axis">
        <input
          aria-label="Movement timeline"
          type="range"
          min={start}
          max={end}
          step="any"
          value={at}
          aria-valuetext={stamp(at)}
          onChange={(e) => scrub(+e.target.value)}
        />
        {steps?.map((s, i) => (
          <i
            key={i}
            className={s.time > now || s.plan ? 'future' : ''}
            style={{ left: (100 * (s.time - start)) / (end - start) + '%' }}
          />
        ))}
        <i className="boundary" style={{ left: (100 * (now - start)) / (end - start) + '%' }} />
      </div>
      <footer>
        <span>{stamp(start)}</span>
        <span>{demo ? 'Simulated movements' : 'History · Snapshot · Outlook'}</span>
        <span>{stamp(end)}</span>
      </footer>
    </div>
  );
}
