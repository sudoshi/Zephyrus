import {
  formatDurationHours,
  formatDurationForUnit,
  formatDurationMinutes,
  formatDurationSeconds,
  formatRelativeDurationMinutes,
} from '@/lib/duration';

describe('duration formatting', () => {
  it('rounds once to the whole minute and never shows seconds past a minute', () => {
    expect(formatDurationMinutes(61.50833333333333)).toBe('1 hr 2 min');
    expect(formatDurationSeconds(3_661.4)).toBe('1 hr 1 min');
    expect(formatDurationHours(1.5)).toBe('1 hr 30 min');
    expect(formatDurationMinutes(983)).toBe('16 hr 23 min');
  });

  it('drops units that are zero', () => {
    expect(formatDurationMinutes(2)).toBe('2 min');
    expect(formatDurationHours(24)).toBe('24 hr');
    expect(formatDurationMinutes(120)).toBe('2 hr');
  });

  it('tells a measured duration under half a minute from zero', () => {
    expect(formatDurationMinutes(0)).toBe('0 min');
    expect(formatDurationMinutes(0.2)).toBe('<1 min');
    expect(formatDurationMinutes(0.5)).toBe('1 min');
  });

  it('never shows hours past 72', () => {
    expect(formatDurationHours(72)).toBe('72 hr');
    expect(formatDurationHours(73)).toBe('3 days 1 hr');
    expect(formatDurationHours(288)).toBe('12 days');
  });

  it('keeps seconds only for a second-denominated value under a minute', () => {
    expect(formatDurationSeconds(12)).toBe('12 sec');
    expect(formatDurationSeconds(59.4)).toBe('59 sec');
    expect(formatDurationSeconds(60)).toBe('1 min');
    expect(formatDurationSeconds(-0.4)).toBe('0 sec');
  });

  it('formats elapsed-time unit aliases without reinterpreting other units', () => {
    expect(formatDurationForUnit(1.525, 'hours')).toBe('1 hr 32 min');
    expect(formatDurationForUnit(90.5, 'seconds')).toBe('2 min');
    expect(formatDurationForUnit(3, 'beds')).toBeNull();
    expect(formatDurationForUnit(3, 'days')).toBeNull();
  });

  it('formats signed SLA durations with operational context', () => {
    expect(formatRelativeDurationMinutes(-90.25)).toBe('1 hr 30 min overdue');
    expect(formatRelativeDurationMinutes(12.5)).toBe('13 min remaining');
    expect(formatRelativeDurationMinutes(null)).toBe('No target');
  });

  it('handles invalid values and preserves a sign for generic durations', () => {
    expect(formatDurationMinutes(Number.NaN)).toBe('N/A');
    expect(formatDurationSeconds(-90)).toBe('-2 min');
    expect(formatDurationMinutes(-45)).toBe('-45 min');
  });
});
