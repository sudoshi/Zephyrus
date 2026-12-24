import React from 'react';
import PropTypes from 'prop-types';
import { Link } from '@inertiajs/react';
import { ArrowRight, CheckCircle, CircleDashed, CircleSlash, Clock } from 'lucide-react';
import { CYCLE_STATUS, NOT_RECORDED, formatDay, formatMoment } from './cycleRecord';

const STATUS_ICON = { planned: CircleDashed, active: Clock, completed: CheckCircle, abandoned: CircleSlash };

export const CycleStatus = ({ status }) => {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;
  const tone = status === 'active'
    ? 'text-healthcare-info bg-healthcare-info/10 dark:text-healthcare-info-dark dark:bg-healthcare-info-dark/20'
    : 'text-healthcare-text-secondary bg-healthcare-background dark:text-healthcare-text-secondary-dark dark:bg-healthcare-background-dark';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${tone}`}>
      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{CYCLE_STATUS[status] ?? NOT_RECORDED}</span>
    </span>
  );
};

CycleStatus.propTypes = { status: PropTypes.string };

/** The one cycle list: PDSA Cycles shows every status, Active Cycles only the active ones. */
export const CycleList = ({ cycles }) => (
  <div className="space-y-4">
    {cycles.map((cycle) => (
      <div key={cycle.id} className="healthcare-card">
        <div className="flex justify-between items-start gap-4">
          <div className="min-w-0 space-y-2">
            <h3 className="text-lg font-medium">{cycle.title}</h3>
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              {cycle.objective ?? 'Objective not recorded'}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              <CycleStatus status={cycle.status} />
              <span>Target: {formatDay(cycle.targetDate)}</span>
              <span>Started: {formatMoment(cycle.startedAt)}</span>
              {cycle.completedAt && <span>Completed: {formatMoment(cycle.completedAt)}</span>}
              <span>Unit: {cycle.unit ?? NOT_RECORDED}</span>
              <span>Owner: {cycle.owner ?? NOT_RECORDED}</span>
            </div>
          </div>
          <Link
            href={`/improvement/pdsa/${cycle.id}`}
            aria-label={`View details: ${cycle.title}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-healthcare-border px-4 py-2 text-sm font-medium text-healthcare-text-primary transition-colors duration-200 hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
          >
            View Details
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    ))}
  </div>
);

CycleList.propTypes = {
  cycles: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.number.isRequired,
    title: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired,
    objective: PropTypes.string,
    owner: PropTypes.string,
    unit: PropTypes.string,
    startedAt: PropTypes.string,
    completedAt: PropTypes.string,
    targetDate: PropTypes.string,
  })).isRequired,
};
