import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, formatCurrency, FUND_LABELS } from '../lib/api';
import { useAuth as useAuthContext } from '../context/AuthContext';
import { useRoleTheme } from '../hooks/useRoleTheme';
import { ArrowLeft, FileText, Camera, CheckCircle, IndianRupee } from 'lucide-react';

interface TransparencyData {
  project: {
    id: string; name: string; totalBudget: number; spentAmount: number;
    remainingBudget: number; progressPercent: number; status: string;
    startDate?: string; expectedEndDate?: string; completedAt?: string;
  };
  everyRupeeBreakdown: Array<{
    category: string; budget: number; spent: number; remaining: number;
    percentUsed: number; expenses: Array<{ description: string; amount: number; paidAt: string }>;
  }>;
  verifiedDocuments: Array<{ id: string; type: string; title: string; uploadedAt: string; status: string }>;
  fundSources: Array<{ fund: { category: string }; allocatedAmount: number }>;
  citizenAudits: Array<{ verdict: string; comment?: string }>;
  transparencyScore: number;
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthContext();
  const theme = useRoleTheme();
  const [data, setData] = useState<TransparencyData | null>(null);
  const [project, setProject] = useState<Record<string, unknown> | null>(null);
  const [auditVerdict, setAuditVerdict] = useState('COMPLETED');
  const [auditComment, setAuditComment] = useState('');

  useEffect(() => {
    if (!id) return;
    api<TransparencyData>(`/projects/${id}/transparency`).then(setData).catch(console.error);
    if (user?.role !== 'CITIZEN') {
      api<Record<string, unknown>>(`/projects/${id}`).then(setProject).catch(console.error);
    }
  }, [id, user]);

  const submitAudit = async () => {
    if (!id) return;
    await api('/audits', { method: 'POST', body: JSON.stringify({ projectId: id, verdict: auditVerdict, comment: auditComment }) });
    api<TransparencyData>(`/projects/${id}/transparency`).then(setData);
  };

