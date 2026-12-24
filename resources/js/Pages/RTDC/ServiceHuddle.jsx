import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import StaySummary from '@/Components/RTDC/StaySummary';
import { OperationalDataError, SimulatedFieldsNote } from '@/Components/Operations/OperationalDataState';
import { Card, CardHeader, CardTitle, CardContent } from '@/Components/ui/Card';

const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const CELL = 'px-4 py-3 align-top text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const HEADINGS = ['Room', 'Encounter', 'Stay', 'Workload', 'Care team'];

const STATUS = {
    Critical: { icon: 'heroicons:exclamation-triangle', tone: 'bg-healthcare-critical/15 text-healthcare-critical dark:text-healthcare-critical-dark' },
    Guarded: { icon: 'heroicons:exclamation-circle', tone: 'bg-healthcare-warning/15 text-healthcare-warning dark:text-healthcare-warning-dark' },
    Stable: { icon: 'heroicons:check-circle', tone: 'bg-healthcare-success/15 text-healthcare-success dark:text-healthcare-success-dark' },
};

const StatusBadge = ({ status }) => {
    const { icon, tone } = STATUS[status] ?? STATUS.Stable;

    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
            <Icon icon={icon} className="h-3.5 w-3.5" aria-hidden="true" />
            {status}
        </span>
    );
};

const FilterSelect = ({ id, label, allLabel, options, value, onChange }) => (
    <div>
        <label htmlFor={id} className="sr-only">{label}</label>
        <select
            id={id}
            className="w-48 rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
            value={value}
            onChange={(event) => onChange(event.target.value)}
        >
            <option value="All">{allLabel}</option>
            {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
    </div>
);

const MetricCard = ({ title, icon, rows }) => (
    <Card>
        <CardHeader>
            <CardTitle>
                <div className="flex items-center gap-2">
                    <Icon icon={icon} className="h-5 w-5" aria-hidden="true" />
                    <span>{title}</span>
                </div>
            </CardTitle>
        </CardHeader>
        <CardContent>
            <dl className="space-y-4">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between">
                        <dt className={`text-sm ${MUTED}`}>{label}</dt>
                        <dd className="font-semibold tabular-nums">{value}</dd>
                    </div>
                ))}
            </dl>
        </CardContent>
    </Card>
);

const CareTeam = ({ patient }) => {
    if (!patient.primaryTeam && !patient.assignedNurse) return <span className={MUTED}>Not recorded</span>;

    return (
        <div className="space-y-1">
            {patient.service && <div className="font-medium">{patient.service}</div>}
            <div>{patient.primaryTeam ?? 'Team not recorded'}</div>
            {patient.consultingServices?.length > 0 && <div className={MUTED}>Consults: {patient.consultingServices.join(', ')}</div>}
            <div className={MUTED}>Nurse: {patient.assignedNurse ?? 'not recorded'}</div>
        </div>
    );
};

// AM-readiness planning forecast (P4-2): a labeled synthetic aggregate, separate
// from the observed roster above. It never changes an encounter's status.
const ReadinessForecast = ({ forecast }) => (
    <Card className="border-healthcare-info/40">
        <CardHeader>
            <CardTitle>
                <div className="flex items-center space-x-2">
                    <Icon icon="heroicons:sparkles" className="w-5 h-5 text-healthcare-info dark:text-healthcare-info-dark" />
                    <span>Lab readiness forecast — planning aid (synthetic)</span>
                </div>
            </CardTitle>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Forecast of decision-class lab work reaching verification before {forecast.roundsCutoffLabel}. This is a planning forecast, not the observed readiness state, an alarm, or a clinical recommendation.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-healthcare-info/30 bg-healthcare-info/10 p-3">
                    <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">On track</p>
                    <p className="text-lg font-semibold tabular-nums text-healthcare-info dark:text-healthcare-info-dark">{forecast.bands.on_track}</p>
                </div>
                <div className="rounded-md border border-healthcare-warning/30 bg-healthcare-warning/10 p-3">
                    <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">At risk</p>
                    <p className="text-lg font-semibold tabular-nums text-healthcare-warning dark:text-healthcare-warning-dark">{forecast.bands.at_risk}</p>
                </div>
                <div className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
                    <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Unlikely by cutoff</p>
                    <p className="text-lg font-semibold tabular-nums">{forecast.bands.unlikely}</p>
                </div>
                <div className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
                    <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Mean readiness</p>
                    <p className="text-lg font-semibold tabular-nums">{forecast.meanProbability === null ? '—' : `${Math.round(forecast.meanProbability * 100)}%`}</p>
                </div>
            </div>
            {forecast.model ? (
                <p className="mt-3 text-xs text-healthcare-text-secondary tabular-nums dark:text-healthcare-text-secondary-dark">
                    Model {forecast.model.modelVersion} · calibrated {forecast.model.calibratedAt ? new Date(forecast.model.calibratedAt).toLocaleDateString() : 'unknown'} · AUC {forecast.model.evaluation.discriminationAuc ?? '—'} · {forecast.scored} scored, {forecast.unavailable} unavailable · {forecast.model.syntheticLabel}
                </p>
            ) : null}
        </CardContent>
    </Card>
);

