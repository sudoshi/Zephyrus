import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { ResponsiveBar } from '@/Components/ui/charts/nivo';
import Panel from '@/Components/ui/Panel';
import  { useDarkMode } from '@/hooks/useDarkMode';
import { formatDurationMinutes } from '@/lib/duration';
import { resolveSiteData } from '../resolveSiteData';

const toBars = (series, label) => (series ?? []).map((row) => ({
  [label]: row[label],
  Median: row.medianTurnoverTime,
  Average: row.averageTurnoverTime
}));

const TurnoverBars = ({ data, indexBy, axisLabel, theme }) => (
  <div className="h-80">
    <ResponsiveBar
      data={data}
      keys={['Median', 'Average']}
      indexBy={indexBy}
      margin={{ top: 20, right: 130, bottom: 50, left: 125 }}
      padding={0.3}
      groupMode="grouped"
      valueScale={{ type: 'linear' }}
      indexScale={{ type: 'band', round: true }}
      colors={{ scheme: 'paired' }}
      borderColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
      axisTop={null}
      axisRight={null}
      axisBottom={{
        tickSize: 5,
        tickPadding: 5,
        tickRotation: -45,
        legend: axisLabel,
        legendPosition: 'middle',
        legendOffset: 40
      }}
      axisLeft={{
        tickSize: 5,
        tickPadding: 5,
        tickRotation: 0,
        legend: 'Duration',
        legendPosition: 'middle',
        legendOffset: -110,
        format: formatDurationMinutes
      }}
      valueFormat={formatDurationMinutes}
      enableLabel={false}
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
      theme={theme}
    />
  </div>
);

const HourlyAnalysisView = ({ filters, data = null }) => {
  const { selectedHospital, selectedLocation } = filters;
  const [isDarkMode] = useDarkMode();

  const locationData = useMemo(
    () => resolveSiteData(data?.sites, { selectedLocation, selectedHospital }),
    [data, selectedHospital, selectedLocation]
  );
  const windows = locationData?.timeOfDay ?? [];
  const days = locationData?.dayOfWeek ?? [];

  if (windows.length === 0 && days.length === 0) {
    return (
      <div className="p-8 text-center text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        No turnovers recorded for this location
      </div>
    );
  }

  // Chart theme based on dark mode
  const theme = {
    axis: {
      ticks: {
        text: {
          fill: isDarkMode ? '#e5e7eb' : '#374151'
        }
      },
      legend: {
        text: {
          fill: isDarkMode ? '#e5e7eb' : '#374151'
        }
      }
    },
    grid: {
      line: {
        stroke: isDarkMode ? '#374151' : '#e5e7eb'
      }
    },
    tooltip: {
      container: {
        background: isDarkMode ? '#1f2937' : '#ffffff',
        color: isDarkMode ? '#e5e7eb' : '#374151'
      }
    },
    crosshair: {
      line: {
        stroke: isDarkMode ? '#e5e7eb' : '#374151'
      }
    }
  };

  const headClass = 'px-6 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider';
  const cellClass = 'px-6 py-4 whitespace-nowrap text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

  return (
    <div className="space-y-6">
      {windows.length > 0 && (
        <Panel title="Turnover Times by Procedure Start" isSubpanel dropLightIntensity="medium">
          <TurnoverBars data={toBars(windows, 'range')} indexBy="range" axisLabel="Time of Day" theme={theme} />
        </Panel>
      )}

      {days.length > 0 && (
        <Panel title="Day of Week Analysis - Turnover Times" isSubpanel dropLightIntensity="medium">
          <TurnoverBars data={toBars(days, 'day')} indexBy="day" axisLabel="Day of Week" theme={theme} />
        </Panel>
      )}

      {windows.length > 0 && (
        <Panel title="Time of Day Details" isSubpanel dropLightIntensity="medium">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              <thead className="bg-healthcare-background dark:bg-healthcare-background-dark">
                <tr>
                  {['Procedure Start', 'Median Turnover', 'Average Turnover', 'Number of Turnovers'].map((label) => (
                    <th key={label} scope="col" className={headClass}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-healthcare-surface dark:bg-healthcare-surface-dark divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                {windows.map((row, index) => (
                  <tr key={row.range} className={index % 2 === 0 ? 'bg-healthcare-surface dark:bg-healthcare-surface-dark' : 'bg-healthcare-background dark:bg-healthcare-background-dark'}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      {row.range}
                    </td>
                    <td className={cellClass}>{formatDurationMinutes(row.medianTurnoverTime)}</td>
                    <td className={cellClass}>{formatDurationMinutes(row.averageTurnoverTime)}</td>
                    <td className={cellClass}>{row.turnovers ?? 'Not recorded'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
};

HourlyAnalysisView.propTypes = {
  data: PropTypes.object,
  filters: PropTypes.shape({
    selectedHospital: PropTypes.string,
    selectedLocation: PropTypes.string,
    selectedSpecialty: PropTypes.string,
    selectedSurgeon: PropTypes.string,
    dateRange: PropTypes.shape({
      startDate: PropTypes.instanceOf(Date),
      endDate: PropTypes.instanceOf(Date)
    }),
    showComparison: PropTypes.bool,
    comparisonDateRange: PropTypes.shape({
      startDate: PropTypes.instanceOf(Date),
      endDate: PropTypes.instanceOf(Date)
    })
  }).isRequired
};

export default HourlyAnalysisView;
