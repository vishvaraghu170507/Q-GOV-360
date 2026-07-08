import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatCurrency, FUND_LABELS } from '../lib/api';
import { useRoleTheme } from '../hooks/useRoleTheme';
import { FolderOpen, Upload, AlertTriangle, Atom, CheckCircle, Clock, IndianRupee, Send, Brain, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react';

interface FundRecord {
  category: string;
  totalBudget: number;
  releasedAmount: number;
  remainingBalance: number;
  label?: string;
}

interface FundReleaseRecord {
  amount: number;
  releasedAt: string;
  fund: { category: string };
  releaser: { name: string };
}

interface ComplaintRecord {
  id: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  description: string;
  locationName?: string;
  contactMobile?: string;
  citizen?: { user: { name: string; phone?: string } };
  aiEstimatedCost?: number;
  aiReport?: string;
  aiReportSent?: boolean;
}

interface DashboardData {
  projects: Array<{
    id: string; name: string; status: string; progressPercent: number; totalBudget: number; spentAmount: number;
    uploads: unknown[]; complaints: unknown[]; aiAlerts: unknown[];
  }>;
  stats: { total: number; active: number; completed: number; pendingUploads: number; openComplaints: number; aiAlerts: number };
  quantumRecommendations: Array<{
    id: string; priority: number; recommendedAmount: number; benefitScore: number; reasoning: string;
    fundCategory: string; project: { name: string };
  }>;
  funds: FundRecord[];
  totalReleased: number;
  recentReleases: FundReleaseRecord[];
  complaints: ComplaintRecord[];
}

export default function ProjectAdminDashboard() {
  const theme = useRoleTheme();
  const [data, setData] = useState<DashboardData | null>(null);
  const [aiAlerts, setAiAlerts] = useState<Array<{ id: string; title: string; severity: string; description: string; project?: { name: string } }>>([]);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [expandedComplaintId, setExpandedComplaintId] = useState<string | null>(null);

  const loadDashboard = () => {
    api<DashboardData>('/dashboard/project-admin').then(setData).catch(console.error);
    api<typeof aiAlerts>('/ai/alerts').then(setAiAlerts).catch(console.error);
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const acceptRecommendation = async (id: string) => {
    await api(`/quantum/recommendations/${id}`, { method: 'PATCH', body: JSON.stringify({ isAccepted: true }) });
    loadDashboard();
  };

  const runAIAnalysis = async () => {
    await api('/ai/analyze', { method: 'POST' });
    loadDashboard();
  };

  const runComplaintAI = async (complaintId: string) => {
    setAnalyzingId(complaintId);
    try {
      await api(`/complaints/${complaintId}/ai-analyze`, { method: 'POST' });
      loadDashboard();
      setExpandedComplaintId(complaintId);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'AI costing analysis failed');
    } finally {
      setAnalyzingId(null);
    }
  };

  const sendComplaintReport = async (complaintId: string) => {
    setSendingId(complaintId);
    try {
      await api(`/complaints/${complaintId}/send-report`, { method: 'POST' });
      alert('AI Report successfully shared to Citizen Dashboard and sent via SMS!');
      loadDashboard();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send report');
    } finally {
      setSendingId(null);
    }
  };

  if (!data) return <div className="animate-pulse h-64 bg-gray-200 rounded-xl" />;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Project Admin Dashboard</h1>
          <p className="text-gray-600">Monitor projects, verify uploads, review AI alerts & quantum recommendations</p>
        </div>
        <button onClick={runAIAnalysis} className={`px-4 py-2 rounded-lg transition flex items-center gap-2 ${theme.btn}`}>
          <AlertTriangle className="h-4 w-4" /> Run AI Analysis
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <MiniStat icon={FolderOpen} label="Projects" value={data.stats.total} />
        <MiniStat icon={Clock} label="Active" value={data.stats.active} color="blue" />
        <MiniStat icon={CheckCircle} label="Completed" value={data.stats.completed} color="green" />
        <MiniStat icon={Upload} label="Pending Uploads" value={data.stats.pendingUploads} color="orange" />
        <MiniStat icon={AlertTriangle} label="AI Alerts" value={data.stats.aiAlerts} color="purple" />
      </div>

      {/* Treasury Fund Releases & Available Balances */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <IndianRupee className={`h-5 w-5 ${theme.sectionIcon}`} /> Treasury Fund Releases
          </h2>
          <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">
            Total Released: {formatCurrency(data.totalReleased)}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-60 overflow-y-auto pr-1">
          {data.funds.map((f) => (
            <div key={f.category} className="p-3 bg-gray-50 border rounded-lg flex flex-col justify-between">
              <div>
                <p className="font-semibold text-xs text-gray-700 truncate">{FUND_LABELS[f.category] || f.label}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">Released: {formatCurrency(f.releasedAmount)}</p>
              </div>
              <div className="mt-2 pt-1 border-t border-gray-200/50 flex justify-between items-center">
                <span className="text-[10px] text-gray-400">Available:</span>
                <span className={`text-xs font-bold ${theme.accent}`}>{formatCurrency(f.remainingBalance)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {data.quantumRecommendations.length > 0 && (
        <div className={`rounded-xl border p-6 ${theme.accentBg} ${theme.accentBorder}`}>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Atom className={`h-5 w-5 ${theme.sectionIcon}`} /> Quantum Optimization Recommendations
          </h2>
          <p className="text-sm text-gray-600 mb-4">Decision-support recommendations — you make the final funding decision.</p>
          <div className="space-y-3">
            {data.quantumRecommendations.map((rec) => (
              <div key={rec.id} className="bg-white rounded-lg p-4 border flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 text-xs font-bold rounded ${theme.badge}`}>Priority #{rec.priority}</span>
                    <span className="font-medium">{rec.project.name}</span>
                  </div>
                  <p className="text-sm text-gray-600">{rec.reasoning}</p>
                  <p className="text-sm mt-1">
                    Recommend <strong>{formatCurrency(rec.recommendedAmount)}</strong> · Benefit score: <strong>{rec.benefitScore}</strong>
                  </p>
                </div>
                <button onClick={() => acceptRecommendation(rec.id)} className={`px-3 py-1.5 text-sm rounded-lg shrink-0 ${theme.btn}`}>
                  Accept
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Your Projects</h2>
          <div className="space-y-3">
            {data.projects.length === 0 ? (
              <p className="text-gray-500 text-sm">No projects yet. Create a project to get started.</p>
            ) : data.projects.map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`} className="block p-4 border rounded-lg hover:bg-gray-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium">{p.name}</h3>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    p.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                    p.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>{p.status.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>{p.progressPercent}% complete</span>
                  <span>{formatCurrency(p.spentAmount)} / {formatCurrency(p.totalBudget)}</span>
                </div>
                <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${theme.progress}`} style={{ width: `${p.progressPercent}%` }} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" /> AI Corruption Detection Alerts
          </h2>
          {aiAlerts.length === 0 ? (
            <p className="text-gray-500 text-sm">No active alerts. Run AI analysis to scan projects.</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {aiAlerts.map((alert) => (
                <div key={alert.id} className={`p-3 rounded-lg border-l-4 ${
                  alert.severity === 'CRITICAL' || alert.severity === 'HIGH' ? 'border-red-500 bg-red-50' :
                  alert.severity === 'MEDIUM' ? 'border-yellow-500 bg-yellow-50' : 'border-blue-500 bg-blue-50'
                }`}>
                  <p className="font-medium text-sm">{alert.title}</p>
                  <p className="text-xs text-gray-600 mt-1">{alert.description}</p>
                  {alert.project && <p className="text-xs text-gray-500 mt-1">Project: {alert.project.name}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Citizen Complaints & AI Cost Analysis */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <MessageSquare className={`h-5 w-5 ${theme.sectionIcon}`} /> Citizen Complaints & AI Resolution Engine
        </h2>
        {data.complaints.length === 0 ? (
          <p className="text-gray-500 text-sm">No citizen complaints received yet.</p>
        ) : (
          <div className="space-y-4">
            {data.complaints.map((c) => {
              const isExpanded = expandedComplaintId === c.id;
              const hasReport = !!c.aiReport;
              return (
                <div key={c.id} className="border rounded-xl overflow-hidden bg-gray-50/50">
                  <div className="p-4 flex flex-wrap items-start justify-between gap-4 bg-white border-b">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase ${
                          c.status === 'RESOLVED' || c.status === 'CLOSED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                        }`}>{c.status}</span>
                        <span className="px-2 py-0.5 text-[10px] rounded-full bg-gray-100 text-gray-600 font-medium">
                          {c.category.replace(/_/g, ' ')}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] rounded-full bg-red-50 text-red-600 font-bold">
                          {c.priority} Priority
                        </span>
                        {c.locationName && (
                          <span className="text-[10px] text-gray-500">📍 {c.locationName}</span>
                        )}
                      </div>
                      <h3 className="font-semibold text-gray-900 text-sm">{c.title}</h3>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{c.description}</p>
                      {c.citizen && (
                        <p className="text-[10px] text-gray-400 mt-1">Submitted by: {c.citizen.user.name} {c.contactMobile ? `(${c.contactMobile})` : ''}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!hasReport ? (
                        <button
                          onClick={() => runComplaintAI(c.id)}
                          disabled={analyzingId !== null}
                          className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Brain className="h-3.5 w-3.5" />
                          {analyzingId === c.id ? 'Running AI...' : 'Run AI Costing'}
                        </button>
                      ) : (
                        <>
                          <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-lg text-xs font-bold">
                            AI Estimate: {formatCurrency(c.aiEstimatedCost || 0)}
                          </span>
                          <button
                            onClick={() => setExpandedComplaintId(isExpanded ? null : c.id)}
                            className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg text-xs font-semibold hover:bg-gray-50 transition flex items-center gap-1"
                          >
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            {isExpanded ? 'Hide Report' : 'View Report'}
                          </button>
                          {!c.aiReportSent ? (
                            <button
                              onClick={() => sendComplaintReport(c.id)}
                              disabled={sendingId !== null}
                              className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-semibold hover:bg-green-700 transition flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <Send className="h-3 w-3" />
                              {sendingId === c.id ? 'Sending...' : 'Send Report & SMS'}
                            </button>
                          ) : (
                            <span className="px-2.5 py-1 bg-green-50 border border-green-200 text-green-700 rounded-lg text-xs font-semibold flex items-center gap-1">
                              Sent & Notified via SMS ✅
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isExpanded && hasReport && (
                    <div className="p-5 bg-white border-t border-indigo-50">
                      <div className="max-w-3xl mx-auto border rounded-xl p-5 bg-indigo-50/5">
                        <RenderMarkdownReport content={c.aiReport!} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, color = 'gray' }: { icon: typeof FolderOpen; label: string; value: number; color?: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border p-4 text-center">
      <Icon className={`h-5 w-5 mx-auto mb-1 text-${color}-500`} />
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

function RenderMarkdownReport({ content }: { content: string }) {
  const lines = content.split('\n');
  const renderedElements: React.ReactNode[] = [];
  let tableRows: string[][] = [];
  let inTable = false;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('|')) {
      inTable = true;
      const cells = trimmed.split('|').map(c => c.trim()).filter((_, i, arr) => i > 0 && i < arr.length - 1);
      if (cells.some(c => c.includes('---'))) {
        return;
      }
      tableRows.push(cells);
    } else {
      if (inTable && tableRows.length > 0) {
        renderedElements.push(
          <div key={`table-${idx}`} className="overflow-x-auto my-4 text-xs">
            <table className="min-w-full divide-y divide-gray-200 border rounded-lg overflow-hidden">
              <thead className="bg-gray-50">
                <tr>
                  {tableRows[0].map((h, i) => (
                    <th key={i} className="px-3 py-1.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {tableRows.slice(1).map((row, rIdx) => {
                  const isTotalRow = row[1]?.includes('Total') || row[1]?.includes('Subtotal') || row[1]?.includes('Contingency');
                  return (
                    <tr key={rIdx} className={isTotalRow ? "font-bold bg-gray-50 text-gray-900" : "text-gray-700"}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-1.5">{cell}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
        inTable = false;
      }

      if (trimmed.startsWith('# ')) {
        renderedElements.push(<h1 key={idx} className="text-sm font-bold text-gray-900 mt-2 mb-1">{trimmed.slice(2)}</h1>);
      } else if (trimmed.startsWith('## ')) {
        renderedElements.push(<h2 key={idx} className="text-xs font-semibold text-gray-900 mt-2 mb-1">{trimmed.slice(3)}</h2>);
      } else if (trimmed.startsWith('### ')) {
        renderedElements.push(<h3 key={idx} className="text-xs font-semibold text-gray-800 mt-2 mb-1">{trimmed.slice(4)}</h3>);
      } else if (trimmed) {
        let htmlContent = trimmed;
        htmlContent = htmlContent.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        htmlContent = htmlContent.replace(/`(.*?)`/g, '<code class="bg-gray-100 px-1 py-0.5 rounded text-[10px] font-mono">$1</code>');
        
        renderedElements.push(
          <p key={idx} className="text-xs text-gray-600 my-0.5" dangerouslySetInnerHTML={{ __html: htmlContent }} />
        );
      }
    }
  });

  return <div className="space-y-0.5">{renderedElements}</div>;
}
