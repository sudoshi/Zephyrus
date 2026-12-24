import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Card } from '@/Components/ui/flowbite';
import { BarChart } from '@/Components/ui/charts';
import { NivoThemeProvider } from '@/Components/ui';
import { BarChart2, TrendingUp } from 'lucide-react';

/**
 * Component for displaying room utilization in the OR Utilization Dashboard
 */
const RoomUtilizationCard = ({ 
  roomData = [],
  className = ''
}) => {
  // Format data for bar chart with defensive coding
  const chartData = useMemo(() => {
    // Ensure roomData is an array
    if (!Array.isArray(roomData)) return [];
    
    return roomData.map(room => {
      // Ensure room is an object
      if (!room || typeof room !== 'object') return null;
      
      return {
        room: room.room || room.name || 'Unknown Room', // Fallback to name or default
        utilization: room.utilization ?? null,
        primeTimeUtilization: room.primeTimeUtilization ?? null,
        nonPrimeTimeUtilization: room.nonPrimeTimeUtilization ?? null
      };
    })
    .filter(Boolean) // Remove null entries
    .sort((a, b) => (b.utilization ?? -1) - (a.utilization ?? -1));
  }, [roomData]);
  
  // Rooms without recorded minutes are unknown, so they stay out of the averages.
  const recorded = chartData.filter(room => room.utilization !== null);
  const average = (key) => recorded.length === 0
    ? null
    : recorded.reduce((sum, room) => sum + room[key], 0) / recorded.length;
  const averageUtilization = average('utilization');
  const averagePrimeTimeUtilization = average('primeTimeUtilization');
  const pct = (value) => (value === null ? 'Not recorded' : `${value.toFixed(1)}%`);
  
  // All three figures divide the same prime-time minutes by a different day length.
  const nivoChartData = useMemo(() => {
    if (!chartData || chartData.length === 0) return [];
    
    return chartData.map(room => {
      // Safe string replacement with null checks
      const roomName = typeof room.room === 'string' 
        ? room.room.replace(/VH /g, '').replace(/ OR /g, ' ')
        : 'Unknown Room';
      
      return {
        room: roomName,
        '12 h day': room.utilization,
        '10 h core day': room.primeTimeUtilization,
        '15 h extended day': room.nonPrimeTimeUtilization
      };
    });
  }, [chartData]);
  
  // Determine color based on utilization
  const getUtilizationColor = (utilization) => {
    if (utilization === null) return 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
    if (utilization >= 80) return 'text-healthcare-success dark:text-healthcare-success-dark';
    if (utilization >= 70) return 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
    if (utilization >= 60) return 'text-healthcare-warning dark:text-healthcare-warning-dark';
    return 'text-healthcare-critical dark:text-healthcare-critical-dark';
  };
  
  const utilizationColor = getUtilizationColor(averageUtilization);
  const primeTimeUtilizationColor = getUtilizationColor(averagePrimeTimeUtilization);
  
  // If no data, show a message
  if (!chartData || chartData.length === 0) {
    return (
      <Card className={`healthcare-card ${className}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <BarChart2 className="h-5 w-5 mr-2 text-healthcare-primary dark:text-healthcare-primary-dark" />
            <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              Room Utilization
            </h3>
          </div>
        </div>
        <div className="flex justify-center items-center h-80">
          <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            No room utilization data available.
          </p>
        </div>
      </Card>
    );
  }
  
  return (
    <Card className={`healthcare-card ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center">
          <BarChart2 className="h-5 w-5 mr-2 text-healthcare-primary dark:text-healthcare-primary-dark" />
          <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            Room Utilization
          </h3>
        </div>
        
        <div className="flex space-x-4">
          <div className="text-right">
            <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Avg of 12 h day
            </div>
            <div className={`text-lg font-semibold ${utilizationColor}`}>
              {pct(averageUtilization)}
            </div>
          </div>
          
          <div className="text-right">
            <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Avg of 10 h core day
            </div>
            <div className={`text-lg font-semibold ${primeTimeUtilizationColor}`}>
              {pct(averagePrimeTimeUtilization)}
            </div>
          </div>
        </div>
      </div>
      
      {/* Bar Chart */}
      <div className="h-80">
        <NivoThemeProvider>
          <BarChart 
            data={nivoChartData}
            keys={['12 h day', '10 h core day', '15 h extended day']}
            indexBy="room"
            margin={{ top: 10, right: 130, bottom: 50, left: 60 }}
            padding={0.3}
            groupMode="grouped"
            layout="vertical"
            colorScheme="mixed"
            axisBottom={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: 0,
              legend: 'Room',
              legendPosition: 'middle',
              legendOffset: 40
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: 0,
              legend: 'Utilization (%)',
              legendPosition: 'middle',
              legendOffset: -50
            }}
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
            animate={true}
            motionStiffness={90}
            motionDamping={15}
          />
        </NivoThemeProvider>
      </div>
      
      {/* Insights */}
      <div className="mt-4 pt-4 border-t border-healthcare-border dark:border-healthcare-border-dark">
        <h4 className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-2 flex items-center">
          <TrendingUp className="h-4 w-4 mr-2" />
          Room Utilization Insights
        </h4>
        <ul className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark space-y-1">
          {recorded.length > 0 && (
            <li className="flex items-start">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-healthcare-primary dark:bg-healthcare-primary-dark mt-1.5 mr-2"></span>
              <span>
                {typeof recorded[0].room === 'string' 
                  ? recorded[0].room.replace(/VH /g, '') 
                  : 'Top room'} has the highest utilization at {recorded[0].utilization.toFixed(1)}%, {(recorded[0].utilization - averageUtilization).toFixed(1)} points above average.
              </span>
            </li>
          )}
          {recorded.length > 1 && (
            <li className="flex items-start">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-healthcare-primary dark:bg-healthcare-primary-dark mt-1.5 mr-2"></span>
              <span>The difference between highest and lowest utilized rooms is {(recorded[0].utilization - recorded[recorded.length - 1].utilization).toFixed(1)} points.</span>
            </li>
          )}
          <li className="flex items-start">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-healthcare-primary dark:bg-healthcare-primary-dark mt-1.5 mr-2"></span>
            <span>Consider rebalancing case assignments to improve utilization across all rooms.</span>
          </li>
        </ul>
      </div>
    </Card>
  );
};

RoomUtilizationCard.propTypes = {
  roomData: PropTypes.arrayOf(
    PropTypes.shape({
      room: PropTypes.string, // Changed from required to optional
      name: PropTypes.string, // Added as an alternative
      utilization: PropTypes.number,
      primeTimeUtilization: PropTypes.number,
      nonPrimeTimeUtilization: PropTypes.number
    })
  ),
  className: PropTypes.string
};

export default RoomUtilizationCard;
