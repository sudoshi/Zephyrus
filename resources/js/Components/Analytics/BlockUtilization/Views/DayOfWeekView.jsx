import React from 'react';
import { ResponsiveBar } from '@nivo/bar';
import { MetricCard, Panel } from '@/Components/ui';
import { resolveFilteredBlockMetrics } from './filterMetrics';

const DayOfWeekView = ({ filters, data }) => {
  const { metrics, filterLabel } = resolveFilteredBlockMetrics(data, filters);
  const scaleFactor =
    filterLabel && data.overallMetrics?.totalBlockUtilization > 0
      ? metrics.totalBlockUtilization / data.overallMetrics.totalBlockUtilization
      : 1;
  // Helper function to format percentages
  const formatPercentage = (value) => {
    if (typeof value === 'number') {
      return `${value.toFixed(1)}%`;
    } else if (typeof value === 'string') {
      // If it's already a string, just return it (it might already have % sign)
      return value;
    }
    return 'N/A';
  };

  return (
    <div className="animate-fadeIn">
      {filterLabel && (
        <div className="mb-3 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Filtered scope: <span className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{filterLabel}</span>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <MetricCard 
          title="In-Block Utilization" 
          value={formatPercentage(metrics.inBlockUtilization)} 
          icon="chart-bar"
          iconColor="text-blue-500"
          isSubpanel={true}
        />
        <MetricCard 
          title="Total Block Utilization" 
          value={formatPercentage(metrics.totalBlockUtilization)} 
          icon="chart-pie"
          iconColor="text-emerald-500"
          isSubpanel={true}
        />
        <MetricCard 
          title="Non-Prime Time" 
          value={formatPercentage(metrics.nonPrimePercentage)} 
          icon="clock"
          iconColor="text-healthcare-info dark:text-healthcare-info-dark"
          isSubpanel={true}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Day of Week Utilization">
          <div className="h-80">
            <ResponsiveBar
              data={data.dayOfWeekData.map(day => ({
                day: day.name,
                utilization: Number((day.utilization * scaleFactor).toFixed(1)),
              }))}
              keys={['utilization']}
              indexBy="day"
              margin={{ top: 10, right: 30, bottom: 50, left: 60 }}
              padding={0.3}
              valueScale={{ type: 'linear' }}
              indexScale={{ type: 'band', round: true }}
              colors={['#3B82F6']}
              borderColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
              axisTop={null}
              axisRight={null}
              axisBottom={{
                tickSize: 5,
                tickPadding: 5,
                tickRotation: 0,
                legend: 'Day of Week',
                legendPosition: 'middle',
                legendOffset: 32,
                truncateTickAt: 0
              }}
              axisLeft={{
                tickSize: 5,
                tickPadding: 5,
                tickRotation: 0,
                legend: 'Utilization (%)',
                legendPosition: 'middle',
                legendOffset: -40,
                truncateTickAt: 0
              }}
              labelSkipWidth={12}
              labelSkipHeight={12}
              labelTextColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
              role="application"
              ariaLabel="Day of week utilization chart"
              barAriaLabel={e => e.id + ": " + e.formattedValue + " on " + e.indexValue}
            />
          </div>
        </Panel>

        <Panel title="Daily Breakdown">
          <div className="space-y-4">
            {data.dayOfWeekData.map((day, index) => (
              <div key={index} className="border-b pb-3 last:border-0">
                <div className="flex justify-between mb-2">
                  <h3 className="font-medium dark:text-white">{day.name}</h3>
                  <span className="tabular-nums text-healthcare-info dark:text-healthcare-info-dark">{formatPercentage(day.utilization)}</span>
                </div>
                <div className="w-full bg-healthcare-border dark:bg-healthcare-border-dark rounded-full h-2.5">
                  <div 
                    className="h-2.5 rounded-full bg-healthcare-info dark:bg-healthcare-info-dark"
                    style={{ width: `${day.utilization}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default DayOfWeekView;
