import React from 'react';
import Panel from '@/Components/ui/Panel';
import { BarChart } from '@/Components/ui/charts/BarChart';
import { PieChart } from '@/Components/ui/charts/PieChart';
import { formatDurationMinutes } from '@/lib/duration';

// P5: mock-bundle fallbacks removed — specialty slices render from the live
// OrUtilizationService payload only. The fabricated case-duration-accuracy
// panel is gone (no live source yet).
const SpecialtyAnalysisView = ({ data }) => {
  // Get location data
  const getSelectedLocationData = () => {
    if (!data || !data.locations) return null;
    return data.locations[Object.keys(data.locations)[0]];
  };
  
  // Get selected location name
  const getSelectedLocationName = () => {
    const locationData = getSelectedLocationData();
    if (locationData) {
      return locationData.fullName || locationData.name;
    }
    return 'All Locations';
  };

  const specialties = Object.entries(data?.specialties || {});
  const caseData = specialties.map(([specialty, details]) => ({ id: specialty, label: specialty, value: details.totalCases }));
  const primeTimeData = specialties.map(([specialty, details]) => ({ specialty, primeTimeShare: details.primeTimeShare }));
  const turnoverData = specialties.map(([specialty, details]) => ({ specialty, turnoverTime: details.averageTurnoverTime }));

  return (
    <div>
      <Panel title={`Specialty Analysis: ${getSelectedLocationName()}`} className="mb-6">
        <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4">
          Recorded case volume, prime-time share and turnover by surgical specialty.
        </p>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <Panel isSubpanel={true} dropLightIntensity="medium" title="Specialty Distribution">
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4">
              Distribution of cases by surgical specialty, showing the relative volume of each service line.
            </p>
            <div className="h-64">
              <PieChart 
                data={caseData}
                margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                innerRadius={0.5}
                padAngle={0.7}
                cornerRadius={3}
                activeOuterRadiusOffset={8}
                borderWidth={1}
                borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
                arcLinkLabelsSkipAngle={10}
                arcLinkLabelsTextColor={{ from: 'color', modifiers: [] }}
                arcLinkLabelsThickness={2}
                arcLinkLabelsColor={{ from: 'color' }}
                arcLabelsSkipAngle={10}
                arcLabelsTextColor={{ from: 'color', modifiers: [['darker', 2]] }}
                legends={[
                  {
                    anchor: 'right',
                    direction: 'column',
                    justify: false,
                    translateX: 0,
                    translateY: 0,
                    itemsSpacing: 0,
                    itemWidth: 100,
                    itemHeight: 20,
                    itemTextColor: '#999',
                    itemDirection: 'left-to-right',
                    itemOpacity: 1,
                    symbolSize: 18,
                    symbolShape: 'circle'
                  }
                ]}
              />
            </div>
          </Panel>
          
          <Panel isSubpanel={true} dropLightIntensity="medium" title="Specialty Prime-Time Share">
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4">
              Prime-time minutes as a share of each specialty's recorded prime, non-prime and turnover minutes.
            </p>
            <div className="h-64">
              <BarChart 
                data={primeTimeData}
                keys={['primeTimeShare']}
                indexBy="specialty"
                margin={{ top: 20, right: 20, bottom: 50, left: 60 }}
                padding={0.3}
                axisBottom={{
                  tickSize: 5,
                  tickPadding: 5,
                  tickRotation: -45,
                  legend: 'Specialty',
                  legendPosition: 'middle',
                  legendOffset: 40
                }}
                axisLeft={{
                  tickSize: 5,
                  tickPadding: 5,
                  tickRotation: 0,
                  legend: 'Prime-time share (%)',
                  legendPosition: 'middle',
                  legendOffset: -50
                }}
                labelFormat={value => `${value}%`}
                colorScheme="primary"
                labelSkipWidth={12}
                labelSkipHeight={12}
                labelTextColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
                animate={true}
                motionStiffness={90}
                motionDamping={15}
              />
            </div>
          </Panel>
        </div>
        
        <div className="grid grid-cols-1 gap-6">
          <Panel isSubpanel={true} dropLightIntensity="medium" title="Specialty Turnover Times">
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4">
              Average recorded turnover times by specialty.
            </p>
            <div className="h-64">
              <BarChart 
                data={turnoverData}
                keys={['turnoverTime']}
                indexBy="specialty"
                margin={{ top: 20, right: 20, bottom: 50, left: 120 }}
                padding={0.3}
                axisBottom={{
                  tickSize: 5,
                  tickPadding: 5,
                  tickRotation: -45,
                  legend: 'Specialty',
                  legendPosition: 'middle',
                  legendOffset: 40
                }}
                axisLeft={{
                  tickSize: 5,
                  tickPadding: 5,
                  tickRotation: 0,
                  legend: 'Duration',
                  legendPosition: 'middle',
                  legendOffset: -105,
                  format: formatDurationMinutes
                }}
                valueFormat={formatDurationMinutes}
                enableLabel={false}
                colorScheme="secondary"
                labelSkipWidth={12}
                labelSkipHeight={12}
                labelTextColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
                animate={true}
                motionStiffness={90}
                motionDamping={15}
              />
            </div>
          </Panel>
        </div>
      </Panel>
    </div>
  );
};

export default SpecialtyAnalysisView;
