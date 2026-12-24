import { useState } from 'react';
import { Check, ClipboardCopy } from 'lucide-react';
import type { EddyDraftCard as EddyDraftCardType } from '@/features/eddy/schemas';

const KIND_LABELS: Record<string, string> = {
  shift_handoff: 'Shift Handoff',
  huddle_brief: 'Huddle Brief',
  escalation_memo: 'Escalation Memo',
  pdsa_charter: 'PDSA Charter',
  ops_status_report: 'Ops Status Report',
};

export function EddyDraftCard({ draft }: { draft: EddyDraftCardType }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const text = draft.subject ? `${draft.subject}\n\n${draft.body}` : draft.body;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="mt-2 rounded-lg border border-healthcare-primary/40 bg-healthcare-surface p-3 dark:border-healthcare-primary-dark/40 dark:bg-healthcare-surface-dark">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-healthcare-primary dark:text-healthcare-primary-dark">
          {draft.label || KIND_LABELS[draft.kind] || draft.kind.replace(/_/g, ' ')}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded border border-healthcare-border px-2 py-0.5 text-xs text-healthcare-text-secondary hover:bg-healthcare-surface-hover hover:text-healthcare-text-primary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark dark:hover:text-healthcare-text-primary-dark"
        >
          {copied ? <Check className="h-3 w-3 text-healthcare-success dark:text-healthcare-success-dark" /> : <ClipboardCopy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy draft'}</span>
        </button>
      </div>
      {draft.subject && (
        <p className="mt-1 text-xs font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          {draft.subject}
        </p>
      )}
      <pre className="mt-1.5 max-h-52 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        {draft.body}
      </pre>
    </div>
  );
}
