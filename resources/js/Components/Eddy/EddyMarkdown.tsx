import { Fragment, useState, type ReactNode } from 'react';
import { Check, ClipboardCopy } from 'lucide-react';

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>);
    }
    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={key++}
          className="rounded border border-healthcare-border bg-healthcare-background px-1 py-0.5 font-mono text-xs text-healthcare-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-primary-dark"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined && match[3] !== undefined) {
      nodes.push(
        <a
          key={key++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-healthcare-primary underline underline-offset-2 hover:opacity-80 dark:text-healthcare-primary-dark"
        >
          {match[2]}
        </a>,
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <strong key={key++} className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          {match[4]}
        </strong>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <em key={key++} className="italic">
          {match[5]}
        </em>,
      );
    }
    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>);
  }
  return nodes;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="my-2 overflow-hidden rounded-md border border-healthcare-border bg-healthcare-background dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
      <div className="flex items-center justify-between border-b border-healthcare-border px-2.5 py-1 text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
        <span className="font-mono uppercase">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark"
        >
          {copied ? <Check className="h-3 w-3 text-healthcare-success dark:text-healthcare-success-dark" /> : <ClipboardCopy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="m-0 overflow-x-auto p-2.5 font-mono text-xs leading-relaxed text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * XSS-safe Markdown renderer for Eddy replies (adapted from Medgnosis AbbyMarkdown / DayFlow safeMarkdown).
 * Renders headings, tabular operational metrics, blockquotes, lists, fenced code blocks with Copy, and safe links.
 */
export function EddyMarkdown({ content }: { content: string }) {
  const src = content.replace(/\r\n?/g, '\n');
  if (!src.trim()) return null;

  const blocks: ReactNode[] = [];
  const fenceParts = src.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  let k = 0;

  for (let p = 0; p < fenceParts.length; p++) {
    if (p % 3 === 1) {
      const lang = fenceParts[p] ?? '';
      const code = (fenceParts[p + 1] ?? '').replace(/\n$/, '');
      blocks.push(<CodeBlock key={`cb-${k++}`} lang={lang} code={code} />);
      p += 1;
      continue;
    }

    const segment = fenceParts[p] ?? '';
    const lines = segment.split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i++;
        continue;
      }

      const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const cls =
          level === 1
            ? 'mt-2.5 mb-1 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
            : level === 2
              ? 'mt-2 mb-1 text-xs font-semibold uppercase tracking-wide text-healthcare-primary dark:text-healthcare-primary-dark'
              : 'mt-2 mb-0.5 text-xs font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
        blocks.push(
          <div key={`h-${k++}`} className={cls}>
            {renderInline(hMatch[2])}
          </div>,
        );
        i++;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        const qLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('> ')) {
          qLines.push(lines[i].trim().slice(2));
          i++;
        }
        blocks.push(
          <blockquote
            key={`q-${k++}`}
            className="my-1.5 space-y-0.5 border-l-2 border-healthcare-warning pl-2.5 text-xs text-healthcare-text-secondary dark:border-healthcare-warning-dark dark:text-healthcare-text-secondary-dark"
          >
            {qLines.map((ql, idx) => (
              <div key={idx}>{renderInline(ql)}</div>
            ))}
          </blockquote>,
        );
        continue;
      }

      if (
        trimmed.includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
      ) {
        const parseRow = (r: string) =>
          r
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((c) => c.trim());
        const headers = parseRow(line);
        i += 2;
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().includes('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        blocks.push(
          <div key={`tbl-${k++}`} className="my-2 overflow-x-auto rounded-md border border-healthcare-border dark:border-healthcare-border-dark">
            <table className="w-full border-collapse text-xs tabular-nums">
              <thead className="bg-healthcare-background dark:bg-healthcare-background-dark">
                <tr>
                  {headers.map((h, hi) => (
                    <th
                      key={hi}
                      className="border-b border-healthcare-border px-2 py-1 text-left font-semibold text-healthcare-text-primary dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark"
                    >
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((cell, ci) => (
                      <td key={ci} className="px-2 py-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }

      if (/^[-*+]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
          i++;
        }
        blocks.push(
          <ul key={`ul-${k++}`} className="my-1 list-disc space-y-0.5 pl-4 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {items.map((it, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(it)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
          i++;
        }
        blocks.push(
          <ol key={`ol-${k++}`} className="my-1 list-decimal space-y-0.5 pl-4 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {items.map((it, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(it)}
              </li>
            ))}
          </ol>,
        );
        continue;
      }

      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,3}\s+|[-*+]\s+|\d+\.\s+|>\s+)/.test(lines[i].trim())
      ) {
        para.push(lines[i].trim());
        i++;
      }
      blocks.push(
        <p key={`p-${k++}`} className="my-1 text-sm leading-relaxed text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          {para.map((pl, idx) => (
            <Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInline(pl)}
            </Fragment>
          ))}
        </p>,
      );
    }
  }

  return <div className="space-y-1">{blocks}</div>;
}
