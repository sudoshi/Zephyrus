import React from 'react';
import PropTypes from 'prop-types';
import { Card } from '@/Components/ui/flowbite';
import { Clock, BarChart2, TrendingUp, Users } from 'lucide-react';
import { formatDurationMinutes } from '@/lib/duration';

/**
 * Component for displaying efficiency metrics in the OR Utilization Dashboard
 */
const EfficiencyMetricsCard = ({ 
  efficiencyRatio, 
  casesPerDay, 
  turnoverTime, 
  caseDuration,
  className = ''
}) => {
  // Format values for display
  const formattedEfficiencyRatio = efficiencyRatio == null ? 'Not recorded' : `${efficiencyRatio.toFixed(1)}%`;
  const formattedCasesPerDay = casesPerDay == null ? 'Not recorded' : casesPerDay.toFixed(1);
  const formattedTurnoverTime = formatDurationMinutes(turnoverTime, 'Not recorded');
  const formattedCaseDuration = formatDurationMinutes(caseDuration, 'Not recorded');
  
  // Determine color based on efficiency ratio
  const getEfficiencyColor = (ratio) => {
    if (ratio == null) return 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
    if (ratio >= 85) return 'text-healthcare-success dark:text-healthcare-success-dark';
    if (ratio >= 75) return 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
    if (ratio >= 65) return 'text-healthcare-warning dark:text-healthcare-warning-dark';
    return 'text-healthcare-critical dark:text-healthcare-critical-dark';
  };
  
  const efficiencyColor = getEfficiencyColor(efficiencyRatio);
  
  return (
    <Card className={`healthcare-card ${className}`}>
      <div className="flex items-center mb-4">
        <BarChart2 className="h-5 w-5 mr-2 text-healthcare-primary dark:text-healthcare-primary-dark" />
        <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Efficiency Metrics
        </h3>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        {/* Efficiency Ratio */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <TrendingUp className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Efficiency Ratio
            </span>
          </div>
          <div className={`text-2xl font-semibold ${efficiencyColor}`}>
            {formattedEfficiencyRatio}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Case time / (Case time + Turnover)
          </div>
        </div>
        
        {/* Cases Per Day */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <Users className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Cases Per Day
            </span>
          </div>
          <div className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {formattedCasesPerDay}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Average per room
          </div>
        </div>
        
        {/* Turnover Time */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <Clock className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Avg Turnover Time
            </span>
          </div>
          <div className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {formattedTurnoverTime}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Time between cases
          </div>
        </div>
        
        {/* Case Duration */}
        <div className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark p-3 rounded-md">
          <div className="flex items-center mb-1">
            <Clock className="h-4 w-4 mr-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
            <span className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Avg Case Duration
            </span>
          </div>
          <div className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {formattedCaseDuration}
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
            Time in OR
          </div>
        </div>
      </div>
    </Card>
  );
};

EfficiencyMetricsCard.propTypes = {
  efficiencyRatio: PropTypes.number,
  casesPerDay: PropTypes.number,
  turnoverTime: PropTypes.number,
  caseDuration: PropTypes.number,
  className: PropTypes.string
};

export default EfficiencyMetricsCard;
