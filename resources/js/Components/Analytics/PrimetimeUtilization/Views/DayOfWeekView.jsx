import React from 'react';
import { ResponsiveBar } from '@/Components/ui/charts/nivo';
import Panel from '../../../ui/Panel';
import { useDarkMode } from '@/Contexts/DarkModeContext';
import getChartTheme from '@/utils/chartTheme';

const DayOfWeekView = ({ filters, data }) => {
  const { selectedLocation } = filters;
  const { isDarkMode } = useDarkMode();
  const chartTheme = getChartTheme(isDarkMode);

  // Weekday figures are recorded per location; show the first one until another is chosen.
  const location = data.weekdayData[selectedLocation] ? selectedLocation : Object.keys(data.weekdayData)[0];
  const dayOfWeekData = Object.entries(data.weekdayData[location] ?? {}).map(([name, day]) => ({ name, ...day }));

  if (dayOfWeekData.length === 0) {
    return (
      <div className="p-8 text-center text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        No weekday utilization recorded for this location
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Panel title={`Prime Time Utilization by Day of Week — ${location}`} isSubpanel dropLightIntensity="medium">
        <div className="h-96 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
          <ResponsiveBar
            data={dayOfWeekData}
            keys={['utilization']}
            indexBy="name"
            margin={{ top: 20, right: 130, bottom: 50, left: 60 }}
            padding={0.3}
            colors={{ scheme: 'category10' }}
            axisBottom={{
              legend: 'Day of Week',
              legendPosition: 'middle',
              legendOffset: 32
            }}
            axisLeft={{
              legend: 'Utilization (%)',
              legendPosition: 'middle',
              legendOffset: -40
            }}
            labelSkipWidth={12}
            labelSkipHeight={12}
            theme={chartTheme}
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
                symbolSize: 20
              }
            ]}
          />
        </div>
      </Panel>

      <Panel title={`Cases by Day of Week — ${location}`} isSubpanel dropLightIntensity="medium">
        <div className="h-96 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
          <ResponsiveBar
            data={dayOfWeekData}
            keys={['cases']}
            indexBy="name"
            margin={{ top: 20, right: 130, bottom: 50, left: 60 }}
            padding={0.3}
            colors={{ scheme: 'accent' }}
            axisBottom={{
              legend: 'Day of Week',
              legendPosition: 'middle',
              legendOffset: 32
            }}
            axisLeft={{
              legend: 'Number of Cases',
              legendPosition: 'middle',
              legendOffset: -40
            }}
            labelSkipWidth={12}
            labelSkipHeight={12}
            theme={chartTheme}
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
                symbolSize: 20
              }
            ]}
          />
        </div>
      </Panel>
    </div>
  );
};

export default DayOfWeekView;
