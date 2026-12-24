import { fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, useState, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
const reload = vi.hoisted(() => vi.fn());

vi.mock('@inertiajs/react', () => ({
  Head: () => null,
  Link: ({ children, ...props }: { children?: ReactNode }) => createElement('a', props, children),
  router: { reload, on: () => () => undefined },
  usePage: () => ({ props: { auth: { user: null }, flash: {} } }),
  useForm: (initial: Record<string, string>) => {
    const [data, setAll] = useState(initial);
    return {
      data, post, processing: false, errors: {},
      setData: (key: string, value: string) => setAll((current) => ({ ...current, [key]: value })),
    };
  },
}));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

import Active from '@/Pages/Improvement/Active';
import Bottlenecks from '@/Pages/Improvement/Bottlenecks';
import Library from '@/Pages/Improvement/Library';
import Opportunities from '@/Pages/Improvement/Opportunities';
import Create from '@/Pages/Improvement/PDSA/Create';
import Index from '@/Pages/Improvement/PDSA/Index';
import Show from '@/Pages/Improvement/PDSA/Show';
import RootCause from '@/Pages/Improvement/RootCause';

const cycle = {
  id: 7, title: 'Earlier discharge orders', status: 'active', owner: null, unit: '5 West',
  objective: 'Cut delay from 85 to 60 minutes.', rationale: null, prediction: null,
  startedAt: '2026-12-01T12:00:00Z', completedAt: null, targetDate: '2027-02-01', updatedAt: '2026-12-20T12:00:00Z',
};
const barrier = {
  barrierId: 3, category: 'logistical', reasonCode: 'RAD_READ_QUEUE', label: 'Read queue', status: 'open',
  description: 'Patient in 512 is waiting', owner: null, unitLabel: '5 West', department: 'rad', openedAt: '2026-12-22T12:00:00Z',
};
const checks = [
  { key: 'long_stay', label: 'Inpatient stays against the GMLOS reference', evaluated: 12 },
  { key: 'blocked_beds', label: 'Blocked beds in the latest unit census', evaluated: 0 },
];
const row = {
  rank: 1, type: 'Blocked / Out-of-Service Beds', location: 'ICU', count: 3, countUnit: 'beds', measure: null,
  basis: 'Blocked beds in the latest census.', observedAt: '2026-12-23T12:00:00Z', stressScore: 2, impactScore: 43,
};
const sampleCause = {
  rank: 1, type: 'Discharge Documentation Delays', location: 'Med-Surg', impactedPatients: 14, score: 76.6,
  impactDetails: 'ICU Backlog (4)', avgDelay: '4.2 hrs', stressLevel: 3, weekTrend: 12, causes: ['Pharmacy staffing gap'],
};

function draftFrom(link: HTMLElement): URLSearchParams {
  const url = new URL(link.getAttribute('href') ?? '', 'https://zephyrus.test');
  expect(url.pathname).toBe('/improvement/pdsa/create');
  return url.searchParams;
}

beforeEach(() => {
  post.mockReset();
  reload.mockReset();
});

describe('Bottlenecks', () => {
  it('names what was checked when nothing was found, and which checks had no records', () => {
    render(<Bottlenecks bottlenecks={{ bottleneckData: [], checks, stats: { active: 0, patientImpact: 0 } }} />);

    expect(screen.queryByText('Discharge Documentation Delays')).toBeNull();
    expect(screen.getByText(/No bottleneck signal was found/)).toBeVisible();
    expect(screen.getByText('Blocked beds in the latest unit census').closest('li')).toHaveTextContent('No records to check');
  });

  it('says nothing could be checked when every source is empty', () => {
    const empty = checks.map((check) => ({ ...check, evaluated: 0 }));
    render(<Bottlenecks bottlenecks={{ bottleneckData: [], checks: empty, stats: { active: 0, patientImpact: 0 } }} />);

    expect(screen.queryByText(/No bottleneck signal was found/)).toBeNull();
    expect(screen.getByText(/could not be checked/)).toBeVisible();
    expect(screen.getAllByText('Not available').length).toBeGreaterThan(0);
  });

  it('shows the count in its own unit and no trend', () => {
    render(<Bottlenecks bottlenecks={{ bottleneckData: [row], checks, stats: { active: 1, patientImpact: 0 } }} />);

    expect(screen.getByText('3 beds')).toBeVisible();
    expect(screen.queryByText(/vs last week/)).toBeNull();
    expect(screen.queryByText(/patients affected/i)).toBeNull();
  });

  it('separates a failed load from an empty one', () => {
    render(<Bottlenecks />);
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' }));
    expect(reload).toHaveBeenCalled();
  });

  it('shows resource rows only as labelled sample data', () => {
    const { rerender } = render(<Bottlenecks bottlenecks={{ bottleneckData: [row], checks, stats: { active: 1, patientImpact: 0 } }} />);
    expect(screen.getByText(/No resource utilization evidence is connected/)).toBeVisible();

    rerender(<Bottlenecks
      bottlenecks={{ bottleneckData: [row], checks, stats: { active: 1, patientImpact: 0 } }}
      sampleResources={[{ resource: 'EVS', peakTime: '10 AM', utilization: 93, target: 75, insight: 'x', staffingGap: '-4 FTEs', responseTime: '42 mins avg', completionRate: '82%', criticalAreas: ['ED'], recommendations: ['y'] }]}
    />);
    expect(screen.getByText('EVS')).toBeVisible();
    expect(screen.getByText(/Sample data/)).toBeVisible();
  });
});

describe('Root cause', () => {
  it('shows no evidence when samples are not enabled, even if rows arrive', () => {
    render(<RootCause rootCauses={[sampleCause]} />);
    expect(screen.getByText(/No root cause evidence is connected/)).toBeVisible();
    expect(screen.queryByText('Discharge Documentation Delays')).toBeNull();
  });

  it('labels the samples and offers no assistant, export or event figures', () => {
    render(<RootCause sampleEvidence rootCauses={[sampleCause]} />);
    expect(screen.getByText(/Sample data · Illustrative/)).toBeVisible();
    expect(screen.queryByText(/OCEL|AI Assistant|Export|Publish|vs last week/i)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('drafts a PDSA that says it came from a sample and carries no invented figure', () => {
    render(<RootCause sampleEvidence rootCauses={[sampleCause]} />);
    const draft = draftFrom(screen.getByRole('link', { name: /Start a PDSA draft/ }));

    expect(draft.get('title')).toBe('Discharge Documentation Delays');
    expect(draft.get('source')).toBe('sample_root_cause');
    expect(draft.get('rationale')).toMatch(/^Sample/);
    expect(draft.get('rationale')).not.toMatch(/\d/);
  });
});

describe('PDSA cycles', () => {
  it('shows recorded fields and says which are missing', () => {
    render(<Index cycles={[cycle]} />);
    expect(screen.getByText('Active', { selector: 'span' })).toBeVisible();
    expect(screen.getByText(/Feb 1, 2027/)).toBeVisible();
    expect(screen.getByText('Owner: Not recorded')).toBeVisible();
    expect(screen.queryByText(/progress|%|awaiting informatics/i)).toBeNull();
  });

  it('filters by the recorded status and puts cycles without a target last', () => {
    render(<Index cycles={[
      { ...cycle, id: 1, title: 'No target', targetDate: null },
      cycle,
      { ...cycle, id: 2, title: 'Finished', status: 'completed', targetDate: '2026-11-01' },
    ]} />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent))
      .toEqual(['Finished', 'Earlier discharge orders', 'No target']);

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'completed' } });
    expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual(['Finished']);
  });

  it('separates no cycles from a filter that matches none', () => {
    const { unmount } = render(<Index cycles={[]} />);
    expect(screen.getByText(/No PDSA cycles are recorded/)).toBeVisible();
    unmount();
    render(<Index cycles={[cycle]} />);
    fireEvent.change(screen.getByLabelText('Search cycles'), { target: { value: 'zzz' } });
    expect(screen.getByText(/No PDSA cycles match/)).toBeVisible();
  });

  it('shows real counts on Active, and no invented cycle or barrier', () => {
    render(<Active cycles={[]} cycleCounts={{ total: 3, planned: 1, active: 0, completed: 2 }} reportedBarriers={[]} />);
    expect(screen.getByText('Completed').closest('div')).toHaveTextContent('2');
    expect(screen.getByText(/No active PDSA cycles are recorded/)).toBeVisible();
    expect(screen.getByText(/No open barriers are recorded/)).toBeVisible();
    expect(screen.queryByText(/Fall Prevention|Delayed Discharge Due to Transportation|this month/)).toBeNull();
  });

  it('does not turn missing counts into zero', () => {
    render(<Active cycles={[cycle]} />);
    expect(screen.getAllByText('Not available')).toHaveLength(3);
    expect(screen.queryByText(/No open barriers are recorded/)).toBeNull();
  });

  it('drafts from a barrier without putting its free text in the address', () => {
    render(<Active cycles={[cycle]} cycleCounts={{ total: 1, planned: 0, active: 1, completed: 0 }} reportedBarriers={[barrier]} />);
    const draft = draftFrom(screen.getByRole('link', { name: /Start PDSA Cycle/ }));
    expect(draft.get('title')).toBe('Read queue: 5 West');
    expect(draft.get('source')).toBe('barrier');
    expect(draft.toString()).not.toMatch(/512|waiting/);
  });

  it('shows the plan as recorded and the other phases as not recorded', () => {
    render(<Show cycle={{ ...cycle, barriers: [barrier] }} />);
    expect(screen.getByText('Cut delay from 85 to 60 minutes.')).toBeVisible();
    expect(screen.getByText(/Do, Study and Act notes are not recorded/)).toBeVisible();
    expect(screen.getByText('Patient in 512 is waiting')).toBeVisible();
    expect(screen.queryByText(/progress|control limits|Edit Cycle|Discharge Failures/i)).toBeNull();
  });
});

