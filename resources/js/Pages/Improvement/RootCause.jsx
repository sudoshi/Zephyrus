import React, { useState } from 'react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Head, Link } from '@inertiajs/react';
import { EmptyState, Panel, Section } from '@/Components/system';
import { formatProcessDuration } from '@/Components/Process/formatDuration';
import { pdsaDraftHref } from './PDSA/cycleRecord';

const muted = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

/**
 * A saved cycle looks like recorded evidence, so a draft from a sample says what it is
 * and leaves out every sample figure.
 */
const sampleDraft = (item) => {
  const causes = item.causes.filter((cause) => !/\d/.test(cause));
  return pdsaDraftHref({
    title: item.type,
    rationale: `Sample root cause, not recorded evidence.${causes.length ? ` Possible causes to confirm locally: ${causes.join('; ')}.` : ''}`,
    source: 'sample_root_cause',
  });
};

const RootCause = ({ rootCauses = [], sampleEvidence = false }) => {
  const [selectedRank, setSelectedRank] = useState(rootCauses[0]?.rank);
  const items = sampleEvidence ? rootCauses : [];
  const selected = items.find((item) => item.rank === selectedRank) ?? items[0];
  const facts = selected ? [
    ['Location', selected.location],
    ['Patients', selected.impactedPatients],
    ['Average delay', formatProcessDuration(selected.avgDelay)],
    ['Effect', selected.impactDetails],
  ] : [];

  return (
    <DashboardLayout>
      <Head title="Root Cause Analysis - ZephyrusOR" />
      <PageContentLayout
        title="Root Cause Analysis"
        subtitle={items.length ? 'Sample data · Illustrative root causes, not findings from this facility' : 'Causes behind process delays'}
        className="flex flex-col"
      >
        {!selected ? (
          <Panel className="p-4">
            <EmptyState message="No root cause evidence is connected for this facility." />
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            <Section title="Process Items" summary={`${items.length} samples`} className="lg:col-span-1">
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item.rank}>
                    <button
                      type="button"
                      aria-pressed={item.rank === selected.rank}
                      onClick={() => setSelectedRank(item.rank)}
                      className={`w-full rounded-lg border p-4 text-left text-sm shadow-sm transition-colors ${item.rank === selected.rank
                        ? 'border-healthcare-primary bg-healthcare-primary/10 dark:border-healthcare-primary-dark dark:bg-healthcare-primary-dark/20'
                        : 'border-healthcare-border bg-healthcare-surface hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:hover:bg-healthcare-hover-dark'}`}
                    >
                      <span className="block font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{item.type}</span>
                      <span className={`mt-1 block ${muted}`}>{item.location}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>

            <Section
              title="Item Details"
              summary="Sample"
              className="lg:col-span-3"
              actions={(
                <Link
                  href={sampleDraft(selected)}
                  className="whitespace-nowrap rounded-md bg-healthcare-primary px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-healthcare-primary-hover"
                >
                  Start a PDSA draft
                </Link>
              )}
            >
              <Panel className="space-y-4 p-4">
                <h3 className="text-lg font-semibold">{selected.type}</h3>
                <dl className="grid grid-cols-1 gap-4 text-sm tabular-nums sm:grid-cols-2">
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt className={muted}>{label}</dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                {[['Possible causes', selected.causes], ['Related measures', selected.metrics]].map(([label, lines]) => (
                  lines?.length ? (
                    <div key={label}>
                      <h4 className="mb-1 text-sm font-semibold">{label}</h4>
                      <ul className={`list-disc space-y-1 pl-5 text-sm tabular-nums ${muted}`}>
                        {lines.map((line) => <li key={line}>{line}</li>)}
                      </ul>
                    </div>
                  ) : null
                ))}
              </Panel>
            </Section>
          </div>
        )}
      </PageContentLayout>
    </DashboardLayout>
  );
};

export default RootCause;
