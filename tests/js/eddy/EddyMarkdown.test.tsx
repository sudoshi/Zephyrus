import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { EddyMarkdown } from '@/Components/Eddy/EddyMarkdown';

describe('EddyMarkdown', () => {
  it('renders headings, tables, blockquotes, lists, and safe https links', () => {
    const md = [
      '### Shift Summary',
      '> Data Trust Caution: census is 15m old',
      '',
      '| Metric | Value |',
      '| --- | --- |',
      '| Net Beds | -4 |',
      '',
      '- **ED Boarders:** 6',
      '- See [Runbook](https://zephyrus.acumenus.net/docs)',
    ].join('\n');

    const { getByText, container } = render(<EddyMarkdown content={md} />);
    expect(getByText('Shift Summary')).toBeTruthy();
    expect(getByText('Net Beds')).toBeTruthy();
    expect(getByText('-4')).toBeTruthy();
    expect(getByText('Runbook').getAttribute('href')).toBe('https://zephyrus.acumenus.net/docs');
    expect(container.innerHTML).not.toMatch(/\bbg-white\b/);
    expect(container.innerHTML).not.toMatch(/\bbg-gray-/);
  });

  it('does not render unsafe javascript: links as anchors', () => {
    const { container } = render(<EddyMarkdown content="Click [bad](javascript:alert(1)) now" />);
    expect(container.querySelector('a')).toBeNull();
  });
});