describe('PDSA draft form', () => {
  it('opens blank without a draft', () => {
    render(<Create />);
    expect(screen.getByLabelText('Cycle title')).toHaveValue('');
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('fills the form, asks for a review and saves nothing until submitted', () => {
    render(<Create prefill={{ title: 'Read queue', objective: '', rationale: 'Reported barrier.', source: 'barrier' }} />);
    expect(screen.getByLabelText('Cycle title')).toHaveValue('Read queue');
    expect(screen.getByLabelText('Rationale')).toHaveValue('Reported barrier.');
    expect(screen.getByRole('note')).toHaveTextContent(/Nothing is saved until/);
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Create cycle' }));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('treats markup in a draft as text', () => {
    const hostile = '<img src=x onerror="alert(1)"><script>alert(1)</script>';
    const { container } = render(<Create prefill={{ title: hostile, objective: '', rationale: hostile, source: null }} />);
    expect(screen.getByLabelText('Cycle title')).toHaveValue(hostile);
    expect(container.querySelector('img, script')).toBeNull();
  });
});

describe('Opportunities and library', () => {
  it('links an opportunity to a draft and has no button that does nothing', () => {
    render(<Opportunities opportunities={[{ title: 'Earlier rounds', description: 'Start at 8.', department: null, priority: 'High', status: 'New' }]} />);
    const draft = draftFrom(screen.getByRole('link', { name: /Start a PDSA draft/ }));
    expect(draft.get('title')).toBe('Earlier rounds');
    expect(draft.get('rationale')).toBe('Start at 8.');
    expect(screen.getByText('Department:').parentElement).toHaveTextContent('Not recorded');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('counts recorded categories only and has no button that does nothing', () => {
    render(<Library resources={[{ title: 'Charter', description: 'x', category: 'Templates', type: 'Document', dateAdded: null }]} />);
    expect(screen.getByRole('heading', { name: 'Templates' }).closest('div')?.parentElement).toHaveTextContent('1 resource');
    expect(screen.queryByText('Guidelines')).toBeNull();
    expect(screen.getByText('Date added not recorded')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
