import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatCurrency } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useRoleTheme } from '../hooks/useRoleTheme';
import {
  ComplaintRecord,
  COMPLAINT_STATUS_COLORS,
  COMPLAINT_STATUS_LABELS,
  getCategoryLabel,
  getPriorityLabel,
  COMPLAINT_PRIORITIES,
} from '../lib/complaints';
import { ArrowLeft, MapPin, Clock, User, FileText, MessageSquare } from 'lucide-react';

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
          <div key={`table-${idx}`} className="overflow-x-auto my-4">
            <table className="min-w-full divide-y divide-gray-200 border rounded-lg overflow-hidden">
              <thead className="bg-gray-50">
                <tr>
                  {tableRows[0].map((h, i) => (
                    <th key={i} className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100 text-sm">
                {tableRows.slice(1).map((row, rIdx) => {
                  const isTotalRow = row[1]?.includes('Total') || row[1]?.includes('Subtotal') || row[1]?.includes('Contingency');
                  return (
                    <tr key={rIdx} className={isTotalRow ? "font-bold bg-gray-50" : ""}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2 text-gray-700">{cell}</td>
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
        renderedElements.push(<h1 key={idx} className="text-xl font-bold text-gray-900 mt-4 mb-2">{trimmed.slice(2)}</h1>);
      } else if (trimmed.startsWith('## ')) {
        renderedElements.push(<h2 key={idx} className="text-lg font-semibold text-gray-900 mt-4 mb-2">{trimmed.slice(3)}</h2>);
      } else if (trimmed.startsWith('### ')) {
        renderedElements.push(<h3 key={idx} className="text-md font-semibold text-gray-800 mt-4 mb-2">{trimmed.slice(4)}</h3>);
      } else if (trimmed) {
        let htmlContent = trimmed;
        htmlContent = htmlContent.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        htmlContent = htmlContent.replace(/`(.*?)`/g, '<code class="bg-gray-100 px-1 py-0.5 rounded text-xs font-mono">$1</code>');
        
        renderedElements.push(
          <p key={idx} className="text-sm text-gray-600 my-1" dangerouslySetInnerHTML={{ __html: htmlContent }} />
        );
      }
    }
  });

  return <div className="space-y-1">{renderedElements}</div>;
}

export default function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const theme = useRoleTheme();
  const [complaint, setComplaint] = useState<ComplaintRecord | null>(null);
  const [adminForm, setAdminForm] = useState({ status: 'IN_PROGRESS', resolution: '', adminRemarks: '', priority: 'MEDIUM' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) api<ComplaintRecord>(`/complaints/${id}`).then(setComplaint).catch(console.error);
  }, [id]);

  useEffect(() => {
    if (complaint) {
      setAdminForm({
        status: complaint.status,
        resolution: complaint.resolution || '',
        adminRemarks: complaint.adminRemarks || '',
        priority: complaint.priority,
      });
    }
  }, [complaint]);

  const isAdmin = user?.role === 'PROJECT_ADMIN' || user?.role === 'FUND_ADMIN';

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    try {
      const updated = await api<ComplaintRecord>(`/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(adminForm),
      });
      setComplaint(updated);
    } finally {
      setSaving(false);
    }
  };

  if (!complaint) return <div className="animate-pulse h-64 bg-gray-200 rounded-xl" />;

  const priorityColor = COMPLAINT_PRIORITIES.find((p) => p.value === complaint.priority)?.color ?? 'bg-gray-100';

  return (
    <div className="space-y-6 max-w-4xl">
      <Link to="/complaints" className={`inline-flex items-center gap-1 hover:underline text-sm ${theme.link}`}>
        <ArrowLeft className="h-4 w-4" /> Back to Complaints
      </Link>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex flex-wrap gap-2 mb-2">
              <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${COMPLAINT_STATUS_COLORS[complaint.status]}`}>
                {COMPLAINT_STATUS_LABELS[complaint.status] ?? complaint.status}
              </span>
              <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${priorityColor}`}>
                {getPriorityLabel(complaint.priority)} Priority
              </span>
              <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-700">
                {getCategoryLabel(complaint.category)}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">{complaint.title}</h1>
            <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> Filed {new Date(complaint.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
          <p className="text-xs text-gray-400 font-mono">ID: {complaint.id.slice(0, 8)}...</p>
        </div>

        <div className="prose prose-sm max-w-none">
          <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-1"><FileText className="h-4 w-4" /> Description</h3>
          <p className="text-gray-700 whitespace-pre-wrap">{complaint.description}</p>
        </div>
      </div>

      {((user?.role === 'CITIZEN' && complaint.aiReportSent && complaint.aiReport) || (isAdmin && complaint.aiReport)) && (
        <div className="bg-white rounded-xl shadow-sm border p-6 border-indigo-200 bg-indigo-50/5">
          <div className="flex items-center justify-between border-b pb-3 mb-4 flex-wrap gap-2">
            <h2 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
              🤖 AI Cost Analysis & Resolution Report
            </h2>
            <div className="flex items-center gap-2">
              {complaint.aiEstimatedCost && (
                <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-lg text-sm font-bold">
                  Est. Resolution Cost: {formatCurrency(complaint.aiEstimatedCost)}
                </span>
              )}
              {isAdmin && (
                <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${complaint.aiReportSent ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  {complaint.aiReportSent ? 'Shared with Citizen' : 'Draft / Internal'}
                </span>
              )}
            </div>
          </div>
          <RenderMarkdownReport content={complaint.aiReport!} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2"><MapPin className={`h-5 w-5 ${theme.sectionIcon}`} /> Location Details</h2>
          <DetailRow label="Area" value={complaint.locationName} />
          <DetailRow label="Landmark" value={complaint.landmark} />
          <DetailRow label="Address" value={complaint.addressDetail} />
          <DetailRow label="Village / Ward" value={[complaint.village, complaint.ward].filter(Boolean).join(', ')} />
          <DetailRow label="Constituency" value={complaint.constituency} />
          {complaint.latitude && complaint.longitude && (
            <DetailRow label="GPS" value={`${complaint.latitude}, ${complaint.longitude}`} />
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2"><User className={`h-5 w-5 ${theme.sectionIcon}`} /> Contact & Links</h2>
          <DetailRow label="Citizen" value={complaint.citizen?.user.name} />
          <DetailRow label="Contact Mobile" value={complaint.contactMobile} />
          <DetailRow label="Linked Project" value={complaint.project?.name} />
          <DetailRow label="Evidence Note" value={complaint.evidenceNote} />
          {complaint.resolution && <DetailRow label="Resolution" value={complaint.resolution} />}
          {complaint.adminRemarks && <DetailRow label="Admin Remarks" value={complaint.adminRemarks} />}
          {complaint.resolvedBy && (
            <DetailRow label="Resolved By" value={`${complaint.resolvedBy.name} (${complaint.resolvedBy.role.replace('_', ' ')})`} />
          )}
        </div>
      </div>

      {complaint.updates && complaint.updates.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-semibold mb-4 flex items-center gap-2">
            <MessageSquare className={`h-5 w-5 ${theme.sectionIcon}`} /> Status Timeline
          </h2>
          <div className="space-y-4">
            {complaint.updates.map((u, i) => (
              <div key={u.id} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className={`w-3 h-3 rounded-full ${i === complaint.updates!.length - 1 ? theme.progress : 'bg-gray-300'}`} />
                  {i < complaint.updates!.length - 1 && <div className="w-0.5 flex-1 bg-gray-200 my-1" />}
                </div>
                <div className="pb-4 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 text-xs rounded-full ${COMPLAINT_STATUS_COLORS[u.status]}`}>
                      {COMPLAINT_STATUS_LABELS[u.status]}
                    </span>
                    <span className="text-xs text-gray-500">{new Date(u.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  {u.note && <p className="text-sm text-gray-700 mt-1">{u.note}</p>}
                  {u.updatedBy && (
                    <p className="text-xs text-gray-400 mt-1">By {u.updatedBy.name}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-semibold mb-4">Update Complaint (Project Admin)</h2>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select value={adminForm.status} onChange={(e) => setAdminForm({ ...adminForm, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {Object.entries(COMPLAINT_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Priority</label>
                <select value={adminForm.priority} onChange={(e) => setAdminForm({ ...adminForm, priority: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Resolution Details</label>
              <textarea value={adminForm.resolution} onChange={(e) => setAdminForm({ ...adminForm, resolution: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} placeholder="What action was taken to resolve this complaint?" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Admin Remarks (internal / citizen visible)</label>
              <textarea value={adminForm.adminRemarks} onChange={(e) => setAdminForm({ ...adminForm, adminRemarks: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={2} />
            </div>
            <button type="submit" disabled={saving} className={`px-4 py-2 rounded-lg disabled:opacity-50 ${theme.btn}`}>
              {saving ? 'Saving...' : 'Update & Notify Citizen (SMS)'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-800 mt-0.5">{value}</p>
    </div>
  );
}
