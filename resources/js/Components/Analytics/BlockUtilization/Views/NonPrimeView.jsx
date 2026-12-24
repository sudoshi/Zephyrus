import React from 'react';
import { ResponsivePie } from '@nivo/pie';
import { ResponsiveLine } from '@nivo/line';
import MetricCard from '@/Components/ui/MetricCard';
import Panel from '@/Components/ui/Panel';
import { resolveFilteredBlockMetrics } from './filterMetrics';

const TREND_COLOR = {
  Improving: 'text-healthcare-success dark:text-healthcare-success-dark',
  Declining: 'text-healthcare-warning dark:text-healthcare-warning-dark',
  Unchanged: 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark',
};

const NonPrimeView = ({ filters, data }) => {
  const { metrics, filterLabel } = resolveFilteredBlockMetrics(data, filters);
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

  // Prepare data for pie chart
  const pieChartData = [
    {
      id: 'Prime Time',
      label: 'Prime Time',
      value: 100 - metrics.nonPrimePercentage,
      color: '#3B82F6'
    },
    {
      id: 'Non-Prime Time',
      label: 'Non-Prime Time',
      value: metrics.nonPrimePercentage,
      color: '#8B5CF6'
    }
  ];

  // Prepare data for line chart
  const lineChartData = [
    {
      id: 'Non-Prime Time Trend',
      color: '#8B5CF6',
      data: data.nonPrimeData.trend
    }
  ];

  return (
    <div className="animate-fadeIn">
      {filterLabel && (
        <div className="mb-3 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Filtered scope: <span className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{filterLabel}</span>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <MetricCard 
          title="Non-Prime Time" 
          value={formatPercentage(metrics.nonPrimePercentage)} 
          icon="clock"
          iconColor="text-healthcare-info dark:text-healthcare-info-dark"
          isSubpanel={true}
        />
        <MetricCard 
          title="Weekend Cases" 
          value={data.nonPrimeData.weekendCases ?? 'Not recorded'} 
          icon="calendar"
          iconColor="text-blue-500"
          isSubpanel={true}
        />
        <MetricCard 
          title="After Hours Cases" 
          value={data.nonPrimeData.afterHoursCases ?? 'Not recorded'} 
          icon="moon"
          iconColor="text-emerald-500"
          isSubpanel={true}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Non-Prime Time Distribution" isSubpanel={true} dropLightIntensity="medium">
          <div className="h-80">
            <ResponsivePie
              data={pieChartData}
              margin={{ top: 40, right: 80, bottom: 80, left: 80 }}
              innerRadius={0.5}
              padAngle={0.7}
              cornerRadius={3}
              activeOuterRadiusOffset={8}
              borderWidth={1}
              borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
              arcLinkLabelsSkipAngle={10}
              arcLinkLabelsTextColor="var(--color-gray-700)"
              arcLinkLabelsThickness={2}
              arcLinkLabelsColor={{ from: 'color' }}
              arcLabelsSkipAngle={10}
              arcLabelsTextColor={{ from: 'color', modifiers: [['darker', 2]] }}
              legends={[
                {
                  anchor: 'bottom',
                  direction: 'row',
                  justify: false,
                  translateX: 0,
                  translateY: 56,
                  itemsSpacing: 0,
                  itemWidth: 100,
                  itemHeight: 18,
                  itemTextColor: 'var(--color-gray-700)',
                  itemDirection: 'left-to-right',
                  itemOpacity: 1,
                  symbolSize: 18,
                  symbolShape: 'circle',
                  effects: [
                    {
                      on: 'hover',
                      style: {
                        itemTextColor: 'var(--color-gray-900)'
                      }
                    }
                  ]
                }
              ]}
              theme={{
                text: {
                  fill: 'var(--color-gray-700)'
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

        <Panel title="Non-Prime Time Trend" isSubpanel={true} dropLightIntensity="medium">
          <div className="h-80">
            <ResponsiveLine
              data={lineChartData}
              margin={{ top: 10, right: 30, bottom: 50, left: 60 }}
              xScale={{ type: 'point' }}
              yScale={{ 
                type: 'linear', 
                min: 'auto', 
                max: 'auto', 
                stacked: false, 
                reverse: false 
              }}
              yFormat=" >-.2f"
              curve="monotoneX"
              axisTop={null}
              axisRight={null}
              axisBottom={{
                orient: 'bottom',
                tickSize: 5,
                tickPadding: 5,
                tickRotation: -45,
                legend: 'Date',
                legendOffset: 40,
                legendPosition: 'middle',
                tickTextColor: 'var(--color-gray-700)',
                legendColor: 'var(--color-gray-700)'
              }}
              axisLeft={{
                orient: 'left',
                tickSize: 5,
                tickPadding: 5,
                tickRotation: 0,
                legend: 'Non-Prime Time (%)',
                legendOffset: -40,
                legendPosition: 'middle',
                tickTextColor: 'var(--color-gray-700)',
                legendColor: 'var(--color-gray-700)'
              }}
              colors={['#6366f1']}
              pointSize={10}
              pointColor={{ theme: 'background' }}
              pointBorderWidth={2}
              pointBorderColor={{ from: 'serieColor' }}
              pointLabelYOffset={-12}
              useMesh={true}
              legends={[
                {
                  anchor: 'top-right',
                  direction: 'column',
                  justify: false,
                  translateX: 0,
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
                }
              }}
            />
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Service Non-Prime Time Details" isSubpanel={true} dropLightIntensity="medium">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              <thead className="bg-healthcare-background dark:bg-healthcare-background-dark">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">
                    Service
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">
                    Non-Prime %
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">
                    Prime %
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">
                    Change, Later vs. Earlier Half
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-healthcare-surface dark:bg-healthcare-surface-dark divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                {data.serviceNonPrime && Object.entries(data.serviceNonPrime).map(([service, row], index) => (
                  <tr key={index} className="hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      {service}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {row.nonPrime}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {row.prime}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {row.trend === null ? 'Not recorded' : (
                        <span className={`inline-flex items-center tabular-nums ${TREND_COLOR[row.status]}`}>{row.trend}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {row.status === null ? 'Not recorded' : (
                        <span className={`text-xs font-semibold ${TREND_COLOR[row.status]}`}>{row.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default NonPrimeView;
