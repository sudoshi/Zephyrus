import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';
import { Plus, Search } from 'lucide-react';
import { CycleList } from './CycleList';
import { CYCLE_STATUS } from './cycleRecord';

// ISO dates compare correctly as text; a cycle without a date goes last either way.
const byTarget = (a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999');
const byStart = (a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? '');

const Index = ({ cycles }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('targetDate');
  const { refresh } = useSnapshotRefresh(['cycles']);

  const term = searchTerm.trim().toLowerCase();
  const filteredCycles = (cycles ?? [])
    .filter((cycle) => `${cycle.title} ${cycle.objective ?? ''}`.toLowerCase().includes(term)
      && (statusFilter === 'all' || cycle.status === statusFilter))
    .sort(sortBy === 'targetDate' ? byTarget : byStart);

  return (
    <DashboardLayout>
      <Head title="PDSA Cycles" />

      <div className="p-4">
        <div className="healthcare-card">
          <div className="border-b border-healthcare-border dark:border-healthcare-border-dark p-6">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-semibold">PDSA Cycles</h1>
              <Link
                href="/improvement/pdsa/create"
                className="inline-flex items-center gap-2 rounded-md bg-healthcare-primary px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-healthcare-primary-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New PDSA Cycle
              </Link>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Search cycles"
                  placeholder="Search cycles..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="healthcare-input pl-9 w-full"
                />
              </div>
              <select
                aria-label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="healthcare-input"
              >
                <option value="all">All Statuses</option>
                {Object.entries(CYCLE_STATUS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <select
                aria-label="Sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="healthcare-input"
              >
                <option value="targetDate">Sort by Target Date</option>
                <option value="startedAt">Sort by Newest Start</option>
              </select>
            </div>
          </div>

          <div className="p-6">
            {!cycles && <OperationalDataError title="PDSA cycles could not be loaded" onRetry={refresh} />}
            {cycles && filteredCycles.length === 0 && (
              <div className="text-center py-12 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                {cycles.length === 0
                  ? 'No PDSA cycles are recorded. Start one with “New PDSA Cycle”.'
                  : 'No PDSA cycles match your search and filters.'}
              </div>
            )}
            <CycleList cycles={filteredCycles} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Index;
