import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import { ArrowLeft, ClipboardList } from 'lucide-react';

/**
 * Improvement › PDSA › Create
 *
 * The "New PDSA Cycle" flow (route `improvement.pdsa.create`). The form captures the
 * Plan phase. `prefill` is a draft from a barrier, root cause or opportunity link,
 * already limited by the server; only submitting (POST `improvement.pdsa.store`)
 * saves anything.
 */
const DRAFT_ORIGIN = {
  sample_root_cause: 'This draft came from a sample root cause, not from recorded evidence.',
  barrier: 'This draft came from a reported barrier.',
  opportunity: 'This draft came from a recorded improvement opportunity.',
};

const Create = ({ prefill = null }) => {
  const { data, setData, post, processing, errors } = useForm({
    title: prefill?.title ?? '',
    objective: prefill?.objective ?? '',
    rationale: prefill?.rationale ?? '',
    prediction: '',
    owner: '',
    dueDate: '',
  });

  const set = (field) => (e) => setData(field, e.target.value);

  const handleSubmit = (e) => {
    e.preventDefault();
    post('/improvement/pdsa');
  };

  return (
    <DashboardLayout>
      <Head title="New PDSA Cycle" />

      <div className="p-4">
        <Link
          href="/improvement/pdsa"
          className="inline-flex items-center gap-1 text-sm text-healthcare-text-secondary hover:text-healthcare-text-primary dark:text-healthcare-text-secondary-dark dark:hover:text-healthcare-text-primary-dark mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to PDSA Cycles
        </Link>

        <form onSubmit={handleSubmit} className="healthcare-card max-w-3xl">
          <div className="border-b border-healthcare-border dark:border-healthcare-border-dark p-6">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-healthcare-primary dark:text-healthcare-primary-dark" />
              <h1 className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                New PDSA Cycle
              </h1>
            </div>
            <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Define the <span className="font-medium">Plan</span> — what you will test and what you
              predict will happen.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {prefill && (
              <p role="note" className="rounded-md border border-healthcare-info/30 bg-healthcare-info/5 px-3 py-2 text-sm text-healthcare-text-secondary dark:border-healthcare-info-dark/30 dark:bg-healthcare-info-dark/10 dark:text-healthcare-text-secondary-dark">
                {DRAFT_ORIGIN[prefill.source] ?? 'This draft came from a link.'}
                {' '}Check and correct every field. Nothing is saved until you select “Create cycle”.
              </p>
            )}
            <Field label="Cycle title" htmlFor="title" error={errors.title}>
              <input id="title" type="text" value={data.title} onChange={set('title')}
                placeholder="e.g. Reduce AM discharge order delays on 5-West"
                className="healthcare-input w-full" />
            </Field>

            <Field label="Objective" htmlFor="objective" hint="The specific, measurable aim of this cycle." error={errors.objective}>
              <textarea id="objective" rows={2} value={data.objective} onChange={set('objective')}
                placeholder="What are we trying to accomplish?"
                className="healthcare-input w-full" />
            </Field>

            <Field label="Rationale" htmlFor="rationale" hint="Why this change, and why now." error={errors.rationale}>
              <textarea id="rationale" rows={2} value={data.rationale} onChange={set('rationale')}
                placeholder="The problem and the change idea being tested."
                className="healthcare-input w-full" />
            </Field>

            <Field label="Prediction" htmlFor="prediction" hint="What you expect to observe." error={errors.prediction}>
              <textarea id="prediction" rows={2} value={data.prediction} onChange={set('prediction')}
                placeholder="We predict that…"
                className="healthcare-input w-full" />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field label="Owner" htmlFor="owner" error={errors.owner}>
                <input id="owner" type="text" value={data.owner} onChange={set('owner')}
                  placeholder="Accountable lead" className="healthcare-input w-full" />
              </Field>
              <Field label="Target completion" htmlFor="dueDate" error={errors.dueDate}>
                <input id="dueDate" type="date" value={data.dueDate} onChange={set('dueDate')}
                  className="healthcare-input w-full" />
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-healthcare-border dark:border-healthcare-border-dark p-6">
            <Link href="/improvement/pdsa" className="inline-flex items-center gap-2 rounded-md border border-healthcare-border px-4 py-2 text-sm font-medium text-healthcare-text-primary transition-colors duration-200 hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark">Cancel</Link>
            <button type="submit" disabled={processing} className="inline-flex items-center gap-2 rounded-md bg-healthcare-primary px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-healthcare-primary-hover disabled:opacity-60">
              {processing ? 'Creating…' : 'Create cycle'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-1">
        {label}
      </label>
      {children}
      {error
        ? <p className="mt-1 text-xs text-healthcare-critical dark:text-healthcare-critical-dark">{error}</p>
        : hint && <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{hint}</p>}
    </div>
  );
}

export default Create;
