import React from 'react';
import { ResponsiveLine } from '@nivo/line';
import MetricCard from '@/Components/ui/MetricCard';
import Panel from '@/Components/ui/Panel';
import { resolveFilteredBlockMetrics } from './filterMetrics';

const TrendView = ({ filters, data }) => {
  const { metrics, filterLabel } = resolveFilteredBlockMetrics(data, filters);
  const scaleFactor =
    filterLabel && data.overallMetrics?.totalBlockUtilization > 0
      ? metrics.totalBlockUtilization / data.overallMetrics.totalBlockUtilization
      : 1;
  const scalePoints = (pts) =>
    scaleFactor === 1
      ? pts
      : pts.map((pt) => ({
          ...pt,
          y: typeof pt.y === 'number' ? Number((pt.y * scaleFactor).toFixed(1)) : pt.y,
        }));

  // Prepare data for the line chart
  const lineChartData = [
    {
      id: 'In-Block Utilization',
      color: '#3B82F6',
      data: scalePoints(data.trendData.inBlock)
    },
    {
      id: 'Total Block Utilization',
      color: '#10B981',
      data: scalePoints(data.trendData.total)
    }
  ];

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

      <div className="grid grid-cols-1 gap-6">
        <Panel title="Utilization Trends" dropLightIntensity="medium">
          <div className="h-96">
            <ResponsiveLine
              data={lineChartData}
              margin={{ top: 10, right: 110, bottom: 50, left: 60 }}
              xScale={{ 
                type: 'time',
                format: '%Y-%m-%d',
                useUTC: false,
                precision: 'day' 
              }}
              xFormat="time:%Y-%m-%d"
              yScale={{ 
                type: 'linear', 
                min: 'auto', 
                max: 'auto', 
                stacked: false, 
                reverse: false 
              }}
              yFormat=" >-.1f"
              axisTop={null}
              axisRight={null}
              axisBottom={{
                format: '%b %d',
                tickValues: 'every 2 weeks',
                legend: 'Date',
                legendOffset: 36,
                legendPosition: 'middle',
                tickTextColor: 'var(--color-gray-700)',
                legendColor: 'var(--color-gray-700)'
              }}
              axisLeft={{
                legend: 'Utilization (%)',
                legendOffset: -40,
                legendPosition: 'middle',
                tickTextColor: 'var(--color-gray-700)',
                legendColor: 'var(--color-gray-700)'
              }}
              pointSize={10}
              pointColor={{ theme: 'background' }}
              pointBorderWidth={2}
              pointBorderColor={{ from: 'serieColor' }}
              pointLabelYOffset={-12}
              useMesh={true}
              legends={[
                {
                  anchor: 'bottom-right',
                  direction: 'column',
                  justify: false,
                  translateX: 100,
                  translateY: 0,
                  itemsSpacing: 0,
                  itemDirection: 'left-to-right',
                  itemWidth: 80,
                  itemHeight: 20,
                  itemOpacity: 0.75,
                  symbolSize: 12,
                  symbolShape: 'circle',
                  symbolBorderColor: 'rgba(0, 0, 0, .5)',
                  itemTextColor: 'var(--color-gray-700)',
                  effects: [
                    {
                      on: 'hover',
                      style: {
                        itemBackground: 'rgba(0, 0, 0, .03)',
                        itemOpacity: 1
                      }
                    }
                  ]
                }
              ]}
              theme={{
                axis: {
                  ticks: {
                    text: {
                      fill: 'var(--color-gray-600)'
                    },
                    line: {
                      stroke: 'var(--color-gray-400)'
                    }
                  },
                  legend: {
                    text: {
                      fill: 'var(--color-gray-600)'
                    }
                  }
                },
                grid: {
                  line: {
                    stroke: 'var(--color-gray-200)'
                  }
                },
                legends: {
                  text: {
                    fill: 'var(--color-gray-600)'
                  }
                },
                tooltip: {
                  container: {
                    background: 'var(--color-gray-100)',
                    color: 'var(--color-gray-800)'
                  }
                }
              }}
            />
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold mb-4 dark:text-white">Utilization by Location</h2>
          <div className="space-y-4">
            {Object.keys(data.sites).map((siteName, index) => {
              const site = data.sites[siteName];
              return (
                <div key={index} className="border-b pb-3 last:border-0">
                  <div className="flex justify-between mb-2">
                    <h3 className="font-medium">{siteName}</h3>
                    <span className="text-healthcare-info dark:text-healthcare-info-dark">{site.metrics.inBlockUtilization}</span>
                  </div>
                  <div className="w-full bg-healthcare-border dark:bg-healthcare-border-dark rounded-full h-2.5">
                    <div
                      className="bg-healthcare-info dark:bg-healthcare-info-dark h-2.5 rounded-full"
                      style={{ width: site.metrics.inBlockUtilization }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold mb-4 dark:text-white">Non-Prime Time Trend</h2>
          <div className="h-64">
            <ResponsiveLine
              data={[
                {
                  id: 'Non-Prime Time',
                  color: '#8B5CF6',
                  data: data.nonPrimeTimeTrendData
                }
              ]}
              margin={{ top: 10, right: 30, bottom: 50, left: 60 }}
              xScale={{ 
                type: 'time',
                format: '%Y-%m-%d',
                useUTC: false,
                precision: 'day' 
              }}
              xFormat="time:%Y-%m-%d"
              yScale={{ 
                type: 'linear', 
                min: 'auto', 
                max: 'auto', 
                stacked: false, 
                reverse: false 
              }}
              yFormat=" >-.1f"
              axisTop={null}
              axisRight={null}
              axisBottom={{
                format: '%b %d',
                tickValues: 5,
                legend: 'Date',
                legendOffset: 36,
                legendPosition: 'middle'
              }}
              axisLeft={{
                legend: 'Non-Prime Time (%)',
                legendOffset: -40,
                legendPosition: 'middle'
              }}
              enableGridX={false}
              curve="monotoneX"
              colors={['#8B5CF6']}
              pointSize={8}
              pointColor={{ theme: 'background' }}
              pointBorderWidth={2}
              pointBorderColor={{ from: 'serieColor' }}
              pointLabelYOffset={-12}
              useMesh={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrendView;
