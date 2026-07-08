import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatCurrency, FUND_LABELS } from '../lib/api';
import { useRoleTheme } from '../hooks/useRoleTheme';
import { IndianRupee, MessageSquarePlus, MapPin, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface Project {
  id: string;
  name: string;
  description: string;
  status: string;
  totalBudget: number;
  spentAmount: number;
  progressPercent: number;
  startDate?: string;
  expectedEndDate?: string;
  completedAt?: string;
  locationName: string;
  village: string;
  ward: string;
  constituency: string;
  funds: Array<{ fund: { category: string }; allocatedAmount: number }>;
}

interface DashboardData {
  citizen: { name: string; constituency: string; ward: string; village: string; rationCardNo: string; mobile?: string };
  funds: Array<{ category: string; releasedAmount: number; remainingBalance: number; label?: string }>;
  developmentScore: {
    overallScore: number; roadsScore: number; waterScore: number; healthcareScore: number;
    educationScore: number; lightingScore: number;
  } | null;
}

export default function CitizenDashboard() {
  const theme = useRoleTheme();
  const [data, setData] = useState<DashboardData | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeTab, setActiveTab] = useState<'working' | 'pending' | 'completed'>('working');

  useEffect(() => {
    api<DashboardData>('/dashboard/citizen').then(setData).catch(console.error);
    api<Project[]>('/projects').then(setProjects).catch(console.error);
  }, []);

  if (!data) return <div className="animate-pulse h-64 bg-gray-200 rounded-xl" />;

  const fundChartData = data.funds.filter((f) => f.releasedAmount > 0).map((f) => ({
    name: (FUND_LABELS[f.category] || f.label || '').replace(' Fund', ''),
    released: f.releasedAmount,
  }));

  const devScores = data.developmentScore ? [
    { name: 'Roads', score: data.developmentScore.roadsScore },
    { name: 'Water', score: data.developmentScore.waterScore },
    { name: 'Healthcare', score: data.developmentScore.healthcareScore },
    { name: 'Education', score: data.developmentScore.educationScore },
    { name: 'Lighting', score: data.developmentScore.lightingScore },
  ] : [];

  const COLORS = [theme.chartPrimary, '#ca8a04', '#a16207', '#854d0e', '#713f12'];

  return (
    <div className="space-y-8">
      <div className={`rounded-2xl p-6 ${theme.hero} ${theme.headerText}`}>
        <h1 className="text-2xl font-bold">Welcome, {data.citizen.name}</h1>
        <p className={`mt-1 flex items-center gap-2 ${theme.heroSub}`}>
          <MapPin className="h-4 w-4" /> {data.citizen.village}, {data.citizen.ward} · {data.citizen.constituency}
        </p>
        <p className={`text-sm mt-2 ${theme.heroMuted}`}>Ration Card: {data.citizen.rationCardNo} · Track every rupee of public money</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${theme.accentBg}`}><IndianRupee className={`h-5 w-5 ${theme.accent}`} /></div>
            <div>
              <p className="text-2xl font-bold">{formatCurrency(data.funds.reduce((s, f) => s + f.releasedAmount, 0))}</p>
              <p className="text-sm text-gray-500">Total Funds Released</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${theme.accentBg}`}><TrendingUp className={`h-5 w-5 ${theme.accent}`} /></div>
            <div>
              <p className="text-2xl font-bold">{data.developmentScore?.overallScore ?? '—'}</p>
              <p className="text-sm text-gray-500">Development Score</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <Link to="/complaints" className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${theme.btn}`}>
          <MessageSquarePlus className="h-4 w-4" /> File Complaint
        </Link>
        <Link to="/map" className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${theme.btnOutline}`}>
          <MapPin className="h-4 w-4" /> View GIS Map
        </Link>
      </div>

      {/* Project Status Center */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              📂 Project Status Center
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Track start/end dates, fund sources, and every rupee spent</p>
          </div>
          <div className="flex gap-1.5 bg-gray-100 p-1 rounded-lg">
            {(['working', 'pending', 'completed'] as const).map((tab) => {
              const count = tab === 'working' ? projects.filter(p => p.status === 'ACTIVE' || p.status === 'IN_PROGRESS').length
                          : tab === 'pending' ? projects.filter(p => p.status === 'DRAFT' || p.status === 'ON_HOLD').length
                          : projects.filter(p => p.status === 'COMPLETED').length;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                    activeTab === tab ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {tab === 'working' ? '🏗️ Working' : tab === 'pending' ? '⏳ Pending' : '✅ Completed'} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Project List */}
        {(() => {
          const filtered = projects.filter(p => {
            if (activeTab === 'working') return p.status === 'ACTIVE' || p.status === 'IN_PROGRESS';
            if (activeTab === 'pending') return p.status === 'DRAFT' || p.status === 'ON_HOLD';
            return p.status === 'COMPLETED';
          });

          if (filtered.length === 0) {
            return (
              <div className="text-center py-10 border border-dashed rounded-xl bg-gray-50/50">
                <p className="text-sm text-gray-400">No {activeTab} projects found in your area.</p>
              </div>
            );
          }

          return (
            <div className="space-y-4">
              {filtered.map((p) => (
                <div key={p.id} className="border rounded-xl p-5 bg-gray-50/20 hover:shadow-md transition">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase ${
                          p.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                          p.status === 'ACTIVE' || p.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>{p.status.replace('_', ' ')}</span>
                        <span className="text-[10px] text-gray-500">📍 {p.locationName}</span>
                      </div>
                      <h3 className="font-semibold text-gray-900 text-base">{p.name}</h3>
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2">{p.description}</p>

                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs text-gray-500 bg-white p-2.5 rounded-lg border">
                        {p.startDate && (
                          <span>🚀 <strong>Started:</strong> {new Date(p.startDate).toLocaleDateString('en-IN')}</span>
                        )}
                        {p.expectedEndDate && p.status !== 'COMPLETED' && (
                          <span>📅 <strong>Target End:</strong> {new Date(p.expectedEndDate).toLocaleDateString('en-IN')}</span>
                        )}
                        {p.completedAt && (
                          <span>✅ <strong>Completed At:</strong> {new Date(p.completedAt).toLocaleDateString('en-IN')}</span>
                        )}
                        <span>💰 <strong>Spent:</strong> {formatCurrency(p.spentAmount)} / {formatCurrency(p.totalBudget)}</span>
                      </div>

                      {/* Fund Sources */}
                      {p.funds && p.funds.length > 0 && (
                        <div className="mt-3">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Fund Allocations:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {p.funds.map((fs, idx) => (
                              <span key={idx} className="px-2 py-1 bg-gray-100 rounded text-[10px] text-gray-600">
                                {FUND_LABELS[fs.fund.category]}: <strong>{formatCurrency(fs.allocatedAmount)}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-3 shrink-0 self-center">
                      <div className="text-right">
                        <p className="text-xs text-gray-400">Progress</p>
                        <p className="text-sm font-bold text-gray-700">{p.progressPercent}%</p>
                      </div>
                      <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${theme.progress}`} style={{ width: `${p.progressPercent}%` }} />
                      </div>
                      <Link
                        to={`/projects/${p.id}`}
                        className={`mt-2 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border hover:bg-gray-50 transition ${theme.link}`}
                      >
                        Every Rupee Breakdown →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Fund Transparency — Every Rupee</h2>
          {fundChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={fundChartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="released" fill={theme.chartPrimary} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-500 text-sm">No funds released yet in your area.</p>
          )}
        </div>

        {devScores.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold mb-4">Development Score Breakdown</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={devScores} dataKey="score" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, score }) => `${name}: ${score}`}>
                  {devScores.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}