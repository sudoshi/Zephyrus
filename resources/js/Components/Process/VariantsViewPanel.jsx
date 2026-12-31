import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import Panel from '@/Components/ui/Panel';
import TabNavigation from '@/Components/ui/TabNavigation';
import { useDarkMode } from '@/Contexts/DarkModeContext';
import { getChartTheme } from '@/utils/chartTheme';
import { NETWORK_FACILITY_NAMES } from '@/constants/summitHospital';
import { formatProcessDuration } from './formatDuration';

const VariantsViewPanel = () => {
  const { isDarkMode } = useDarkMode();
  const [activeTab, setActiveTab] = useState('summary');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortBy, setSortBy] = useState('frequency');
  const [hospitalFilter, setHospitalFilter] = useState('all');
  const [selectedMap, setSelectedMap] = useState('bed-assignment');
  
  // Mock data for the Summit Health network bed assignment process
  const bedAssignmentStats = {
    totalCases: 287,
    totalVariants: 4,
    meanTime: "3.2 hours",
    medianTime: "2.4 hours",
    modeTime: "1.8 hours",
    stdDev: "2.7 hours",
    successRate: "94%",
    mostCommonVariant: {
      pattern: "ED → Bed Request → Bed Assignment → Bedding",
      cases: 52,
      percentage: 18.1
    }
  };
  
  // Process variants data for visualization - updated to include all 4 input sources + critical pathway
  const processVariants = [
    {
      traces: 118,
      percentage: 41.1,
      steps: [
        { name: "ED", color: "#3b82f6" }, 
        { name: "Bed Request", color: "var(--info)", timing: "38 min" }, 
        { name: "Bed Assignment", color: "var(--info)", timing: "42 min" }, 
        { name: "Bedding", color: "var(--success)" }
      ],
      timing: "80 min avg",
      isOutlier: false
    },
    {
      traces: 68,
      percentage: 23.7,
      steps: [
        { name: "Direct Admit", color: "var(--info)" }, 
        { name: "Bed Request", color: "var(--info)", timing: "42 min" }, 
        { name: "Bed Assignment", color: "var(--info)", timing: "35 min" }, 
        { name: "Bedding", color: "var(--success)" }
      ],
      timing: "77 min avg",
      isOutlier: false
    },
    {
      traces: 45,
      percentage: 15.7,
      steps: [
        { name: "OR", color: "var(--info)" }, 
        { name: "Bed Request", color: "var(--info)", timing: "25 min" }, 
        { name: "Bed Assignment", color: "var(--info)", timing: "30 min" }, 
        { name: "Bedding", color: "var(--success)" }
      ],
      timing: "55 min avg",
      isOutlier: false
    },
    {
      traces: 39,
      percentage: 13.6,
      steps: [
        { name: "Transfer", color: "var(--warning)" }, 
        { name: "Bed Request", color: "var(--warning)", timing: "55 min" }, 
        { name: "Bed Assignment", color: "var(--warning)", timing: "90 min" }, 
        { name: "Bedding", color: "var(--warning)" }
      ],
      timing: "145 min avg",
      isOutlier: true
    },
    {
      traces: 17,
      percentage: 5.9,
      steps: [
        { name: "ED (ICU)", color: "var(--critical)" }, 
        { name: "Bed Request", color: "var(--critical)", timing: "85 min" }, 
        { name: "Bed Assignment", color: "var(--critical)", timing: "132 min" }, 
        { name: "Bedding", color: "var(--critical)" }
      ],
      timing: "217 min avg",
      isOutlier: true,
      highlight: true
    }
  ];
  
  // Hospital-specific data
  const hospitals = [
    {
      name: NETWORK_FACILITY_NAMES[1],
      bedCount: 320,
      avgTime: "3.7 hours",
      orPercentage: 38,
      caseCount: 68,
      topSource: "OR"
    },
    {
      name: NETWORK_FACILITY_NAMES[3],
      bedCount: 398,
      avgTime: "3.2 hours",
      edCount: 1245,
      caseCount: 89,
      topSource: "ED"
    },
    {
      name: NETWORK_FACILITY_NAMES[0],
      bedCount: 188,
      avgTime: "1.4 hours",
      directAdmissionPercentage: 22,
      caseCount: 56,
      topSource: "Direct Admissions"
    },
    {
      name: NETWORK_FACILITY_NAMES[4],
      bedCount: 143,
      avgTime: "3.4 hours",
      directAdmissionPercentage: 24,
      caseCount: 38,
      topSource: "Direct Admissions"
    },
    {
      name: NETWORK_FACILITY_NAMES[2],
      bedCount: 125,
      avgTime: "3.9 hours",
      transferPercentage: 8,
      caseCount: 36,
      topSource: "Transfers"
    }
  ];
  
  // Source pathways data
  const sourcePathways = [
    {
      id: 1,
      source: "Emergency Department",
      pathway: "ED → Bed Request → Bed Assignment → Bedding",
      cases24h: 52,
      percentage: 38,
      avgDuration: "4.3 hours",
      medianDuration: "3.8 hours",
      outlierPercentage: 18
    },
    {
      id: 2,
      source: "Operating Room",
      pathway: "OR → Bed Request → Bed Assignment → Bedding",
      cases24h: 38,
      percentage: 45,
      avgDuration: "2.1 hours",
      medianDuration: "1.9 hours",
      outlierPercentage: 6
    },
    {
      id: 3,
      source: "Direct Admissions",
      pathway: "Direct Admission → Bed Request → Bed Assignment → Bedding",
      cases24h: 32,
      percentage: 62,
      avgDuration: "1.8 hours",
      medianDuration: "1.5 hours",
      outlierPercentage: 4
    },
    {
      id: 4,
      source: "Transfers",
      pathway: "Transfer → Bed Request → Bed Assignment → Bedding",
      cases24h: 9,
      percentage: 68,
      avgDuration: "3.7 hours",
      medianDuration: "3.4 hours",
      outlierPercentage: 22
    }
  ];
  
  // Less common pathway variants
  const otherPathways = [
    {
      id: 5,
      source: "Emergency Department",
      pathway: "ED → Bed Request → Bed Request Cancelled → Bed Request → Bed Assignment → Bedding",
      cases24h: 12,
      percentage: 9,
      avgDuration: "6.8 hours",
      medianDuration: "6.2 hours",
      outlierPercentage: 89
    },
    {
      id: 6,
      source: "Operating Room",
      pathway: "OR → Bed Request → Bed Assignment → Bed Reassigned → Bed Assignment → Bedding",
      cases24h: 8,
      percentage: 10,
      avgDuration: "4.5 hours",
      medianDuration: "4.1 hours",
      outlierPercentage: 75
    },
    {
      id: 7,
      source: "Direct Admissions",
      pathway: "Direct Admission → Patient Delayed → Bed Request → Bed Assignment → Bedding",
      cases24h: 4,
      percentage: 8,
      avgDuration: "5.2 hours",
      medianDuration: "4.9 hours",
      outlierPercentage: 62
    },
    {
      id: 8,
      source: "Transfers",
      pathway: "Transfer → Administrative Review → Bed Request → Bed Assignment → Bedding",
      cases24h: 2,
      percentage: 15,
      avgDuration: "8.3 hours",
      medianDuration: "7.9 hours",
      outlierPercentage: 94
    }
  ];
  
  // Time-based trends
  
  // Outlier characteristics
  const outlierCharacteristics = [
    { factor: "ICU bed requests", percentage: 65 },
    { factor: "Evening shift changes (2-4pm)", percentage: 48 },
    { factor: "Specialty bed requirements", percentage: 37 },
    { factor: "Complex patient conditions", percentage: 29 },
    { factor: "High hospital occupancy (>90%)", percentage: 23 },
    { factor: "Staffing shortages", percentage: 18 }
  ];
  
  // Monthly trend metrics
  const monthlyTrends = {
    overallImprovement: "32%",
    bySource: [
      { source: "ED", improvement: "28%", current: "4.3 hours", previous: "6.0 hours" },
      { source: "OR", improvement: "35%", current: "2.1 hours", previous: "3.2 hours" },
      { source: "Direct Admissions", improvement: "38.59%", current: "1.8 hours", previous: "2.9 hours" },
      { source: "Transfers", improvement: "19%", current: "3.7 hours", previous: "4.6 hours" }
    ]
  };
  
  // Combined pathways for display
  const allPathways = [...sourcePathways, ...(activeTab === 'outliers' ? otherPathways : [])];

  // Handler for changing sort option
  const handleSortChange = (option) => {
    setSortBy(option);
  };

  // Handler for applying filters
  const handleApplyFilters = () => {
    setFilterOpen(false);
    // Implementation would go here to filter data based on selected filters
  };

  // Handler for tab change
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  // Define tab menu groups for TabNavigation component
  const menuGroups = [
    {
      title: 'Process Variants',
      items: [
        { id: 'summary', label: 'Summary', icon: 'carbon:summary-kpi' },
        { id: 'outliers', label: 'Outliers', icon: 'carbon:warning' }
      ]
    }
  ];

  // Map options for dropdown
  const mapOptions = [
    { id: 'bed-assignment', label: 'Bed Assignment' },
    { id: 'or-turnover', label: 'OR Turnover' },
    { id: 'discharge', label: 'Discharge Process' },
    { id: 'lab-results', label: 'Lab Results' }
  ];

  const renderSummaryTab = () => (
    <div className="p-4">
      <div className="grid grid-cols-2 gap-4 mb-4">
        <Panel isSubpanel={true} dropLightIntensity="medium" title="Process Overview" className="bg-healthcare-info/10 dark:bg-healthcare-info-dark/20">
          <div className="grid grid-cols-2 gap-y-2">
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Total Cases (24h):</div>
            <div className="text-sm font-semibold dark:text-white">{bedAssignmentStats.totalCases}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Process Variants:</div>
            <div className="text-sm font-semibold dark:text-white">{bedAssignmentStats.totalVariants}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Success Rate:</div>
            <div className="text-sm font-semibold dark:text-white">{bedAssignmentStats.successRate}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Most Common Pathway:</div>
            <div className="text-sm font-semibold dark:text-white">ED → Bed (38%)</div>
          </div>
        </Panel>
        
        <Panel isSubpanel={true} dropLightIntensity="medium" title="Time Statistics" className="bg-healthcare-success/10 dark:bg-healthcare-success-dark/20">
          <div className="grid grid-cols-2 gap-y-2">
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Mean Duration:</div>
            <div className="text-sm font-semibold dark:text-white">{formatProcessDuration(bedAssignmentStats.meanTime)}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Median Duration:</div>
            <div className="text-sm font-semibold dark:text-white">{formatProcessDuration(bedAssignmentStats.medianTime)}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Mode Duration:</div>
            <div className="text-sm font-semibold dark:text-white">{formatProcessDuration(bedAssignmentStats.modeTime)}</div>
            <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Standard Deviation:</div>
            <div className="text-sm font-semibold dark:text-white">{formatProcessDuration(bedAssignmentStats.stdDev)}</div>
          </div>
        </Panel>
      </div>
      
      <Panel isSubpanel={true} dropLightIntensity="medium" title="Bed Assignment Process Variants" className="mb-4 bg-healthcare-background dark:bg-healthcare-background-dark/30">
        <div className="p-4">
          <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4 text-center">Common bed assignment pathways by frequency</div>
          <div className="overflow-x-auto">
            <div className="min-w-max">
              <div className="flex justify-between mb-4 ml-2 mr-2">
                <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark font-medium">Total cases: 287</div>
                <div className="flex space-x-3">
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-healthcare-success dark:bg-healthcare-success-dark rounded-full mr-1"></div>
                    <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Normal</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-healthcare-warning dark:bg-healthcare-warning-dark rounded-full mr-1"></div>
                    <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Outlier</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-healthcare-critical dark:bg-healthcare-critical-dark rounded-full mr-1"></div>
                    <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Critical</span>
                  </div>
                </div>
              </div>
              
              {processVariants.map((variant, index) => (
                <div key={index} className="mb-14">
                  {/* Trace information above the arrows - now larger */}
                  <div className="ml-2 mb-2">
                    <div className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark flex items-center">
                      {variant.traces.toLocaleString()} traces
                      {variant.isOutlier && (
                        <span className="ml-2 px-2 py-0.5 bg-healthcare-warning/10 dark:bg-healthcare-warning-dark/20 text-healthcare-warning dark:text-healthcare-warning-dark rounded text-xs font-semibold">
                          OUTLIER
                        </span>
                      )}
                      {variant.highlight && (
                        <span className="ml-2 px-2 py-0.5 bg-healthcare-critical/10 dark:bg-healthcare-critical-dark/20 text-healthcare-critical dark:text-healthcare-critical-dark rounded text-xs font-semibold">
                          CRITICAL
                        </span>
                      )}
                    </div>
                    <div className="flex items-center mt-0.5">
                      <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark font-medium">{variant.percentage.toFixed(1)}% of total</div>
                      {variant.timing && (
                        <div className="text-sm font-semibold text-healthcare-info dark:text-healthcare-info-dark ml-3">{formatProcessDuration(variant.timing)}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center">
                    {variant.steps.map((step, stepIndex) => {
                      // Determine colors based on status
                      let bgColor;
                      if (variant.highlight) {
                        // Critical pathway
                        bgColor = step.color; // Already red from the data
                      } else if (variant.isOutlier) {
                        // Outlier pathway
                        if (stepIndex === 0) {
                          bgColor = "var(--warning)"; // Amber for outlier source
                        } else if (stepIndex === variant.steps.length - 1) {
                          bgColor = "var(--warning)"; // Amber for outlier destination
                        } else {
                          bgColor = "var(--warning)"; // Lighter amber for middle steps
                        }
                      } else {
                        // Normal pathway
                        if (stepIndex === 0) {
                          // First step gets a distinct source-identity hue (categorical chart palette — sanctioned; status colors flow through the theme vars)
                          if (step.name.includes("ED")) bgColor = "#3b82f6";
                          else if (step.name.includes("Direct Admit")) bgColor = "#8b5cf6";
                          else if (step.name.includes("Transfer")) bgColor = "#ec4899";
                          else bgColor = step.color;
                        } else if (stepIndex === variant.steps.length - 1) {
                          // Last step in green to indicate completion
                          bgColor = "var(--success)";
                        } else {
                          // Middle steps in light blue
                          bgColor = "var(--info)";
                        }
                      }
                      
                      return (
                        <div key={stepIndex} className="flex items-center">
                          <div 
                            className="h-16 flex flex-col items-center justify-center px-4 relative"
                            style={{
                              backgroundColor: bgColor,
                              clipPath: 'polygon(0% 0%, 90% 0%, 100% 50%, 90% 100%, 0% 100%, 10% 50%)',
                              width: '140px',
                              marginLeft: stepIndex === 0 ? '0' : '-10px',
                              zIndex: variant.steps.length - stepIndex
                            }}
                          >
                            <span className="text-white text-xs font-medium">{step.name}</span>
                            {step.timing && (
                              <span className="text-white text-xs mt-1 opacity-90">{formatProcessDuration(step.timing)}</span>
                            )}
                            {stepIndex === variant.steps.length - 1 && (
                              <span className="text-white text-xs mt-1 font-semibold">{variant.percentage.toFixed(1)}%</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-4 text-center">
            Figure: Visualization of common bed assignment pathways across the Summit Health network.
            The most common pathway is direct ED to Bed assignment (38%), followed by Direct Admit pathways (26.1%).
          </div>
          
          <div className="flex justify-end mt-4 mr-2">
            <a href="#" className="text-xs flex items-center text-healthcare-primary dark:text-healthcare-primary-dark hover:underline">
              <span>View detailed timing metrics</span>
              <svg className="w-3 h-3 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
              </svg>
            </a>
          </div>
        </div>
      </Panel>
      
      <Panel isSubpanel={true} dropLightIntensity="strong" title="Key Process Insights" className="mb-4 bg-purple-50 dark:bg-purple-900/20">
        <ul className="text-sm space-y-2">
          <li className="flex items-start">
            <span className="text-purple-600 dark:text-purple-400 mr-2">•</span>
            <span className="dark:text-white">ED admissions take the longest time on average ({formatProcessDuration(4.3, 'hours')}), while direct admissions are the most efficient ({formatProcessDuration(1.8, 'hours')}).</span>
          </li>
          <li className="flex items-start">
            <span className="text-purple-600 dark:text-purple-400 mr-2">•</span>
            <span className="dark:text-white">Peak congestion occurs during the 2-4pm shift change period ({formatProcessDuration(4.8, 'hours')} average).</span>
          </li>
          <li className="flex items-start">
            <span className="text-purple-600 dark:text-purple-400 mr-2">•</span>
            <span className="dark:text-white">{NETWORK_FACILITY_NAMES[0]} has the fastest average bed assignment time ({formatProcessDuration(1.4, 'hours')}), 56% better than the system average.</span>
          </li>
          <li className="flex items-start">
            <span className="text-purple-600 dark:text-purple-400 mr-2">•</span>
            <span className="dark:text-white">12% of all cases are considered outliers ({'>'}{formatProcessDuration(6, 'hours')}), with ICU bed requests being the most common factor (65%).</span>
          </li>
          <li className="flex items-start">
            <span className="text-purple-600 dark:text-purple-400 mr-2">•</span>
            <span className="dark:text-white">Overall system improvement of 32% in assignment times over the past 12 months.</span>
          </li>
        </ul>
      </Panel>
      
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-lg font-semibold dark:text-white">Main Process Pathways</h3>
        <div className="flex space-x-2">
          <button 
            onClick={() => setFilterOpen(!filterOpen)}
            className="flex items-center px-3 py-1 text-sm bg-healthcare-background dark:bg-healthcare-background-dark hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark dark:text-white rounded-md"
          >
            <Icon icon="carbon:filter" className="mr-1" />
            Filter
          </button>
          <div className="relative">
            <button 
              className="flex items-center px-3 py-1 text-sm bg-healthcare-background dark:bg-healthcare-background-dark hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark dark:text-white rounded-md"
              onClick={() => {
                const nextSort = sortBy === 'frequency' ? 'duration' : 
                                 sortBy === 'duration' ? 'source' : 'frequency';
                handleSortChange(nextSort);
              }}
            >
              <Icon icon="carbon:arrows-vertical" className="mr-1" />
              Sort by: {sortBy === 'frequency' ? 'Frequency' : sortBy === 'duration' ? 'Duration' : 'Source'}
            </button>
          </div>
        </div>
      </div>
      
      {filterOpen && (
        <Panel isSubpanel={true} dropLightIntensity="subtle" className="mb-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-1">Hospital</label>
              <select 
                className="w-full p-1 border rounded text-sm dark:bg-healthcare-surface-dark dark:border-healthcare-border-dark dark:text-white"
                value={hospitalFilter}
                onChange={(e) => setHospitalFilter(e.target.value)}
              >
                <option value="all">All Hospitals</option>
                <option value="hawthorne">{NETWORK_FACILITY_NAMES[1]}</option>
                <option value="glenmoore">{NETWORK_FACILITY_NAMES[3]}</option>
                <option value="main">{NETWORK_FACILITY_NAMES[0]}</option>
                <option value="castleton">{NETWORK_FACILITY_NAMES[4]}</option>
                <option value="riverton">{NETWORK_FACILITY_NAMES[2]}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-1">Source</label>
              <select className="w-full p-1 border rounded text-sm dark:bg-healthcare-surface-dark dark:border-healthcare-border-dark dark:text-white">
                <option>All Sources</option>
                <option>Emergency Department</option>
                <option>Operating Room</option>
                <option>Direct Admissions</option>
                <option>Transfers</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-1">Duration</label>
              <select className="w-full p-1 border rounded text-sm dark:bg-healthcare-surface-dark dark:border-healthcare-border-dark dark:text-white">
                <option>Any Duration</option>
                <option>{'<'} {formatProcessDuration(2, 'hours')}</option>
                <option>{formatProcessDuration(2, 'hours')} - {formatProcessDuration(4, 'hours')}</option>
                <option>{formatProcessDuration(4, 'hours')} - {formatProcessDuration(6, 'hours')}</option>
                <option>{'>'} {formatProcessDuration(6, 'hours')} (Outliers)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end mt-2">
            <button 
              className="px-3 py-1 bg-healthcare-primary dark:bg-healthcare-primary-dark text-healthcare-on-fill dark:text-healthcare-on-fill-dark text-sm rounded-md hover:bg-healthcare-primary-hover dark:hover:bg-healthcare-primary-hover-dark"
              onClick={handleApplyFilters}
            >
              Apply Filters
            </button>
          </div>
        </Panel>
      )}
      
      <Panel isSubpanel={true} dropLightIntensity="medium">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
            <thead className="bg-healthcare-background dark:bg-healthcare-background-dark">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Source & Pathway</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Cases (24h)</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">% of Source</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Avg. Duration</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Median</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">% Outliers</th>
              </tr>
            </thead>
            <tbody className="bg-healthcare-surface dark:bg-healthcare-surface-dark divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              {sourcePathways.map((pathway) => (
                <tr key={pathway.id} className="hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark">
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <div className="font-medium">{pathway.source}</div>
                    <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{pathway.pathway}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{pathway.cases24h}</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{pathway.percentage}%</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{formatProcessDuration(pathway.avgDuration)}</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{formatProcessDuration(pathway.medianDuration)}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      pathway.outlierPercentage < 10 ? 'bg-healthcare-success/10 text-healthcare-success dark:bg-healthcare-success-dark/20 dark:text-healthcare-success-dark' :
                      pathway.outlierPercentage < 20 ? 'bg-healthcare-warning/10 text-healthcare-warning dark:bg-healthcare-warning-dark/20 dark:text-healthcare-warning-dark' :
                      'bg-healthcare-critical/10 text-healthcare-critical dark:bg-healthcare-critical-dark/20 dark:text-healthcare-critical-dark'
                    }`}>
                      {pathway.outlierPercentage}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
  
  const renderOutliersTab = () => (
    <div className="p-4">
      <Panel isSubpanel={true} dropLightIntensity="medium" title="Outlier Analysis" className="mb-4 bg-healthcare-warning/10 dark:bg-healthcare-warning-dark/20">
        <p className="text-sm mb-3 dark:text-white">Outliers are defined as bed assignments taking {'>'}{formatProcessDuration(6, 'hours')} (approximately 2 standard deviations above mean). These cases represent 12% of total bed assignments.</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="text-sm font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-1">Source Distribution</h4>
            <ul className="text-sm space-y-1">
              <li className="flex justify-between">
                <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">ED Admissions:</span>
                <span className="dark:text-white">18% are outliers</span>
              </li>
              <li className="flex justify-between">
                <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">OR Admissions:</span>
                <span className="dark:text-white">6% are outliers</span>
              </li>
              <li className="flex justify-between">
                <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Direct Admissions:</span>
                <span className="dark:text-white">4% are outliers</span>
              </li>
              <li className="flex justify-between">
                <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Transfers:</span>
                <span className="dark:text-white">22% are outliers</span>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-1">Contributing Factors</h4>
            <ul className="text-sm space-y-1">
              {outlierCharacteristics.slice(0, 4).map((factor, index) => (
                <li key={index} className="flex justify-between">
                  <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{factor.factor}:</span>
                  <span className="dark:text-white">{factor.percentage}% of outliers</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>
      
      <Panel isSubpanel={true} dropLightIntensity="medium" title="Hospital-Specific Outlier Rates" className="mb-4 bg-healthcare-info/10 dark:bg-healthcare-info-dark/20">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-healthcare-info/20 dark:divide-healthcare-info-dark/30">
            <thead>
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-info dark:text-healthcare-info-dark uppercase tracking-wider">Hospital</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-info dark:text-healthcare-info-dark uppercase tracking-wider">Overall Outlier %</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-info dark:text-healthcare-info-dark uppercase tracking-wider">Top Source</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-info dark:text-healthcare-info-dark uppercase tracking-wider">Avg. Outlier Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-healthcare-info/20 dark:divide-healthcare-info-dark/30">
              <tr>
                <td className="px-3 py-2 text-sm dark:text-white">{NETWORK_FACILITY_NAMES[1]}</td>
                <td className="px-3 py-2 text-sm dark:text-white">14%</td>
                <td className="px-3 py-2 text-sm dark:text-white">ED (76%)</td>
                <td className="px-3 py-2 text-sm dark:text-white">{formatProcessDuration(8.2, 'hours')}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-sm dark:text-white">{NETWORK_FACILITY_NAMES[3]}</td>
                <td className="px-3 py-2 text-sm dark:text-white">11%</td>
                <td className="px-3 py-2 text-sm dark:text-white">ED (82%)</td>
                <td className="px-3 py-2 text-sm dark:text-white">{formatProcessDuration(7.6, 'hours')}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-sm dark:text-white">{NETWORK_FACILITY_NAMES[0]}</td>
                <td className="px-3 py-2 text-sm dark:text-white">6%</td>
                <td className="px-3 py-2 text-sm dark:text-white">Transfers (54%)</td>
                <td className="px-3 py-2 text-sm dark:text-white">{formatProcessDuration(6.8, 'hours')}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-sm dark:text-white">{NETWORK_FACILITY_NAMES[4]}</td>
                <td className="px-3 py-2 text-sm dark:text-white">15%</td>
                <td className="px-3 py-2 text-sm dark:text-white">Transfers (68%)</td>
                <td className="px-3 py-2 text-sm dark:text-white">{formatProcessDuration(9.1, 'hours')}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-sm dark:text-white">{NETWORK_FACILITY_NAMES[2]}</td>
                <td className="px-3 py-2 text-sm dark:text-white">18%</td>
                <td className="px-3 py-2 text-sm dark:text-white">Transfers (72%)</td>
                <td className="px-3 py-2 text-sm dark:text-white">{formatProcessDuration(9.7, 'hours')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
      
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-lg font-semibold dark:text-white">Problematic Pathways</h3>
        <div className="flex space-x-2">
          <button 
            onClick={() => setFilterOpen(!filterOpen)}
            className="flex items-center px-3 py-1 text-sm bg-healthcare-background dark:bg-healthcare-background-dark hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark dark:text-white rounded-md"
          >
            <Icon icon="carbon:filter" className="mr-1" />
            Filter
          </button>
        </div>
      </div>
      
      <Panel isSubpanel={true} dropLightIntensity="medium">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
            <thead className="bg-healthcare-background dark:bg-healthcare-background-dark">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Source & Complex Pathway</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Cases (24h)</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">% of Source</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Avg. Duration</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">Median</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase tracking-wider">% Outliers</th>
              </tr>
            </thead>
            <tbody className="bg-healthcare-surface dark:bg-healthcare-surface-dark divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              {otherPathways.map((pathway) => (
                <tr key={pathway.id} className="hover:bg-healthcare-surface-hover dark:hover:bg-healthcare-surface-hover-dark">
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <div className="font-medium">{pathway.source}</div>
                    <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{pathway.pathway}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{pathway.cases24h}</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{pathway.percentage}%</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{formatProcessDuration(pathway.avgDuration)}</td>
                  <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{formatProcessDuration(pathway.medianDuration)}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      pathway.outlierPercentage < 10 ? 'bg-healthcare-success/10 text-healthcare-success dark:bg-healthcare-success-dark/20 dark:text-healthcare-success-dark' :
                      pathway.outlierPercentage < 50 ? 'bg-healthcare-warning/10 text-healthcare-warning dark:bg-healthcare-warning-dark/20 dark:text-healthcare-warning-dark' :
                      'bg-healthcare-critical/10 text-healthcare-critical dark:bg-healthcare-critical-dark/20 dark:text-healthcare-critical-dark'
                    }`}>
                      {pathway.outlierPercentage}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
  
  
  // Create the Map dropdown for the header right section
  const mapDropdown = (
    <div className="flex items-center">
      <span className="text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mr-2">Map:</span>
      <select
        className="text-sm border border-healthcare-border dark:border-healthcare-border-dark rounded-md dark:bg-healthcare-surface-dark dark:text-white py-1 px-2"
        value={selectedMap}
        onChange={(e) => setSelectedMap(e.target.value)}
      >
        <option value="bed-assignment">Bed Assignment</option>
        <option value="or-turnover">OR Turnover</option>
        <option value="discharge">Discharge Process</option>
        <option value="lab-results">Lab Results</option>
      </select>
    </div>
  );

  return (
    <Panel title="Process Variants" headerRight={mapDropdown}>
      <TabNavigation
        menuGroups={menuGroups}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />
      
      <div className="mt-4">
        {activeTab === 'summary' && renderSummaryTab()}
        {activeTab === 'outliers' && renderOutliersTab()}
      </div>
    </Panel>
  );
};

export default VariantsViewPanel;
