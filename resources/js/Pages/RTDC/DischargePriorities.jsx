import React, { useState, useMemo } from 'react';
import { Link, router } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { EncounterFilterNotice } from '@/Components/Operations/EncounterFilterNotice';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { formatDurationHours } from '@/lib/duration';
import { ReadinessVector } from '@/Components/Ancillary';

const OWNER_LINK = 'text-healthcare-primary underline underline-offset-2 dark:text-healthcare-primary-dark';
const PAGE_HEADING = {
  title: 'Discharge Priorities',
  subtitle: 'Ranking estimated from length of stay, open barriers and acuity. It is not a clinical assessment.',
};

// The server's Rapid / Steady / Slow compares length of stay with the expected
// stay and counts open barriers; it does not observe the patient improving.
const READINESS_LABEL = {
  Rapid: 'Well past expected stay',
  Steady: 'Past expected stay',
  Slow: 'Not yet ready',
};

const DischargeBoard = (payload) => {
  const [selectedHospital, setSelectedHospital] = useState('all');
  const [selectedService, setSelectedService] = useState('all');
  const [selectedUnit, setSelectedUnit] = useState('all');

  // Filter patients based on selected filters
  const filteredPriorityPatients = useMemo(() => {
    const filterPatients = (patients) => {
      return patients.filter(patient => {
        const hospitalMatch = selectedHospital === 'all' || patient.hospital === selectedHospital;
        const serviceMatch = selectedService === 'all' || patient.service === selectedService;
        const unitMatch = selectedUnit === 'all' || patient.unit === selectedUnit;
        return hospitalMatch && serviceMatch && unitMatch;
      });
    };

    return {
      priority1: filterPatients(payload.priority1),
      priority2: filterPatients(payload.priority2),
      priority3: filterPatients(payload.priority3),
      priority4: filterPatients(payload.priority4)
    };
  }, [payload, selectedHospital, selectedService, selectedUnit]);

  const FilterSelect = ({ label, value, onChange, options }) => (
    <div className="flex items-center space-x-2">
      <label htmlFor={`discharge-${label}`} className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
        {label}
      </label>
      <select
        id={`discharge-${label}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border-healthcare-border dark:border-healthcare-border-dark bg-healthcare-surface dark:bg-healthcare-surface-dark text-sm focus:ring-healthcare-primary focus:border-healthcare-primary"
      >
        <option value="all">All {label}s</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );

  const PrioritySection = ({ priority, patients, description, icon, color }) => (
    <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-md p-3 border border-healthcare-border dark:border-healthcare-border-dark h-[calc(35vh-2rem)]">
      <div className="flex items-center mb-2">
        <div className={`p-1.5 rounded-lg ${color} mr-2`}>
          <Icon icon={icon} className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              Priority {priority}
            </h3>
            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              {patients.length} of {payload.totals[priority]} patients
            </span>
          </div>
          <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark truncate">
            {description}
          </p>
        </div>
      </div>
      <div className="h-[calc(35vh-6rem)] overflow-y-auto">
        <div className="space-y-2">
          {patients.length === 0 ? (
            <p className="p-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              {payload.totals[priority] > 0 ? 'No listed patient matches these filters.' : 'No patients in this tier.'}
            </p>
          ) : null}
          {patients.map((patient) => (
            <div
              key={patient.id}
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4 border border-healthcare-border dark:border-healthcare-border-dark hover:shadow-md transition-shadow duration-300"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    {patient.label}
                  </h4>
                  <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    {patient.hospital}
                  </p>
                  <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    {patient.service} • {patient.unit}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    LOS: {formatDurationHours(patient.los == null ? null : Number(patient.los) * 24)} / {formatDurationHours(patient.expectedLos == null ? null : Number(patient.expectedLos) * 24)}
                  </p>
                  <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    Unit capacity: {patient.unitCapacity ?? 'Not recorded'}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className={`rounded-full border px-2 py-1 text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark ${
                  {
                    'Rapid': 'border-healthcare-success/50 bg-healthcare-success/10 dark:border-healthcare-success-dark/50 dark:bg-healthcare-success/20',
                    'Steady': 'border-healthcare-info/50 bg-healthcare-info/10 dark:border-healthcare-info-dark/50 dark:bg-healthcare-info/20',
                    'Slow': 'border-healthcare-warning/50 bg-healthcare-warning/10 dark:border-healthcare-warning-dark/50 dark:bg-healthcare-warning/20'
                  }[patient.improvement]
                }`}>
                  {READINESS_LABEL[patient.improvement] ?? 'Readiness not estimated'}
                </span>
                <span className={`rounded-full border px-2 py-1 text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark ${
                  {
                    'Low': 'border-healthcare-success/50 bg-healthcare-success/10 dark:border-healthcare-success-dark/50 dark:bg-healthcare-success/20',
                    'Medium': 'border-healthcare-warning/50 bg-healthcare-warning/10 dark:border-healthcare-warning-dark/50 dark:bg-healthcare-warning/20',
                    'High': 'border-healthcare-critical/50 bg-healthcare-critical/10 dark:border-healthcare-critical-dark/50 dark:bg-healthcare-critical/20'
                  }[patient.risk]
                }`}>
                  {patient.risk} discharge risk
                </span>
              </div>
              {(Array.isArray(patient.readiness) ? patient.readiness : [patient.imaging, patient.lab].filter(Boolean)).length > 0 ? (
                <div className="mt-3">
                  <ReadinessVector axes={Array.isArray(patient.readiness) ? patient.readiness : [patient.imaging, patient.lab].filter(Boolean)} variant="compact" onDrill={(href) => router.visit(href)} />
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {patient.transport ? (
                  <Link href={patient.transport.href} className={OWNER_LINK}>
                    Discharge transport: {patient.transport.status.replaceAll('_', ' ')}
                  </Link>
                ) : null}
                {patient.staffingHref ? (
                  <Link href={patient.staffingHref} className={OWNER_LINK}>{patient.unit} staffing</Link>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <RTDCPageLayout {...PAGE_HEADING}>
      <div className="mb-3 space-y-3">
        <EncounterFilterNotice
          encounterId={payload.encounterId}
          found={[1, 2, 3, 4].some((tier) => payload[`priority${tier}`].length > 0)}
          missing="the active inpatient list"
          allHref="/rtdc/predictions/discharge"
        />
        <div className="flex flex-wrap gap-2">
          <FilterSelect
            label="Hospital"
            value={selectedHospital}
            onChange={setSelectedHospital}
            options={payload.hospitals}
          />
          <FilterSelect
            label="Service"
            value={selectedService}
            onChange={setSelectedService}
            options={payload.services}
          />
          <FilterSelect
            label="Unit"
            value={selectedUnit}
            onChange={setSelectedUnit}
            options={payload.units}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <PrioritySection
          priority={1}
          patients={filteredPriorityPatients.priority1}
          description="Units at 90% capacity or above with patients past expected stay"
          icon="heroicons:exclamation-circle"
          color="bg-healthcare-critical dark:bg-healthcare-critical-dark"
        />
        <PrioritySection
          priority={2}
          patients={filteredPriorityPatients.priority2}
          description="Units below 90% capacity with patients well past expected stay"
          icon="heroicons:arrow-trending-up"
          color="bg-healthcare-success dark:bg-healthcare-success-dark"
        />
        <PrioritySection
          priority={3}
          patients={filteredPriorityPatients.priority3}
          description="Units approaching or above 80% capacity"
          icon="heroicons:chart-bar"
          color="bg-healthcare-warning dark:bg-healthcare-warning-dark"
        />
        <PrioritySection
          priority={4}
          patients={filteredPriorityPatients.priority4}
          description="To be reevaluated after 2 PM"
          icon="heroicons:clock"
          color="bg-healthcare-info dark:bg-healthcare-info-dark"
        />
      </div>
    </RTDCPageLayout>
  );
};

const DischargePriorities = (props) => (Array.isArray(props.priority1) ? <DischargeBoard {...props} /> : (
  <RTDCPageLayout {...PAGE_HEADING}>
    <OperationalDataError title="Discharge priorities unavailable" onRetry={() => router.reload()} />
  </RTDCPageLayout>
));

export default DischargePriorities;
