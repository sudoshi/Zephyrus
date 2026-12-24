import React, { useState, useEffect, useId, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Filter, X, ChevronDown, ChevronUp } from 'lucide-react';
import { NETWORK_FACILITY_NAMES } from '@/constants/summitHospital';

/**
 * Hierarchical filters component for analytics dashboards
 * Provides a structured filtering approach with a clear hierarchy. It has no date
 * range: every dashboard charts the period it was sent, so one would do nothing.
 */
const HierarchicalFilters = ({
  locations = [],
  services = [],
  providers = [],
  onFilterChange,
  initialFilters = {},
  className = ''
}) => {
  const fieldId = useId();

  // Hospital list (hardcoded as per requirements)
  const hospitals = [
    { id: 'marh', name: NETWORK_FACILITY_NAMES[0] },
    { id: 'memh', name: NETWORK_FACILITY_NAMES[1] },
    { id: 'ollh', name: NETWORK_FACILITY_NAMES[2] },
    { id: 'vorh', name: NETWORK_FACILITY_NAMES[3] }
  ];
  
  // Filter state
  const [selectedHospital, setSelectedHospital] = useState(initialFilters.selectedHospital || '');
  const [selectedLocation, setSelectedLocation] = useState(initialFilters.selectedLocation || '');
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialFilters.selectedSpecialty || '');
  const [selectedSurgeon, setSelectedSurgeon] = useState(initialFilters.selectedSurgeon || '');
  
  // UI state
  const [isExpanded, setIsExpanded] = useState(true);
  
  // Filtered options based on hierarchy
  const availableLocations = useMemo(() => {
    if (!selectedHospital) return [];
    
    return locations.filter(location => 
      location.hospitalId === selectedHospital || 
      (location.name && location.name.includes(selectedHospital.toUpperCase()))
    );
  }, [selectedHospital, locations]);
  
  const availableSpecialties = useMemo(() => {
    if (!selectedLocation) return [];
    
    // In a real application, you would filter specialties based on the selected location
    // For now, we'll return all specialties
    return services;
  }, [selectedLocation, services]);
  
  const availableSurgeons = useMemo(() => {
    if (!selectedSpecialty) return [];
    
    return providers.filter(provider => 
      provider.specialty && provider.specialty.includes(selectedSpecialty)
    );
  }, [selectedSpecialty, providers]);
  
  // Update parent component when filters change
  useEffect(() => {
    const filters = {
      selectedHospital,
      selectedLocation,
      selectedSpecialty,
      selectedSurgeon
    };
    
    onFilterChange(filters);
  }, [
    selectedHospital,
    selectedLocation,
    selectedSpecialty,
    selectedSurgeon
  ]);
  
  // Reset dependent filters when parent filter changes
  useEffect(() => {
    if (selectedHospital === '') {
      setSelectedLocation('');
    }
  }, [selectedHospital]);
  
  useEffect(() => {
    if (selectedLocation === '') {
      setSelectedSpecialty('');
    }
  }, [selectedLocation]);
  
  useEffect(() => {
    if (selectedSpecialty === '') {
      setSelectedSurgeon('');
    }
  }, [selectedSpecialty]);
  
  // Clear all filters
  const handleClearAllFilters = () => {
    setSelectedHospital('');
    setSelectedLocation('');
    setSelectedSpecialty('');
    setSelectedSurgeon('');
  };
  
  // Get active filters for display
  const activeFilters = useMemo(() => {
    const filters = [];
    
    if (selectedHospital) {
      const hospital = hospitals.find(h => h.id === selectedHospital);
      filters.push({
        type: 'hospital',
        id: selectedHospital,
        label: hospital ? hospital.name : selectedHospital,
        onRemove: () => setSelectedHospital('')
      });
    }
    
    if (selectedLocation) {
      const location = locations.find(l => l.id === selectedLocation);
      filters.push({
        type: 'location',
        id: selectedLocation,
        label: location ? location.name : selectedLocation,
        onRemove: () => setSelectedLocation('')
      });
    }
    
    if (selectedSpecialty) {
      filters.push({
        type: 'specialty',
        id: selectedSpecialty,
        label: selectedSpecialty,
        onRemove: () => setSelectedSpecialty('')
      });
    }
    
    if (selectedSurgeon) {
      const surgeon = providers.find(p => p.id === selectedSurgeon);
      filters.push({
        type: 'surgeon',
        id: selectedSurgeon,
        label: surgeon ? surgeon.name : selectedSurgeon,
        onRemove: () => setSelectedSurgeon('')
      });
    }
    
    return filters;
  }, [
    selectedHospital,
    selectedLocation,
    selectedSpecialty,
    selectedSurgeon,
    hospitals,
    locations,
    providers
  ]);
  
  return (
    <div className={`healthcare-card ${className}`}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark flex items-center">
          <Filter className="mr-2 h-5 w-5" />
          Filters
        </h3>
        <button 
          className="text-lg text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          aria-label="Show filters"
        >
          {isExpanded ? <ChevronUp className="panel-label-icon" /> : <ChevronDown className="panel-label-icon" />}
        </button>
      </div>
      
      {isExpanded && (
        <>
          {/* Hospital Selection (Highest Level) */}
          <div className="mb-4">
            <label htmlFor={`${fieldId}-hospital`} className="block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-1">
              Hospital
            </label>
            <select 
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark border border-healthcare-border dark:border-healthcare-border-dark rounded-md w-full p-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
              id={`${fieldId}-hospital`}
              value={selectedHospital} 
              onChange={(e) => setSelectedHospital(e.target.value)}
            >
              <option value="">Select Hospital</option>
              {hospitals.map(hospital => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.name}
                </option>
              ))}
            </select>
          </div>
          
          {/* OR Locations (Second Level) */}
          <div className="mb-4">
            <label htmlFor={`${fieldId}-location`} className="block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-1">
              OR Location
            </label>
            <select 
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark border border-healthcare-border dark:border-healthcare-border-dark rounded-md w-full p-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
              id={`${fieldId}-location`}
              value={selectedLocation} 
              onChange={(e) => setSelectedLocation(e.target.value)}
              disabled={!selectedHospital}
            >
              <option value="">Select OR Location</option>
              {availableLocations.map(location => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
            {!selectedHospital && (
              <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
                Please select a hospital first
              </p>
            )}
          </div>
          
          {/* Specialties (Third Level) */}
          <div className="mb-4">
            <label htmlFor={`${fieldId}-specialty`} className="block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-1">
              Specialty
            </label>
            <select 
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark border border-healthcare-border dark:border-healthcare-border-dark rounded-md w-full p-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
              id={`${fieldId}-specialty`}
              value={selectedSpecialty} 
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              disabled={!selectedLocation}
            >
              <option value="">Select Specialty</option>
              {availableSpecialties.map(specialty => (
                <option key={typeof specialty === 'string' ? specialty : specialty.id} value={typeof specialty === 'string' ? specialty : specialty.id}>
                  {typeof specialty === 'string' ? specialty : specialty.name}
                </option>
              ))}
            </select>
            {!selectedLocation && (
              <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
                Please select an OR location first
              </p>
            )}
          </div>
          
          {/* Surgeons (Fourth Level) */}
          <div className="mb-4">
            <label htmlFor={`${fieldId}-surgeon`} className="block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-1">
              Surgeon
            </label>
            <select 
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark border border-healthcare-border dark:border-healthcare-border-dark rounded-md w-full p-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
              id={`${fieldId}-surgeon`}
              value={selectedSurgeon} 
              onChange={(e) => setSelectedSurgeon(e.target.value)}
              disabled={!selectedSpecialty}
            >
              <option value="">Select Surgeon</option>
              {availableSurgeons.map(surgeon => (
                <option key={surgeon.id} value={surgeon.id}>
                  {surgeon.name}
                </option>
              ))}
            </select>
            {!selectedSpecialty && (
              <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
                Please select a specialty first
              </p>
            )}
          </div>
          
          {/* Active Filters */}
          {activeFilters.length > 0 && (
            <div className="mt-4 pt-4 border-t border-healthcare-border dark:border-healthcare-border-dark">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  Active Filters
                </h4>
                <button 
                  className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark"
                  onClick={handleClearAllFilters}
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeFilters.map(filter => (
                  <div 
                    key={`${filter.type}-${filter.id}`}
                    className="bg-healthcare-surface-hover dark:bg-healthcare-surface-hover-dark px-2 py-1 rounded-md text-xs flex items-center"
                  >
                    <span className="mr-1">{filter.type}:</span>
                    <span className="font-medium">{filter.label}</span>
                    <button 
                      className="ml-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark"
                      onClick={filter.onRemove}
                      aria-label={`Remove ${filter.type} filter: ${filter.label}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

HierarchicalFilters.propTypes = {
  locations: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string, // Made optional
      hospitalId: PropTypes.string
    })
  ),
  services: PropTypes.arrayOf(
    PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string
      })
    ])
  ),
  providers: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
      specialty: PropTypes.string
    })
  ),
  onFilterChange: PropTypes.func.isRequired,
  initialFilters: PropTypes.object,
  className: PropTypes.string
};

export default HierarchicalFilters;
