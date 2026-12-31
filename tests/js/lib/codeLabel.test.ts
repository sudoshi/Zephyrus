import { describe, expect, it } from 'vitest';
import { codeLabel } from '@/lib/codeLabel';

describe('codeLabel', () => {
  it('shows a stored code as a sentence-case label', () => {
    expect(codeLabel('first_dose')).toBe('First dose');
    expect(codeLabel('no_report')).toBe('No report');
    expect(codeLabel('all')).toBe('All');
  });

  it('keeps clinical abbreviations upper-case', () => {
    expect(codeLabel('stat')).toBe('STAT');
    expect(codeLabel('ed')).toBe('ED');
    expect(codeLabel('or_gate')).toBe('OR gate');
    expect(codeLabel('mtp_active')).toBe('MTP active');
    expect(codeLabel('iv_room')).toBe('IV room');
  });

  it('does not treat part of a word as an abbreviation', () => {
    expect(codeLabel('ordered')).toBe('Ordered');
    expect(codeLabel('corrected')).toBe('Corrected');
  });

  it('names a missing value instead of showing nothing', () => {
    expect(codeLabel(null)).toBe('Not recorded');
    expect(codeLabel('  ', 'Unknown')).toBe('Unknown');
  });
});
