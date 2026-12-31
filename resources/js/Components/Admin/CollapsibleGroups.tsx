import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DisclosureSet } from '@/hooks/useDisclosureSet';

const linkClass = 'text-sm font-medium text-healthcare-primary hover:underline dark:text-healthcare-primary-dark';

/** Sticky list of the page's sections. Each item jumps to a section id. */
export function PageJumpList({ items }: { items: ReadonlyArray<{ id: string; label: string }> }) {
  return (
    <nav aria-label="On this page" className="mb-4 xl:sticky xl:top-20 xl:mb-0 xl:self-start">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">On this page</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 xl:flex-col xl:gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className={linkClass}>{item.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One button that opens or closes every group in a section. */
export function ExpandAllButton({ groups, noun }: { groups: DisclosureSet; noun: string }) {
  return (
    <button type="button" className={linkClass} onClick={groups.allOpen ? groups.closeAll : groups.openAll}>
      {groups.allOpen ? `Collapse all ${noun}` : `Expand all ${noun}`}
    </button>
  );
}

interface GroupToggleRowProps {
  label: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  colSpan: number;
  children?: ReactNode;
}

/** A table row that heads a collapsed group and says what is inside it. */
export function GroupToggleRow({ label, summary, open, onToggle, colSpan, children }: GroupToggleRowProps) {
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <tr className="bg-healthcare-surface-secondary dark:bg-healthcare-surface-secondary-dark">
      <th scope="rowgroup" colSpan={colSpan} className="p-0 text-left font-normal">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark"
        >
          <Chevron className="h-4 w-4 shrink-0 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" aria-hidden="true" />
          <span className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{label}</span>
          <span className="text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{summary}</span>
          {children}
        </button>
      </th>
    </tr>
  );
}
