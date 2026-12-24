import type { ReactNode } from 'react';

const statusClasses: Record<string, string> = {
  healthy: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  completed: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  approved: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  active: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  ready: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  validated: 'border-healthcare-success/40 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark',
  failed: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  stale: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  open: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  blocked: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  revoked: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  expired: 'border-healthcare-critical/40 bg-healthcare-critical/10 text-healthcare-critical dark:text-healthcare-critical-dark',
  degraded: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  maintenance: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  unknown: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  unobserved: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  pending: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  pending_approval: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  not_ready: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  rotating: 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark',
  running: 'border-healthcare-info/40 bg-healthcare-info/10 text-healthcare-info dark:text-healthcare-info-dark',
  configured: 'border-healthcare-info/40 bg-healthcare-info/10 text-healthcare-info dark:text-healthcare-info-dark',
  template: 'border-healthcare-border bg-healthcare-hover text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-hover-dark dark:text-healthcare-text-secondary-dark',
  unconfigured: 'border-healthcare-border bg-healthcare-hover text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-hover-dark dark:text-healthcare-text-secondary-dark',
  not_configured: 'border-healthcare-border bg-healthcare-hover text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-hover-dark dark:text-healthcare-text-secondary-dark',
  disabled: 'border-healthcare-border bg-healthcare-hover text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-hover-dark dark:text-healthcare-text-secondary-dark',
};

export function humanize(value: string | null | undefined): string {
  if (!value) return 'Not set';
  return value.replaceAll('_', ' ').replaceAll('-', ' ');
}

export function formatTime(value: string | null): string {
  return value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }) : 'Never';
}

export function localDateTime(value: Date): string {
  const offsetMs = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md border px-2 py-0.5 text-xs/[16px] font-semibold ${statusClasses[value] ?? statusClasses.template}`}>
      {humanize(value)}
    </span>
  );
}

export function Flag({ enabled, label }: { enabled: boolean; label: string }) {
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs/[16px] font-medium ${enabled
      ? 'border-healthcare-success/30 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark'
      : 'border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark'}`}>
      {label}: {enabled ? 'Yes' : 'No'}
    </span>
  );
}

export function Metric({ label, value, status }: { label: string; value: number; status?: 'critical' | 'warning' }) {
  const valueClass = status === 'critical'
    ? 'text-healthcare-critical dark:text-healthcare-critical-dark'
    : status === 'warning'
      ? 'text-healthcare-warning dark:text-healthcare-warning-dark'
      : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
  return (
    <div className="min-w-0 rounded-md border border-healthcare-border bg-healthcare-surface p-3 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="text-xs/[16px] font-semibold uppercase tracking-normal text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{label}</div>
      <div className={`mt-1 text-2xl/[30px] font-semibold tabular-nums ${valueClass}`}>{value}</div>
    </div>
  );
}

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base/[20px] font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function ActionButton({ children, disabled = false, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-8 items-center justify-center rounded-md border border-healthcare-border px-2.5 py-1 text-xs/[16px] font-semibold text-healthcare-text-primary transition hover:bg-healthcare-hover disabled:cursor-not-allowed disabled:opacity-50 dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
    >
      {children}
    </button>
  );
}

export function EmptyRows({ label }: { label: string }) {
  return (
    <div className="rounded-md border border-dashed border-healthcare-border px-4 py-8 text-center text-sm/[18px] text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
      {label}
    </div>
  );
}

export function Table({ headings, children }: { headings: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-md border border-healthcare-border dark:border-healthcare-border-dark">
      <table className="min-w-full divide-y divide-healthcare-border text-left text-sm/[18px] dark:divide-healthcare-border-dark">
        <thead className="bg-healthcare-hover dark:bg-healthcare-hover-dark">
          <tr>{headings.map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-3 py-2 text-xs/[16px] font-semibold uppercase tracking-normal text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{heading}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-healthcare-border bg-healthcare-surface dark:divide-healthcare-border-dark dark:bg-healthcare-surface-dark">{children}</tbody>
      </table>
    </div>
  );
}

export const cellClass = 'whitespace-nowrap px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

export const primaryCellClass = 'whitespace-nowrap px-3 py-2 font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
