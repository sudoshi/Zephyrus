import React, { useMemo } from 'react';
import { ResponsiveBar } from '@/Components/ui/charts/nivo';
import MetricCard from '@/Components/ui/MetricCard';
import Panel from '@/Components/ui/Panel';

const BlockView = ({ filters, data }) => {
  // Extract filter values from the new filter structure
  const { selectedHospital, selectedLocation, selectedSpecialty, dateRange } = filters;
  
  // Filter data based on hierarchical filters
  const filteredData = useMemo(() => {
    let filteredBlockData = [...data.blockData];
    
    // Filter by hospital if selected
    if (selectedHospital) {
      filteredBlockData = filteredBlockData.filter(block => 
        block.sites && block.sites.some(site => site.includes(selectedHospital))
      );
    }
    
    // Filter by location if selected
    if (selectedLocation) {
      filteredBlockData = filteredBlockData.filter(block => 
        block.sites && block.sites.some(site => site.includes(selectedLocation))
      );
    }
    
    // Filter by specialty if selected
    if (selectedSpecialty) {
      filteredBlockData = filteredBlockData.filter(block => 
        block.specialty === selectedSpecialty
      );
    }
    
    return filteredBlockData;
  }, [selectedHospital, selectedLocation, selectedSpecialty, dateRange]);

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

  // Calculate metrics based on filtered data
  const calculateMetrics = () => {
    if (!filteredData || filteredData.length === 0) {
      return {
        totalBlocks: 0,
        averageUtilization: null,
        below70: 0
      };
    }
    
    const totalBlocks = filteredData.length;
    const totalUtilization = filteredData.reduce((sum, block) => sum + (block.utilization || 0), 0);
    const averageUtilization = totalUtilization / totalBlocks;
    
    return {
      totalBlocks,
      averageUtilization,
      below70: filteredData.filter(block => block.below70).length
    };
  };
  
  const metrics = calculateMetrics();

  // Sort blocks by utilization for the chart
  const sortedBlocks = [...filteredData].sort((a, b) => b.utilization - a.utilization).slice(0, 10);
  
  // Prepare data for the bar chart
  const barChartData = sortedBlocks.map(block => ({
    block: block.name,
    utilization: block.utilization
  }));

  return (
    <div className="animate-fadeIn">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <MetricCard 
          title="Block Groups" 
          value={metrics.totalBlocks.toString()} 
          icon="calendar-check"
          iconColor="text-healthcare-info dark:text-healthcare-info-dark"
          isSubpanel={true}
        />
        <MetricCard 
          title="Average Utilization" 
          value={formatPercentage(metrics.averageUtilization)} 
          icon="chart-pie"
          iconColor="text-emerald-500"
          isSubpanel={true}
        />
        <MetricCard 
          title="Block Groups Below 70%" 
          value={`${metrics.below70} of ${metrics.totalBlocks}`} 
          icon="arrow-up-right"
          iconColor="text-healthcare-info dark:text-healthcare-info-dark"
          isSubpanel={true}
        />
      </div>

      <Panel title="Block Group Utilization" dropLightIntensity="medium">
        <div className="h-80">
          <ResponsiveBar
            data={barChartData}
            keys={['utilization']}
            indexBy="block"
            margin={{ top: 10, right: 130, bottom: 50, left: 60 }}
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
              tickRotation: -45,
              legend: 'Block Group',
              legendPosition: 'middle',
              legendOffset: 40,
              tickColor: 'var(--color-gray-400)',
              legendColor: 'var(--color-gray-700)'
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: 0,
              legend: 'Utilization (%)',
              legendPosition: 'middle',
              legendOffset: -40,
              tickColor: 'var(--color-gray-400)',
              legendColor: 'var(--color-gray-700)'
            }}
            labelSkipWidth={12}
            labelSkipHeight={12}
            labelTextColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
            legends={[
              {
                dataFrom: 'keys',
                anchor: 'bottom-right',
                direction: 'column',
                justify: false,
                translateX: 120,
                translateY: 0,
                itemsSpacing: 2,
                itemWidth: 100,
                itemHeight: 20,
                itemDirection: 'left-to-right',
                itemOpacity: 0.85,
                symbolSize: 20,
                itemTextColor: 'var(--color-gray-700)',
                effects: [
                  {
                    on: 'hover',
                    style: {
                      itemOpacity: 1
                    }
                  }
                ]
              }
            ]}
            animate={true}
            motionStiffness={90}
            motionDamping={15}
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

      <div className="mt-6">
        <Panel title="Block Utilization Ranking" isSubpanel={false} dropLightIntensity="medium">
          <div className="space-y-4">
            {filteredData
              .sort((a, b) => b.utilization - a.utilization)
              .map((block, index) => (
                <div key={index} className="border-b pb-3 last:border-0">
                  <div className="flex justify-between mb-2">
                    <h3 className="font-medium dark:text-white">{block.name}</h3>
                    <span className="text-healthcare-info dark:text-healthcare-info-dark">{formatPercentage(block.utilization)}</span>
                  </div>
                  <div className="w-full bg-healthcare-border dark:bg-healthcare-border-dark rounded-full h-2.5">
                    <div 
                      className="h-2.5 rounded-full bg-healthcare-info dark:bg-healthcare-info-dark"
                      style={{ width: `${block.utilization}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default BlockView;
