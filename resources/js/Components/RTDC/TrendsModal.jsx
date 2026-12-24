import React, { useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Icon } from '@iconify/react';
import TrendChart from '@/Components/Analytics/Common/TrendChart';
import { services } from '@/constants/ancillaryServices';
import { formatDurationMinutes } from '@/lib/duration';

const fieldClass = 'w-full rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark';
const buttonClass = 'rounded-md border border-healthcare-border px-3 py-2 text-sm font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';
const mutedClass = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

const seriesIds = (unit) => Object.entries(unit?.services ?? {})
    .filter(([, service]) => service?.trend?.length > 0)
    .map(([serviceId]) => serviceId);

/** Wait-time history exactly as the server sent it. Nothing here fills a gap. */
const TrendsModal = ({ isOpen, onClose, units = [], simulated = false }) => {
    const unitsWithSeries = units.filter((unit) => seriesIds(unit).length > 0);
    const [unitId, setUnitId] = useState(null);
    const [chosenServiceId, setChosenServiceId] = useState(null);
    const [showTable, setShowTable] = useState(false);

    const unit = unitsWithSeries.find(({ id }) => id === unitId) ?? unitsWithSeries[0];
    const available = seriesIds(unit);
    const serviceId = available.includes(chosenServiceId) ? chosenServiceId : available[0];
    const trend = unit?.services[serviceId]?.trend ?? [];
    const values = trend.map(({ value }) => value);

    return (
        <Dialog open={isOpen} onClose={onClose} className="relative z-50">
            <div className="modal-backdrop" aria-hidden="true" />
            <div className="fixed inset-0 overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel className="modal-surface relative w-full max-w-4xl space-y-4 p-6">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <DialogTitle className="text-xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                    Wait time trends
                                </DialogTitle>
                                {simulated ? <p className={`text-sm ${mutedClass}`}>Simulated hourly values</p> : null}
                            </div>
                            <button type="button" onClick={onClose} className={buttonClass}>
                                <span className="sr-only">Close</span>
                                <Icon icon="heroicons:x-mark" className="h-5 w-5" />
                            </button>
                        </div>

                        {unit ? (
                            <>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className={`space-y-1 text-sm font-medium ${mutedClass}`}>
                                        <span>Unit</span>
                                        <select value={unit.id} onChange={(event) => setUnitId(Number(event.target.value))} className={fieldClass}>
                                            {unitsWithSeries.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                                        </select>
                                    </label>
                                    <label className={`space-y-1 text-sm font-medium ${mutedClass}`}>
                                        <span>Service</span>
                                        <select value={serviceId} onChange={(event) => setChosenServiceId(event.target.value)} className={fieldClass}>
                                            {available.map((id) => (
                                                <option key={id} value={id}>{services.find((service) => service.id === id)?.name ?? id}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>

                                <dl className="grid grid-cols-3 gap-4">
                                    {[
                                        ['Average', values.reduce((sum, value) => sum + value, 0) / values.length],
                                        ['Lowest', Math.min(...values)],
                                        ['Highest', Math.max(...values)],
                                    ].map(([label, value]) => (
                                        <div key={label}>
                                            <dt className={`text-xs ${mutedClass}`}>{label}</dt>
                                            <dd className="text-lg font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                {formatDurationMinutes(value)}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>

                                {showTable ? (
                                    <table className="min-w-full text-left text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                        <thead className={`text-xs ${mutedClass}`}>
                                            <tr><th scope="col" className="py-2">Time</th><th scope="col" className="py-2">Wait</th></tr>
                                        </thead>
                                        <tbody>
                                            {trend.map(({ time, value }) => (
                                                <tr key={time} className="border-t border-healthcare-border dark:border-healthcare-border-dark">
                                                    <td className="py-2 tabular-nums">{new Date(time).toLocaleString()}</td>
                                                    <td className="py-2 tabular-nums">{formatDurationMinutes(value)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <TrendChart
                                        data={trend}
                                        series={[{ dataKey: 'value', name: 'Wait time', color: '#3B82F6' }]}
                                        xAxis={{ dataKey: 'time' }}
                                        yAxis={{ domain: ['auto', 'auto'], formatter: (value) => formatDurationMinutes(Number(value)) }}
                                        height={320}
                                    />
                                )}

                                <button type="button" onClick={() => setShowTable((current) => !current)} className={buttonClass}>
                                    {showTable ? 'Show chart' : 'Show as table'}
                                </button>
                            </>
                        ) : (
                            <p className={`text-sm ${mutedClass}`}>No wait-time history is available.</p>
                        )}
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default TrendsModal;
