const API_BASE = '/api';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const message = err.error || res.statusText || 'Request failed';
    if (message === 'Internal Server Error' && !res.headers.get('content-type')?.includes('json')) {
      throw new Error('Backend error — make sure the backend is running and the database is set up (see README).');
    }
    throw new Error(message);
  }
  return res.json();
}

export const authApi = {
  fundAdminLogin: (email: string, password: string) =>
    api<{ token: string; user: User }>('/auth/fund-admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  setupFundAdmin: (name: string, email: string, password: string) =>
    api<{ token: string; user: User; message: string }>('/auth/setup/fund-admin', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  getSetupStatus: () => api<{ needsFundAdminSetup: boolean }>('/auth/setup-status'),
  projectAdminLogin: (email: string, password: string) =>
    api<{ token: string; user: User }>('/auth/project-admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  citizenSignup: (data: CitizenSignupData) =>
    api<{ message: string; status: string }>('/auth/citizen/signup', { method: 'POST', body: JSON.stringify(data) }),
  requestOtp: (rationCardNo: string, mobile: string) =>
    api<{ message: string; mobile: string }>('/auth/citizen/request-otp', { method: 'POST', body: JSON.stringify({ rationCardNo, mobile }) }),
  verifyOtp: (rationCardNo: string, mobile: string, otp: string) =>
    api<{ token: string; user: User }>('/auth/citizen/verify-otp', { method: 'POST', body: JSON.stringify({ rationCardNo, mobile, otp }) }),
  me: () => api<User>('/auth/me'),
};

export interface CitizenSignupData {
  name: string;
  rationCardNo: string;
  mobile: string;
  village: string;
  constituency: string;
  ward?: string;
}

export interface CitizenRecord {
  id: string;
  rationCardNo: string;
  mobile: string;
  village: string;
  constituency: string;
  ward: string;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  isVerified: boolean;
  createdAt: string;
  user: { name: string; phone: string; createdAt: string };
}

export interface User {
  id: string;
  name: string;
  email?: string;
  role: 'FUND_ADMIN' | 'PROJECT_ADMIN' | 'CITIZEN';
  rationCardNo?: string;
  constituency?: string;
  ward?: string;
  village?: string;
}

export function formatCurrency(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export const FUND_LABELS: Record<string, string> = {
  MLA_FUND: 'MLA Fund',
  MP_FUND: 'MP Fund',
  PANCHAYAT_FUND: 'Panchayat Fund',
  MUNICIPALITY_FUND: 'Municipality Fund',
  STATE_SCHEME_FUND: 'State Scheme Fund',
  CENTRAL_SCHEME_FUND: 'Central Scheme Fund',
  CSR_FUND: 'CSR Fund',
  DISASTER_RELIEF_FUND: 'Disaster Relief Fund',
  OTHER_FUNDS: 'Other Funds',
};
