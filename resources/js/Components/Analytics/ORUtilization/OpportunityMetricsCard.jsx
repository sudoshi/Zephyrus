import React from 'react';
import PropTypes from 'prop-types';
import { Card } from '@/Components/ui/flowbite';
import { TrendingUp, Target, Clock } from 'lucide-react';

/**
 * Component for displaying opportunity metrics in the OR Utilization Dashboard
 */
const OpportunityMetricsCard = ({ 
  utilizationGap, 
  potentialAdditionalCases, 
  targetUtilization,
  currentUtilization,
  className = ''
}) => {
  // Format values for display
  const pct = (value) => (value == null ? 'Not recorded' : `${value.toFixed(1)}%`);
  const formattedUtilizationGap = pct(utilizationGap);
  const formattedCurrentUtilization = pct(currentUtilization);
  const formattedTargetUtilization = pct(targetUtilization);
  
  // Determine color based on utilization gap
  const getGapColor = (gap) => {
    if (gap == null) return 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
    if (gap <= 0) return 'text-healthcare-success dark:text-healthcare-success-dark';
    if (gap <= 5) return 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
    if (gap <= 10) return 'text-healthcare-warning dark:text-healthcare-warning-dark';
    return 'text-healthcare-critical dark:text-healthcare-critical-dark';
  };
  
  const gapColor = getGapColor(utilizationGap);
  
  // Calculate progress percentage
  const progressPercentage = currentUtilization && targetUtilization ? 
    Math.min(100, (currentUtilization / targetUtilization) * 100) : 
    0;
  
  return (
    <Card className={`healthcare-card ${className}`}>
      <div className="flex items-center mb-4">
        <Target className="h-5 w-5 mr-2 text-healthcare-primary dark:text-healthcare-primary-dark" />
        <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Opportunity Assessment
        </h3>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        {/* Utilization Gap */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <TrendingUp className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Utilization Gap
            </span>
          </div>
          <div className={`text-2xl font-semibold ${gapColor}`}>
            {formattedUtilizationGap}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Target - Current
          </div>
        </div>
        
        {/* Potential Additional Cases */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <Clock className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Potential Cases
            </span>
          </div>
          <div className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {potentialAdditionalCases ?? 'Not recorded'}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Estimated additional cases per month at the target
          </div>
        </div>
        
        {/* Progress to Target */}
        <div className="col-span-2 bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <Target className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Progress to Target
            </span>
          </div>
          <div className="flex items-center">
            <div className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark mr-2">
              {formattedCurrentUtilization} / {formattedTargetUtilization}
            </div>
          </div>
          <div className="w-full bg-healthcare-border dark:bg-healthcare-border-dark rounded-full h-2.5 mt-2">
            <div 
              className="bg-healthcare-primary dark:bg-healthcare-primary-dark h-2.5 rounded-full" 
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
        </div>
      </div>
    </Card>
  );
};

OpportunityMetricsCard.propTypes = {
  utilizationGap: PropTypes.number,
  potentialAdditionalCases: PropTypes.number,
  targetUtilization: PropTypes.number,
  currentUtilization: PropTypes.number,
  className: PropTypes.string
};

export default OpportunityMetricsCard;
