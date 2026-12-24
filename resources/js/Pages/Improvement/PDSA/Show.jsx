import React from 'react';
import { Head, Link } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import { ArrowLeft } from 'lucide-react';
import { CycleStatus } from './CycleList';
import { NOT_RECORDED, formatDay, formatMoment } from './cycleRecord';

const muted = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

const Show = ({ cycle }) => {
  const facts = [
    ['Owner', cycle.owner ?? NOT_RECORDED],
    ['Unit', cycle.unit ?? NOT_RECORDED],
    ['Started', formatMoment(cycle.startedAt)],
    ['Target completion', formatDay(cycle.targetDate)],
    ['Completed', formatMoment(cycle.completedAt)],
    ['Last updated', formatMoment(cycle.updatedAt)],
  ];
  const plan = [['Objective', cycle.objective], ['Rationale', cycle.rationale], ['Prediction', cycle.prediction]];
  const barriers = cycle.barriers ?? [];

  return (
    <DashboardLayout>
      <Head title={`PDSA Cycle - ${cycle.title}`} />

      <div className="p-4">
        <div className="mb-4">
          <Link
            href="/improvement/pdsa"
            className="inline-flex items-center gap-2 rounded-md border border-healthcare-border px-4 py-2 text-sm font-medium text-healthcare-text-primary transition-colors duration-200 hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to PDSA Cycles
          </Link>
        </div>

        <div className="healthcare-card">
          <div className="border-b border-healthcare-border dark:border-healthcare-border-dark p-4 space-y-3">
            <h1 className="text-2xl font-semibold">{cycle.title}</h1>
            <CycleStatus status={cycle.status} />
            <dl className="grid grid-cols-2 gap-4 text-sm tabular-nums md:grid-cols-3">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className={muted}>{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-6 p-4">
            <section aria-label="Plan" className="space-y-4">
              {plan.map(([label, value]) => (
                <div key={label}>
                  <h2 className="text-lg font-semibold mb-1">{label}</h2>
                  <p className={`whitespace-pre-line ${muted}`}>{value ?? NOT_RECORDED}</p>
                </div>
              ))}
            </section>

            <section aria-label="Do, Study and Act">
              <h2 className="text-lg font-semibold mb-1">Do, Study, Act</h2>
              <p className={muted}>Do, Study and Act notes are not recorded in Zephyrus.</p>
            </section>

            <section aria-label="Barriers">
              <h2 className="text-lg font-semibold mb-2">Linked Barriers</h2>
              {barriers.length === 0 && <p className={muted}>No barriers are linked to this cycle.</p>}
              <div className="space-y-4">
                {barriers.map((barrier) => (
                  <div key={barrier.barrierId} className="healthcare-card">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h3 className="font-medium">{barrier.label}</h3>
                        <p className={`mt-1 text-sm ${muted}`}>{barrier.description || 'No operational detail documented.'}</p>
                      </div>
                      <span className={`rounded-full bg-healthcare-background px-2 py-1 text-xs font-medium capitalize dark:bg-healthcare-background-dark ${muted}`}>
                        {barrier.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Show;
