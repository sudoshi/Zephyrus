import { useState } from 'react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { BedNeedReadout } from '@/Components/RTDC/BedNeedReadout';
import { DischargeTierEntry, type DischargeTiers } from '@/Components/RTDC/DischargeTierEntry';
import { DemandBySourceEntry, type DemandSources } from '@/Components/RTDC/DemandBySourceEntry';
import { BarrierBoard } from '@/Components/RTDC/BarrierBoard';
import { ReliabilityTile } from '@/Components/RTDC/ReliabilityTile';
import { Section, Panel, KpiTile, EmptyState, metric } from '@/Components/system';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import {
  useUnits, usePrediction, useBarriers, useUpsertCapacity, useUpsertDemand,
  useDevelopPlan, useLiveCensus, useReliability,
} from '@/features/rtdc/hooks';
import { fetchBarriers } from '@/features/rtdc/api';
import type { Prediction, UnitCensus } from '@/schemas/rtdc';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';

interface UnitHuddleProps { unitId?: number }

const TODAY = new Date().toISOString().slice(0, 10);
const HORIZON = 'by_2pm';

const NO_TIERS: DischargeTiers = { definite: null, probable: null, possible: null };
const NO_DEMAND: DemandSources = { ed: null, or: null, transfer: null, direct: null };

// The table stores 0 for "never entered", so an all-zero group cannot be read
// back as a saved prediction. It is left blank for the user to enter.
function savedTiers(p: Prediction | null | undefined): DischargeTiers {
  const tiers = { definite: p?.discharges_definite ?? 0, probable: p?.discharges_probable ?? 0, possible: p?.discharges_possible ?? 0 };
  return Object.values(tiers).some((v) => v > 0) ? tiers : NO_TIERS;
}

function savedDemand(p: Prediction | null | undefined): DemandSources {
  const demand = { ed: p?.demand_ed ?? 0, or: p?.demand_or ?? 0, transfer: p?.demand_transfer ?? 0, direct: p?.demand_direct ?? 0 };
  return Object.values(demand).some((v) => v > 0) ? demand : NO_DEMAND;
}

type Entered<T> = { [K in keyof T]: number };
const isEntered = <T extends object>(values: T): values is T & Entered<T> =>
  Object.values(values).every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0);

const captionClass = 'mt-3 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const failureClass = 'mt-3 text-xs text-healthcare-critical dark:text-healthcare-critical-dark';

function EntryNote({ entered, saved, failed, noun }: { entered: boolean; saved: boolean; failed: boolean; noun: string }) {
  if (failed) return <p role="alert" className={failureClass}>{noun} was not saved. Check the values and try again.</p>;
  if (saved) return <p role="status" className={captionClass}>{noun} saved.</p>;
  if (!entered) return <p className={captionClass}>Nothing recorded for today. Fill in every field, including zeros, to save.</p>;
  return null;
}