  const verifyUpload = async (uploadId: string, status: 'VERIFIED' | 'REJECTED') => {
    await api(`/projects/uploads/${uploadId}/verify`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (id) api<Record<string, unknown>>(`/projects/${id}`).then(setProject);
  };

  if (!data) return <div className="animate-pulse h-64 bg-gray-200 rounded-xl" />;

  return (
    <div className="space-y-6">
      <Link to="/" className={`inline-flex items-center gap-1 hover:underline text-sm ${theme.link}`}>
        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
      </Link>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{data.project.name}</h1>
            <p className="text-gray-600 mt-1">Every Rupee Transparency View</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-500">
              {data.project.startDate && (
                <span>🚀 Started: {new Date(data.project.startDate).toLocaleDateString('en-IN')}</span>
              )}
              {data.project.expectedEndDate && (
                <span>📅 Expected End: {new Date(data.project.expectedEndDate).toLocaleDateString('en-IN')}</span>
              )}
              {data.project.completedAt && (
                <span>✅ Completed: {new Date(data.project.completedAt).toLocaleDateString('en-IN')}</span>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
              Transparency Score: {data.transparencyScore}/100
            </div>
            <p className="text-sm text-gray-500 mt-2">{data.project.status.replace('_', ' ')} · {data.project.progressPercent}% complete</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className={`p-4 rounded-lg ${theme.accentBg}`}>
            <p className="text-sm text-gray-600">Total Budget</p>
            <p className={`text-xl font-bold ${theme.accent}`}>{formatCurrency(data.project.totalBudget)}</p>
          </div>
          <div className={`p-4 rounded-lg ${theme.accentBg}`}>
            <p className="text-sm text-gray-600">Spent</p>
            <p className={`text-xl font-bold ${theme.accent}`}>{formatCurrency(data.project.spentAmount)}</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Remaining</p>
            <p className="text-xl font-bold">{formatCurrency(data.project.remainingBudget)}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <IndianRupee className={`h-5 w-5 ${theme.sectionIcon}`} /> Every Rupee Breakdown
        </h2>
        <div className="space-y-4">
          {data.everyRupeeBreakdown.map((cat) => (
            <div key={cat.category} className="border rounded-lg overflow-hidden">
              <div className="flex items-center justify-between p-4 bg-gray-50">
                <div>
                  <h3 className="font-medium">{cat.category}</h3>
                  <p className="text-sm text-gray-500">{formatCurrency(cat.spent)} of {formatCurrency(cat.budget)} · {cat.percentUsed}% used</p>
                </div>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${theme.progress}`} style={{ width: `${Math.min(cat.percentUsed, 100)}%` }} />
                </div>
              </div>
              {cat.expenses.length > 0 && (
                <div className="p-4 space-y-2">
                  {cat.expenses.map((exp, i) => (
                    <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-100 last:border-0">
                      <span>{exp.description}</span>
                      <span className="font-medium">{formatCurrency(exp.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" /> Verified Documents
          </h2>
          {data.verifiedDocuments.length === 0 ? (
            <p className="text-gray-500 text-sm">No verified documents yet.</p>
          ) : (
            <div className="space-y-2">
              {data.verifiedDocuments.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 p-3 border rounded-lg">
                  <FileText className="h-4 w-4 text-gray-400" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{doc.title}</p>
                    <p className="text-xs text-gray-500">{doc.type.replace('_', ' ')} · {new Date(doc.uploadedAt).toLocaleDateString()}</p>
                  </div>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Fund Sources</h2>
          <div className="space-y-2">
            {data.fundSources.map((fs, i) => (
              <div key={i} className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span>{FUND_LABELS[fs.fund.category]}</span>
                <span className="font-medium">{formatCurrency(fs.allocatedAmount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {user?.role === 'PROJECT_ADMIN' && project && Array.isArray((project as { uploads?: unknown[] }).uploads) && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Pending Contractor Uploads</h2>
          <div className="space-y-2">
            {((project as { uploads: Array<{ id: string; title: string; type: string; status: string }> }).uploads)
              .filter((u) => u.status === 'PENDING')
              .map((upload) => (
                <div key={upload.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4" />
                    <span className="text-sm">{upload.title} ({upload.type})</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => verifyUpload(upload.id, 'VERIFIED')} className="px-2 py-1 bg-green-600 text-white text-xs rounded">Verify</button>
                    <button onClick={() => verifyUpload(upload.id, 'REJECTED')} className="px-2 py-1 bg-red-600 text-white text-xs rounded">Reject</button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {user?.role === 'CITIZEN' && data.project.status === 'COMPLETED' && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">Citizen Audit</h2>
          <p className="text-sm text-gray-600 mb-4">Verify the quality of this completed project:</p>
          <div className="flex gap-3 mb-4">
            {['COMPLETED', 'POOR_QUALITY', 'NOT_COMPLETED'].map((v) => (
              <button
                key={v}
                onClick={() => setAuditVerdict(v)}
                className={`px-4 py-2 rounded-lg text-sm font-medium border ${
                  auditVerdict === v ? `${theme.btn} ${theme.accentBorder}` : 'border-gray-300'
                }`}
              >
                {v.replace('_', ' ')}
              </button>
            ))}
          </div>
          <textarea
            value={auditComment}
            onChange={(e) => setAuditComment(e.target.value)}
            placeholder="Optional comment"
            className="w-full px-3 py-2 border rounded-lg mb-3"
            rows={2}
          />
          <button onClick={submitAudit} className={`px-4 py-2 rounded-lg ${theme.btn}`}>
            Submit Audit
          </button>
          {data.citizenAudits.length > 0 && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium">Community Audits:</p>
              {data.citizenAudits.map((a, i) => (
                <p key={i} className="text-sm text-gray-600">{a.verdict}{a.comment ? `: ${a.comment}` : ''}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