const uniqueSorted = (values) => Array.from(new Set(values.filter(Boolean))).sort();

const ServiceHuddle = ({ patients, metrics, simulatedFields = [], amReadinessForecast = null }) => {
    const [selectedUnit, setSelectedUnit] = useState('All');
    const [selectedService, setSelectedService] = useState('All');

    if (!patients || !metrics) {
        return (
            <RTDCPageLayout title="Service Huddle" subtitle="Active inpatient encounters by unit">
                <OperationalDataError title="Service huddle unavailable" onRetry={() => router.reload()} />
            </RTDCPageLayout>
        );
    }

    const units = uniqueSorted(patients.map((patient) => patient.unit));
    const services = uniqueSorted(patients.map((patient) => patient.service));
    const visible = patients.filter((patient) => (
        (selectedUnit === 'All' || patient.unit === selectedUnit)
        && (selectedService === 'All' || patient.service === selectedService)
    ));

    return (
        <RTDCPageLayout title="Service Huddle" subtitle="Active inpatient encounters by unit">
            <div className="space-y-6">
                <SimulatedFieldsNote fields={simulatedFields} />
                <Card>
                    <CardHeader>
                        {/* Filters live BESIDE the heading, never inside it — a heading's
                            accessible name must not include every filter option (HFE audit
                            SCOPE-01). */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <CardTitle>
                                <div className="flex items-center gap-2">
                                    <Icon icon="heroicons:users" className="h-5 w-5" aria-hidden="true" />
                                    <span>Units and Departments</span>
                                </div>
                            </CardTitle>
                            <div className="flex flex-wrap gap-4">
                                <FilterSelect id="service-huddle-unit-filter" label="Filter by unit" allLabel="All Units" options={units} value={selectedUnit} onChange={setSelectedUnit} />
                                {services.length > 0 && (
                                    <FilterSelect id="service-huddle-service-filter" label="Filter by service" allLabel="All Services" options={services} value={selectedService} onChange={setSelectedService} />
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {visible.length === 0 ? (
                            <p className={`py-6 text-center text-sm ${MUTED}`}>
                                {patients.length === 0 ? 'No active inpatient encounters.' : 'No encounters match these filters.'}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse">
                                    <thead>
                                        <tr className="border-b border-healthcare-border dark:border-healthcare-border-dark">
                                            {HEADINGS.map((heading) => (
                                                <th key={heading} scope="col" className={`px-4 py-2 text-left text-xs font-semibold ${MUTED}`}>{heading}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visible.map((patient) => (
                                            <tr key={patient.id} className="border-b border-healthcare-border last:border-0 dark:border-healthcare-border-dark">
                                                <td className={CELL}>
                                                    <div className="font-medium">{patient.room}</div>
                                                    <div className={MUTED}>{patient.unit}</div>
                                                </td>
                                                <td className={`${CELL} tabular-nums`}>{patient.label}</td>
                                                <td className={`${CELL} min-w-56`}>
                                                    <StaySummary admitDate={patient.admitDate} dischargePlan={patient.dischargePlan} />
                                                </td>
                                                <td className={CELL}>
                                                    <StatusBadge status={patient.status} />
                                                    <div className={`mt-1 text-xs tabular-nums ${MUTED}`}>Acuity tier {patient.acuityTier}</div>
                                                </td>
                                                <td className={CELL}><CareTeam patient={patient} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <MetricCard title="Unit Metrics" icon="heroicons:chart-bar" rows={[
                        ['Occupancy', `${metrics.unitMetrics.occupancy}%`],
                        ['Available beds', metrics.unitMetrics.availableBeds],
                        ['Pending admissions', metrics.unitMetrics.pendingAdmissions],
                        ['Expected discharges today', metrics.unitMetrics.expectedDischarges],
                    ]} />
                    <MetricCard title="Care Setting" icon="heroicons:building-office-2" rows={[
                        ['In ICU or step-down', metrics.careSetting.higherCareUnit],
                        ['In isolation-capable beds', metrics.careSetting.isolationCapableBed],
                    ]} />
                    <MetricCard title="Workload" icon="heroicons:scale" rows={[
                        ['Critical (tier 4)', metrics.acuityStatus.critical],
                        ['Guarded (tier 3)', metrics.acuityStatus.guarded],
                        ['Stable (tiers 1–2)', metrics.acuityStatus.stable],
                        ['Total encounters', metrics.acuityStatus.total],
                    ]} />
                </div>

                {amReadinessForecast?.available ? <ReadinessForecast forecast={amReadinessForecast} /> : null}
            </div>
        </RTDCPageLayout>
    );
};

export default ServiceHuddle;