function UnitHuddleBoard({ unitId, unit }: { unitId: number; unit?: UnitCensus }) {
  const qc = useQueryClient();
  const prediction = usePrediction(unitId, TODAY, HORIZON);
  const barriers = useBarriers(unitId);
  const { data: reliability } = useReliability(unitId);

  const capacityMut = useUpsertCapacity(unitId);
  const demandMut = useUpsertDemand(unitId);
  const planMut = useDevelopPlan(unitId);

  // null = untouched, so the form follows the saved values until someone edits.
  const [tierDraft, setTierDraft] = useState<DischargeTiers | null>(null);
  const [demandDraft, setDemandDraft] = useState<DemandSources | null>(null);

  const saved = prediction.data;
  const ready = prediction.isSuccess;
  const tiers = tierDraft ?? savedTiers(saved);
  const demand = demandDraft ?? savedDemand(saved);

  const capacityRecorded = isEntered(savedTiers(saved)) || capacityMut.isSuccess;
  const demandRecorded = isEntered(savedDemand(saved)) || demandMut.isSuccess;
  const planComputed = !!saved && (planMut.isSuccess || saved.bed_need !== 0 || saved.capacity_now !== 0);

  const saveCapacity = () => isEntered(tiers) && capacityMut.mutate({ service_date: TODAY, horizon: HORIZON, ...tiers });
  const saveDemand = () => isEntered(demand) && demandMut.mutate({ service_date: TODAY, horizon: HORIZON, ...demand });
  const computePlan = () => planMut.mutate({ serviceDate: TODAY, horizon: HORIZON });

  const resolveBarrier = async (id: number) => {
    await axios.post(`/api/rtdc/barriers/${id}/resolve`);
    qc.setQueryData(['rtdc', 'barriers', unitId], await fetchBarriers(unitId));
  };

  const occ = unit && unit.staffed_bed_count > 0 ? unit.census.occupied / unit.staffed_bed_count : null;
  const censusMetric = unit
    ? metric({
        key: 'live-census',
        label: 'Live Census',
        value: unit.census.occupied,
        display: `${unit.census.occupied}/${unit.staffed_bed_count}`,
        status: occ === null ? 'neutral' : occ >= 0.95 ? 'critical' : occ >= 0.85 ? 'warning' : 'success',
        caption: `${unit.census.available} available · safe additional ${unit.census.acuity_adjusted_capacity}`,
        definition: 'Occupied beds over staffed beds for this unit, from the live census feed.',
      })
    : null;

  const saveBtn = 'mt-3 inline-flex h-9 items-center rounded-md border border-healthcare-border-control bg-healthcare-surface px-4 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:cursor-not-allowed disabled:opacity-60 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 flex flex-col gap-5">
        {prediction.isError ? (
          // Saving over values nobody could read would overwrite them blind.
          <OperationalDataError title="Saved predictions did not load" error={prediction.error} onRetry={() => void prediction.refetch()} />
        ) : (
          <>
            <Section title="Step 1: expected discharges by 2 pm" icon="heroicons:arrow-up-tray">
              <Panel className="p-4">
                <DischargeTierEntry {...tiers} disabled={!ready} onChange={(next) => { setTierDraft(next); capacityMut.reset(); }} />
                <button type="button" onClick={saveCapacity} disabled={!ready || !isEntered(tiers) || capacityMut.isPending} className={saveBtn}>Save capacity</button>
                {ready && <EntryNote noun="Capacity" entered={isEntered(tiers)} saved={capacityMut.isSuccess} failed={capacityMut.isError} />}
              </Panel>
            </Section>
            <Section title="Step 2: expected admissions by 2 pm" icon="heroicons:arrow-down-tray">
              <Panel className="p-4">
                <DemandBySourceEntry {...demand} disabled={!ready} onChange={(next) => { setDemandDraft(next); demandMut.reset(); }} />
                <button type="button" onClick={saveDemand} disabled={!ready || !isEntered(demand) || demandMut.isPending} className={saveBtn}>Save demand</button>
                {ready && <EntryNote noun="Demand" entered={isEntered(demand)} saved={demandMut.isSuccess} failed={demandMut.isError} />}
              </Panel>
            </Section>
          </>
        )}
        <Section title="Barriers to discharge" icon="heroicons:exclamation-triangle">
          <Panel className="p-4">
            {barriers.isError ? (
              <OperationalDataError title="Barriers did not load" error={barriers.error} onRetry={() => void barriers.refetch()} />
            ) : barriers.data ? (
              <BarrierBoard barriers={barriers.data} onResolve={resolveBarrier} />
            ) : (
              <EmptyState message="Loading barriers…" icon="heroicons:arrow-path" />
            )}
          </Panel>
        </Section>
      </div>

      <aside className="flex flex-col gap-5">
        {censusMetric && <div><KpiTile metric={censusMetric} /></div>}
        <button type="button" onClick={computePlan} disabled={!capacityRecorded || !demandRecorded || planMut.isPending}
                className="inline-flex h-10 items-center justify-center rounded-md bg-healthcare-primary px-4 text-sm font-semibold text-healthcare-on-fill shadow-raised-sm hover:bg-healthcare-primary-hover disabled:cursor-not-allowed disabled:opacity-60 dark:bg-healthcare-primary-dark dark:text-healthcare-on-fill-dark dark:hover:bg-healthcare-primary-hover-dark">
          Step 3: Compute bed-need
        </button>
        {ready && (!capacityRecorded || !demandRecorded) && (
          <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Save steps 1 and 2 first.</p>
        )}
        {planMut.isError && <p role="alert" className={failureClass}>Bed need was not computed. Try again.</p>}
        {saved && planComputed ? (
          <BedNeedReadout bedNeed={saved.bed_need} capacityNow={saved.capacity_now} demandExpected={saved.demand_expected} />
        ) : ready ? (
          <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Bed need not computed yet.</p>
        ) : null}
        <ReliabilityTile score={reliability?.reliability_score ?? null} />
      </aside>
    </div>
  );
}

export default function UnitHuddle({ unitId: initialUnitId }: UnitHuddleProps) {
  useLiveCensus();
  const { data: units, isLoading, isError, error, refetch } = useUnits();
  const [chosenId, setChosenId] = useState<number | null>(initialUnitId ?? null);
  const unitId = chosenId ?? units?.[0]?.unit_id ?? null;
  const unit = units?.find((u) => u.unit_id === unitId);

  return (
    <RTDCPageLayout title={unit ? `Unit Huddle — ${unit.name}` : 'Unit Huddle'} subtitle="Record what the unit expects by 2 pm, then compute its bed need">
      <div className="flex flex-col gap-4">
        {isError && <OperationalDataError title="Units did not load" error={error} onRetry={() => void refetch()} />}
        {units && units.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            <span>Unit</span>
            <select
              value={unitId ?? ''}
              onChange={(e) => setChosenId(Number(e.target.value))}
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            >
              {units.map((u) => <option key={u.unit_id} value={u.unit_id}>{u.name}</option>)}
            </select>
          </label>
        )}
        {unitId !== null ? (
          <UnitHuddleBoard key={unitId} unitId={unitId} unit={unit} />
        ) : isLoading ? (
          <EmptyState message="Loading units…" icon="heroicons:arrow-path" />
        ) : !isError ? (
          <EmptyState message="No units recorded" icon="heroicons:building-office-2" />
        ) : null}
      </div>
    </RTDCPageLayout>
  );
}
