export interface AncillaryServiceDefinition {
  readonly id: string;
  readonly name: string;
  readonly category: 'imaging' | 'therapy' | 'support';
  readonly description: string;
  readonly avgTime: string;
  readonly criteria: readonly string[];
}

export interface AncillaryServiceCategory {
  readonly name: string;
  readonly services: readonly string[];
}

export const services: readonly AncillaryServiceDefinition[] = [
  // Imaging & Diagnostics
  { id: 'stress', name: 'Stress Test', category: 'imaging', description: 'Cardiac stress testing service', avgTime: '60 min', criteria: ['Scheduled', 'Urgent'] },
  { id: 'echo', name: 'Echo/Vascular', category: 'imaging', description: 'Echocardiogram and vascular imaging', avgTime: '45 min', criteria: ['Scheduled', 'Urgent'] },
  { id: 'ct_mri', name: 'CT/MRI', category: 'imaging', description: 'CT and MRI imaging services', avgTime: '60 min', criteria: ['Stat', 'Urgent', 'Routine'] },
  { id: 'diagnostic', name: 'Diagnostic', category: 'imaging', description: 'General diagnostic imaging', avgTime: '30 min', criteria: ['Stat', 'Routine'] },
  { id: 'ir', name: 'IR', category: 'imaging', description: 'Interventional Radiology procedures', avgTime: '90 min', criteria: ['Scheduled', 'Urgent'] },
  // Therapy & Rehabilitation
  { id: 'pt_ot', name: 'PT/OT', category: 'therapy', description: 'Physical and Occupational Therapy', avgTime: '45 min', criteria: ['Initial Eval', 'Follow-up'] },
  { id: 'respiratory', name: 'Respiratory', category: 'therapy', description: 'Respiratory therapy services', avgTime: '30 min', criteria: ['Stat', 'Routine'] },
  { id: 'dialysis', name: 'Dialysis', category: 'therapy', description: 'Dialysis treatment services', avgTime: '240 min', criteria: ['Scheduled', 'Urgent'] },
  // Support Services
  { id: 'pharmacy', name: 'Pharmacy', category: 'support', description: 'Medication dispensing and consultation', avgTime: '45 min', criteria: ['Stat', 'Routine'] },
  { id: 'lab', name: 'Lab', category: 'support', description: 'Laboratory services', avgTime: '60 min', criteria: ['Stat', 'Routine'] },
  { id: 'snf', name: 'SNF', category: 'support', description: 'Skilled Nursing Facility coordination', avgTime: '120 min', criteria: ['Routine'] },
  { id: 'palliative', name: 'Palliative', category: 'support', description: 'Palliative care services', avgTime: '60 min', criteria: ['Routine', 'Urgent'] },
  { id: 'infectious', name: 'Infectious', category: 'support', description: 'Infectious disease consultation', avgTime: '45 min', criteria: ['Routine', 'Urgent'] },
  { id: 'diabetes', name: 'Diabetes', category: 'support', description: 'Diabetes management services', avgTime: '45 min', criteria: ['Routine'] },
  { id: 'education', name: 'Education', category: 'support', description: 'Patient education services', avgTime: '30 min', criteria: ['Routine'] },
  { id: 'dme', name: 'DME', category: 'support', description: 'Durable Medical Equipment', avgTime: '60 min', criteria: ['Routine'] },
];

export const serviceCategories: Record<'imaging' | 'therapy' | 'support', AncillaryServiceCategory> = {
  imaging: {
    name: 'Imaging & Diagnostics',
    services: ['stress', 'echo', 'ct_mri', 'diagnostic', 'ir'],
  },
  therapy: {
    name: 'Therapy & Rehabilitation',
    services: ['pt_ot', 'respiratory', 'dialysis'],
  },
  support: {
    name: 'Support Services',
    services: ['pharmacy', 'lab', 'snf', 'palliative', 'infectious', 'diabetes', 'education', 'dme'],
  },
};
