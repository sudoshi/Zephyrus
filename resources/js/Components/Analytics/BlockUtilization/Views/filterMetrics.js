/**
 * Derive aggregate Block Utilization metrics scoped to the active hierarchical
 * filters (hospital / location / specialty) so Trend, DayOfWeek, and NonPrime
 * views honor active selections consistently with ServiceView.
 */
export function resolveFilteredBlockMetrics(data, filters = {}) {
  const { selectedHospital, selectedLocation, selectedSpecialty } = filters || {};
  const hasFilter = Boolean(selectedHospital || selectedLocation || selectedSpecialty);

  if (!hasFilter || !Array.isArray(data?.serviceData) || data.serviceData.length === 0) {
    return {
      metrics: data.overallMetrics,
      filteredServices: data?.serviceData ?? [],
      filterLabel: null,
    };
  }

  let services = [...data.serviceData];
  if (selectedHospital) {
    services = services.filter((s) => Array.isArray(s.sites) && s.sites.some((site) => site.includes(selectedHospital)));
  }
  if (selectedLocation) {
    services = services.filter((s) => Array.isArray(s.sites) && s.sites.includes(selectedLocation));
  }
  if (selectedSpecialty) {
    services = services.filter((s) => s.name === selectedSpecialty);
  }

  const labelParts = [selectedHospital, selectedLocation, selectedSpecialty].filter(Boolean);
  const filterLabel = labelParts.join(' · ');

  if (services.length === 0) {
    return {
      metrics: {
        inBlockUtilization: 0,
        totalBlockUtilization: 0,
        nonPrimePercentage: 0,
      },
      filteredServices: [],
      filterLabel,
    };
  }

  const avg = (key) => {
    const vals = services.map((s) => Number(s?.metrics?.[key])).filter((n) => Number.isFinite(n));
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };

  return {
    metrics: {
      inBlockUtilization: avg('inBlockUtilization'),
      totalBlockUtilization: avg('totalBlockUtilization'),
      nonPrimePercentage: avg('nonPrimePercentage'),
    },
    filteredServices: services,
    filterLabel,
  };
}
