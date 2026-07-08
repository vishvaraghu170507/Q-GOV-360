import { useEffect, useState } from 'react';
import { api, formatCurrency, FUND_LABELS, CitizenRecord } from '../lib/api';
import { useRoleTheme } from '../hooks/useRoleTheme';
import { IndianRupee, Users, FolderOpen, AlertTriangle, TrendingUp, Plus, CheckCircle, Clock, LogIn } from 'lucide-react';

interface CitizenLoginLog {
  id: string;
  loginAt: string;
  rationCardNo: string;
  mobile: string;
  citizenName: string;
  constituency: string;
  village: string;
}

interface DashboardData {
  funds: Array<{ category: string; totalBudget: number; releasedAmount: number; remainingBalance: number; label?: string }>;
  projectAdmins: Array<{ id: string; name: string; email: string }>;
  citizenCount: number;
  pendingCitizens: number;
  recentReleases: Array<{ amount: number; releasedAt: string; fund: { category: string }; releaser: { name: string } }>;
  activeAlerts: number;
  totalReleased: number;
  recentCitizenLogins: CitizenLoginLog[];
}

export default function FundAdminDashboard() {
  const theme = useRoleTheme();
  const [data, setData] = useState<DashboardData | null>(null);
  const [citizens, setCitizens] = useState<CitizenRecord[]>([]);
  const [citizenFilter, setCitizenFilter] = useState<'PENDING' | 'VERIFIED' | 'ALL'>('PENDING');
  const [showRelease, setShowRelease] = useState(false);
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [releaseForm, setReleaseForm] = useState({ category: 'MLA_FUND', amount: '', notes: '' });

  const loadCitizens = (filter: string) => {
    const query = filter === 'ALL' ? '' : `?status=${filter}`;
    api<CitizenRecord[]>(`/citizens${query}`).then(setCitizens).catch(console.error);
  };

  useEffect(() => {
    api<DashboardData>('/dashboard/fund-admin').then(setData).catch(console.error);
    loadCitizens('PENDING');
  }, []);

  useEffect(() => {
    loadCitizens(citizenFilter === 'ALL' ? 'ALL' : citizenFilter);
  }, [citizenFilter]);

  const verifyCitizen = async (id: string) => {
    await api(`/citizens/${id}/verify`, { method: 'PATCH' });
    loadCitizens(citizenFilter === 'ALL' ? 'ALL' : citizenFilter);
    api<DashboardData>('/dashboard/fund-admin').then(setData);
  };

  const createProjectAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api<{ email: string; name: string }>('/funds/create-project-admin', {
        method: 'POST',
        body: JSON.stringify({ ...adminForm, email: adminForm.email.trim() }),
      });
      alert(`Project Admin created.\n\nEmail: ${created.email}\nPassword: (the one you entered)\n\nThey can now sign in on the Project Admin tab.`);
      setShowCreateAdmin(false);
      setAdminForm({ name: '', email: '', password: '', phone: '' });
      api<DashboardData>('/dashboard/fund-admin').then(setData);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create Project Admin');
    }
  };

  const rejectCitizen = async (id: string) => {
    await api(`/citizens/${id}/reject`, { method: 'PATCH', body: JSON.stringify({}) });
    loadCitizens(citizenFilter === 'ALL' ? 'ALL' : citizenFilter);
    api<DashboardData>('/dashboard/fund-admin').then(setData);
  };

  const handleRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/funds/release', {
      method: 'POST',
      body: JSON.stringify({ category: releaseForm.category, amount: parseFloat(releaseForm.amount), notes: releaseForm.notes }),
    });
    setShowRelease(false);
    api<DashboardData>('/dashboard/fund-admin').then(setData);
  };

  if (!data) return <div className="animate-pulse h-64 bg-gray-200 rounded-xl" />;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fund Admin Dashboard</h1>
          <p className="text-gray-600">Government Finance Department — Treasury Control Center</p>
        </div>
        <button onClick={() => setShowRelease(true)} className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${theme.btn}`}>
          <Plus className="h-4 w-4" /> Release Funds
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <StatCard icon={IndianRupee} label="Total Released" value={formatCurrency(data.totalReleased)} color="blue" />
        <StatCard icon={FolderOpen} label="Fund Categories" value={String(data.funds.length)} color="green" />
        <StatCard icon={Users} label="Verified Citizens" value={String(data.citizenCount)} color="purple" />
        <StatCard icon={Clock} label="Pending Verification" value={String(data.pendingCitizens ?? 0)} color="red" />
        <StatCard icon={AlertTriangle} label="Active AI Alerts" value={String(data.activeAlerts)} color="red" />
      </div>

      {showRelease && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Release Government Funds</h3>
            <form onSubmit={handleRelease} className="space-y-4">
              <select value={releaseForm.category} onChange={(e) => setReleaseForm({ ...releaseForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                {Object.entries(FUND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input type="number" placeholder="Amount (₹)" value={releaseForm.amount} onChange={(e) => setReleaseForm({ ...releaseForm, amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <textarea placeholder="Release notes" value={releaseForm.notes} onChange={(e) => setReleaseForm({ ...releaseForm, notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              <div className="flex gap-2">
                <button type="submit" className={`flex-1 py-2 rounded-lg ${theme.btn}`}>Release & Notify</button>
                <button type="button" onClick={() => setShowRelease(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><TrendingUp className={`h-5 w-5 ${theme.sectionIcon}`} /> Fund Categories</h2>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {data.funds.map((f) => (
              <div key={f.category} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-sm">{FUND_LABELS[f.category] || f.label}</p>
                  <p className="text-xs text-gray-500">Released: {formatCurrency(f.releasedAmount)}</p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold ${theme.accent}`}>{formatCurrency(f.remainingBalance)}</p>
                  <p className="text-xs text-gray-500">Available</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Recent Fund Releases</h2>
          <div className="space-y-3">
            {data.recentReleases.length === 0 ? (
              <p className="text-gray-500 text-sm">No fund releases yet. Use Release Funds to add one.</p>
            ) : data.recentReleases.map((r, i) => (
              <div key={i} className={`flex items-center justify-between p-3 rounded-r-lg ${theme.cardAccent}`}>
                <div>
                  <p className="font-medium text-sm">{FUND_LABELS[r.fund.category]}</p>
                  <p className="text-xs text-gray-500">by {r.releaser.name} · {new Date(r.releasedAt).toLocaleDateString()}</p>
                </div>
                <p className={`font-bold ${theme.accent}`}>{formatCurrency(r.amount)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <LogIn className={`h-5 w-5 ${theme.sectionIcon}`} /> Recent Citizen Logins
        </h2>
        {!data.recentCitizenLogins?.length ? (
          <p className="text-gray-500 text-sm">No citizen logins recorded yet.</p>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {data.recentCitizenLogins.map((log) => (
              <div key={log.id} className={`p-4 rounded-lg ${theme.cardAccent}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{log.citizenName}</p>
                    <p className="text-sm text-gray-600">Ration Card: {log.rationCardNo} · {log.mobile}</p>
                    <p className="text-xs text-gray-500">{log.village}, {log.constituency}</p>
                  </div>
                  <p className="text-xs text-gray-500 shrink-0">{new Date(log.loginAt).toLocaleString('en-IN')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5 text-purple-600" /> Citizen Management
          </h2>
          <div className="flex gap-2">
            {(['PENDING', 'VERIFIED', 'ALL'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setCitizenFilter(f)}
                className={`px-3 py-1 text-xs rounded-full font-medium ${
                  citizenFilter === f ? theme.filterActive : 'bg-gray-100 text-gray-600'
                }`}
              >
                {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
        {citizens.length === 0 ? (
          <p className="text-gray-500 text-sm">No citizens in this category.</p>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {citizens.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">{c.user.name}</p>
                  <p className="text-sm text-gray-600">{c.rationCardNo} · {c.mobile}</p>
                  <p className="text-xs text-gray-500">{c.village}, {c.constituency} · {c.ward}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    c.verificationStatus === 'VERIFIED' ? 'bg-green-100 text-green-700' :
                    c.verificationStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>{c.verificationStatus}</span>
                  {c.verificationStatus === 'PENDING' && (
                    <>
                      <button onClick={() => verifyCitizen(c.id)} className="p-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700" title="Verify">
                        <CheckCircle className="h-4 w-4" />
                      </button>
                      <button onClick={() => rejectCitizen(c.id)} className="px-2 py-1 text-xs border border-red-300 text-red-600 rounded-lg hover:bg-red-50">
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Project Administrators</h2>
          <button onClick={() => setShowCreateAdmin(true)} className={`px-3 py-1.5 text-sm rounded-lg ${theme.btn}`}>
            + Create Project Admin
          </button>
        </div>
        {data.projectAdmins.length === 0 ? (
          <p className="text-gray-500 text-sm">No Project Admins yet. Create accounts with official government emails.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.projectAdmins.map((a) => (
              <div key={a.id} className="p-4 border rounded-lg">
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-gray-500">{a.email}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateAdmin && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Create Project Admin Account</h3>
            <form onSubmit={createProjectAdmin} className="space-y-3">
              <input type="text" placeholder="Full Name" value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input type="email" placeholder="Official email (e.g. officer@tn.gov.in)" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input type="tel" placeholder="Phone (optional)" value={adminForm.phone} onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <input type="password" placeholder="Temporary password" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <div className="flex gap-2 pt-2">
                <button type="submit" className={`flex-1 py-2 rounded-lg ${theme.btn}`}>Create Account</button>
                <button type="button" onClick={() => setShowCreateAdmin(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: typeof IndianRupee; label: string; value: string; color: string }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    red: 'bg-red-50 text-red-600',
  };
  return (
    <div className="bg-white rounded-xl shadow-sm border p-5">
      <div className={`inline-flex p-2 rounded-lg ${colors[color]} mb-3`}>
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
