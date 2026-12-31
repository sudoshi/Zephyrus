import React, { useMemo } from 'react';
import { ResponsiveLine } from '@/Components/ui/charts/nivo';
import { ResponsiveBar } from '@/Components/ui/charts/nivo';
import Panel from '../../../ui/Panel';
import getChartTheme from '@/utils/chartTheme';
import { useDarkMode } from '@/Contexts/DarkModeContext';

const OverviewView = ({ filters, data }) => {
  // Extract filter values
  const { selectedLocation } = filters;
  const { isDarkMode } = useDarkMode();

  // A selected location has its own figures and trends; otherwise use the house roll-up.
  const filteredData = useMemo(() => {
    const site = selectedLocation ? data.sites[selectedLocation] : null;
    if (site) {
      return {
        locationData: site,
        utilizationData: site.trends.primeTimeUtilization,
        nonPrimeData: site.trends.nonPrimeTimePercentage
      };
    }

    return {
      locationData: data.overallMetrics,
      utilizationData: data.utilizationData.map(item => ({ month: item.month, value: item.utilization })),
      nonPrimeData: data.utilizationData.map(item => ({ month: item.month, value: item.nonPrime }))
    };
  }, [data, selectedLocation]);

  const show = (value, suffix = '') => (value === null || value === undefined ? 'Not recorded' : `${value}${suffix}`);

  // Format data for charts
  const utilizationChartData = [{
    id: 'Prime Time Utilization',
    data: filteredData.utilizationData.map(item => ({
      x: item.month,
      y: item.value
    }))
  }];
  
  const nonPrimeChartData = [{
    id: 'Non-Prime Time Percentage',
    data: filteredData.nonPrimeData.map(item => ({
      x: item.month,
      y: item.value
    }))
  }];
  
  // Get chart theme with proper dark mode setting
  const chartTheme = getChartTheme(isDarkMode);
  
  // Weekday figures are recorded per location.
  const weekdayLocation = data.weekdayData[selectedLocation] ? selectedLocation : Object.keys(data.weekdayData)[0];
  const dayOfWeekData = Object.entries(data.weekdayData[weekdayLocation] ?? {})
    .map(([name, day]) => ({ name, utilization: day.utilization }));

  // Format location comparison data
  const locationComparisonData = Object.entries(data.sites || {}).map(([name, site]) => ({
    name,
    nonPrimeTimePercentage: site.nonPrimeTimePercentage
  }));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel isSubpanel dropLightIntensity="medium">
          <h5 className="text-xl font-semibold tracking-tight">Prime Time Utilization</h5>
          <div className="text-2xl font-semibold">{show(filteredData.locationData?.primeTimeUtilization, '%')}</div>
          <p className="text-xs text-muted-foreground">Average recorded block utilization</p>
        </Panel>
        <Panel isSubpanel dropLightIntensity="medium">
          <h5 className="text-xl font-semibold tracking-tight">Non-Prime Time %</h5>
          <div className="text-2xl font-semibold">{show(filteredData.locationData?.nonPrimeTimePercentage, '%')}</div>
          <p className="text-xs text-muted-foreground">Share of case minutes outside prime time</p>
        </Panel>
        <Panel isSubpanel dropLightIntensity="medium">
          <h5 className="text-xl font-semibold tracking-tight">Total Cases</h5>
          <div className="text-2xl font-semibold">{show(filteredData.locationData?.totalCases)}</div>
          <p className="text-xs text-muted-foreground">Cases on record</p>
        </Panel>
        <Panel isSubpanel dropLightIntensity="medium">
          <h5 className="text-xl font-semibold tracking-tight">Non-Prime Time Cases</h5>
          <div className="text-2xl font-semibold">{show(filteredData.locationData?.casesInNonPrimeTime)}</div>
          <p className="text-xs text-muted-foreground">Estimate: total cases × share of minutes outside prime time</p>
        </Panel>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Prime Time Utilization Trend" isSubpanel dropLightIntensity="medium">
          <div className="h-80 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
            <ResponsiveLine
              data={utilizationChartData}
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
              pointSize={8}
              pointColor={{ theme: 'background' }}
              pointBorderWidth={2}
              pointBorderColor={{ from: 'serieColor' }}
              enableSlices="x"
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
        
        <Panel title="Non-Prime Time Percentage Trend" isSubpanel dropLightIntensity="medium">
          <div className="h-80 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
            <ResponsiveLine
              data={nonPrimeChartData}
              margin={{ top: 20, right: 110, bottom: 50, left: 60 }}
              xScale={{ type: 'point' }}
              yScale={{ type: 'linear', min: 0, max: 40, stacked: false }}
              axisBottom={{
                legend: 'Month',
                legendOffset: 36,
                legendPosition: 'middle'
              }}
              axisLeft={{
                legend: 'Percentage (%)',
                legendOffset: -40,
                legendPosition: 'middle'
              }}
              colors={{ scheme: 'category10' }}
              pointSize={8}
              pointColor={{ theme: 'background' }}
              pointBorderWidth={2}
              pointBorderColor={{ from: 'serieColor' }}
              enableSlices="x"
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

      <Panel title={`Prime Time Utilization by Day of Week${weekdayLocation ? ` — ${weekdayLocation}` : ''}`} isSubpanel dropLightIntensity="medium">
        <div className="h-80 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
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

      <Panel title="Non-Prime Time Percentage by Location" isSubpanel dropLightIntensity="medium">
        <div className="h-80 bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4">
          <ResponsiveBar
            data={locationComparisonData}
            keys={['nonPrimeTimePercentage']}
            indexBy="name"
            margin={{ top: 20, right: 130, bottom: 70, left: 60 }}
            padding={0.3}
            colors={{ scheme: 'category10' }}
            axisBottom={{
              tickRotation: -45,
              legend: 'Location',
              legendPosition: 'middle',
              legendOffset: 50
            }}
            axisLeft={{
              legend: 'Percentage (%)',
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

export default OverviewView;
