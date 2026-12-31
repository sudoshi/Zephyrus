import React from 'react';
import { ResponsiveLine } from '@/Components/ui/charts/nivo';
import Panel from '../../../ui/Panel';
import getChartTheme from '@/utils/chartTheme';
import { useDarkMode } from '@/Contexts/DarkModeContext';

const TrendsView = ({ filters, data }) => {
  // Extract filter values
  const { selectedLocation } = filters;
  const { isDarkMode } = useDarkMode();
  
  // Get chart theme with proper dark mode setting
  const chartTheme = getChartTheme(isDarkMode);
  
  // Trends are recorded per location; show the first one until another is chosen.
  const location = data.sites[selectedLocation] ? selectedLocation : Object.keys(data.sites)[0];
  const { primeTimeUtilization, nonPrimeTimePercentage } = data.sites[location].trends;

  // Format data for charts
  const primeTimeChartData = [{
    id: 'Prime Time Utilization',
    data: primeTimeUtilization.map(item => ({
      x: item.month,
      y: item.value
    }))
  }];
  
  const nonPrimeChartData = [{
    id: 'Non-Prime Time %',
    data: nonPrimeTimePercentage.map(item => ({
      x: item.month,
      y: item.value
    }))
  }];

  return (
    <div className="space-y-6">
      <Panel title={`Prime Time Utilization Trend (6 Months) — ${location}`} isSubpanel dropLightIntensity="medium">
        <div className="h-96 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
          <ResponsiveLine
            data={primeTimeChartData}
            margin={{ top: 20, right: 110, bottom: 50, left: 60 }}
            xScale={{ type: 'point' }}
            yScale={{ type: 'linear', min: 30, max: 100, stacked: false }}
            axisBottom={{
              legend: 'Month',
              legendOffset: 36,
              legendPosition: 'middle'
            }}
            axisLeft={{
              legend: 'Utilization (%)',
              legendOffset: -40,
              legendPosition: 'middle'
            }}
            colors={{ scheme: 'category10' }}
            pointSize={10}
            pointColor={{ theme: 'background' }}
            pointBorderWidth={2}
            pointBorderColor={{ from: 'serieColor' }}
            enableSlices="x"
            enableArea={true}
            areaOpacity={0.1}
            useMesh={true}
            theme={chartTheme}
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
                symbolBorderColor: 'rgba(0, 0, 0, .5)'
              }
            ]}
          />
        </div>
      </Panel>
      
      <Panel title={`Non-Prime Time Percentage Trend (6 Months) — ${location}`} isSubpanel dropLightIntensity="medium">
        <div className="h-96 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
          <ResponsiveLine
            data={nonPrimeChartData}
            margin={{ top: 20, right: 110, bottom: 50, left: 60 }}
            xScale={{ type: 'point' }}
            yScale={{ type: 'linear', min: 0, max: 25, stacked: false }}
            axisBottom={{
              legend: 'Month',
              legendOffset: 36,
              legendPosition: 'middle'
            }}
            axisLeft={{
              legend: 'Non-Prime Time (%)',
              legendOffset: -40,
              legendPosition: 'middle'
            }}
            colors={{ scheme: 'accent' }}
            pointSize={10}
            pointColor={{ theme: 'background' }}
            pointBorderWidth={2}
            pointBorderColor={{ from: 'serieColor' }}
            enableSlices="x"
            enableArea={true}
            areaOpacity={0.1}
            useMesh={true}
            theme={chartTheme}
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
                symbolBorderColor: 'rgba(0, 0, 0, .5)'
              }
            ]}
          />
        </div>
      </Panel>
    </div>
  );
};

export default TrendsView;
