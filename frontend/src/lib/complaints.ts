export const COMPLAINT_CATEGORIES = [
  {
    value: 'ROAD_ISSUES',
    label: 'Road Issues',
    description: 'Potholes, damaged roads, missing asphalt, unsafe crossings',
    icon: '🛣️',
  },
  {
    value: 'WATER_SUPPLY',
    label: 'Water Supply',
    description: 'No water, low pressure, pipeline leaks, contaminated supply',
    icon: '💧',
  },
  {
    value: 'DRAINAGE',
    label: 'Drainage',
    description: 'Blocked drains, flooding, open manholes, sewage overflow',
    icon: '🌊',
  },
  {
    value: 'STREET_LIGHTS',
    label: 'Street Lights',
    description: 'Non-working lights, dark streets, broken poles, wiring issues',
    icon: '💡',
  },
  {
    value: 'WASTE_MANAGEMENT',
    label: 'Waste Management',
    description: 'Uncollected garbage, illegal dumping, bin overflow, sanitation',
    icon: '♻️',
  },
  {
    value: 'OTHER',
    label: 'Other',
    description: 'Any other public infrastructure or governance issue',
    icon: '📋',
  },
] as const;

export const COMPLAINT_PRIORITIES = [
  { value: 'LOW', label: 'Low', description: 'Minor inconvenience, not urgent', color: 'bg-gray-100 text-gray-700' },
  { value: 'MEDIUM', label: 'Medium', description: 'Affects daily life, needs attention', color: 'bg-blue-100 text-blue-700' },
  { value: 'HIGH', label: 'High', description: 'Significant public safety or service impact', color: 'bg-orange-100 text-orange-700' },
  { value: 'URGENT', label: 'Urgent', description: 'Immediate danger or complete service failure', color: 'bg-red-100 text-red-700' },
] as const;

export const COMPLAINT_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  UNDER_REVIEW: 'Under Review',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const COMPLAINT_STATUS_COLORS: Record<string, string> = {
  OPEN: 'bg-yellow-100 text-yellow-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  UNDER_REVIEW: 'bg-purple-100 text-purple-800',
  RESOLVED: 'bg-green-100 text-green-800',
  CLOSED: 'bg-gray-100 text-gray-700',
};

export function getCategoryLabel(value: string) {
  return COMPLAINT_CATEGORIES.find((c) => c.value === value)?.label ?? value.replace(/_/g, ' ');
}

export function getPriorityLabel(value: string) {
  return COMPLAINT_PRIORITIES.find((p) => p.value === value)?.label ?? value;
}

export interface ComplaintFormData {
  category: string;
  title: string;
  description: string;
  priority: string;
  projectId: string;
  locationName: string;
  landmark: string;
  addressDetail: string;
  latitude: string;
  longitude: string;
  contactMobile: string;
  evidenceNote: string;
}

export interface ComplaintRecord {
  id: string;
  category: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  ward?: string;
  village?: string;
  constituency?: string;
  locationName?: string;
  landmark?: string;
  addressDetail?: string;
  latitude?: number;
  longitude?: number;
  contactMobile?: string;
  evidenceNote?: string;
  adminRemarks?: string;
  resolution?: string;
  aiEstimatedCost?: number;
  aiReport?: string;
  aiReportSent?: boolean;
  aiReportSentAt?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  project?: { id: string; name: string; status: string; locationName?: string };
  citizen?: { user: { name: string; phone?: string } };
  resolvedBy?: { name: string; role: string };
  updates?: Array<{
    id: string;
    status: string;
    note?: string;
    createdAt: string;
    updatedBy?: { name: string; role: string };
  }>;
}

export const emptyComplaintForm = (defaults?: Partial<ComplaintFormData>): ComplaintFormData => ({
  category: 'ROAD_ISSUES',
  title: '',
  description: '',
  priority: 'MEDIUM',
  projectId: '',
  locationName: '',
  landmark: '',
  addressDetail: '',
  latitude: '',
  longitude: '',
  contactMobile: '',
  evidenceNote: '',
  ...defaults,
});
