import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useRoleTheme } from '../hooks/useRoleTheme';
import ComplaintForm from '../components/ComplaintForm';
import {
  ComplaintRecord,
  ComplaintFormData,
  COMPLAINT_STATUS_COLORS,
  COMPLAINT_STATUS_LABELS,
  getCategoryLabel,
  getPriorityLabel,
  COMPLAINT_PRIORITIES,
} from '../lib/complaints';
import { MessageSquarePlus, Filter } from 'lucide-react';

export default function ComplaintsPage() {
  const { user } = useAuth();
  const theme = useRoleTheme();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; village: string }>>([]);
  const [showForm, setShowForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');

  const load = () => {
    const params = new URLSearchParams();
    if (filterStatus) params.set('status', filterStatus);
    if (filterPriority) params.set('priority', filterPriority);
    const q = params.toString() ? `?${params}` : '';
    api<ComplaintRecord[]>(`/complaints${q}`).then(setComplaints).catch(console.error);
  };

  useEffect(() => {
    load();
    if (user?.role === 'CITIZEN') {
      api<Array<{ id: string; name: string; village: string }>>('/projects/public')
        .then(setProjects)
        .catch(console.error);
    }
  }, [user, filterStatus, filterPriority]);

  const submitComplaint = async (data: ComplaintFormData) => {
    await api('/complaints', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        projectId: data.projectId || undefined,
        latitude: data.latitude || undefined,
        longitude: data.longitude || undefined,
      }),
    });
    setShowForm(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Complaint Management</h1>
          <p className="text-gray-600 text-sm">
            {user?.role === 'CITIZEN'
              ? 'Report infrastructure issues with full location and tracking details'
              : 'Review and resolve citizen complaints linked to your projects'}
          </p>
        </div>
        {user?.role === 'CITIZEN' && (
          <button onClick={() => setShowForm(true)} className={`flex items-center gap-2 px-4 py-2 rounded-lg ${theme.btn}`}>
            <MessageSquarePlus className="h-4 w-4" /> File New Complaint
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 items-center bg-white border rounded-xl p-4">
        <Filter className="h-4 w-4 text-gray-400" />
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm">
          <option value="">All Statuses</option>
          {Object.entries(COMPLAINT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm">
          <option value="">All Priorities</option>
          {COMPLAINT_PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        <span className="text-sm text-gray-500 ml-auto">{complaints.length} complaint(s)</span>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl my-8 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">File a Detailed Complaint</h3>
            <ComplaintForm
              projects={projects}
              onSubmit={submitComplaint}
              onCancel={() => setShowForm(false)}
            />
          </div>
        </div>
      )}

      {complaints.length === 0 ? (
        <div className="bg-white border rounded-xl p-12 text-center text-gray-500">
          <MessageSquarePlus className="h-12 w-12 mx-auto mb-3 text-gray-300" />
          <p>No complaints found.</p>
          {user?.role === 'CITIZEN' && (
            <button onClick={() => setShowForm(true)} className={`mt-4 text-sm ${theme.link}`}>
              File your first complaint
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => {
            const priorityColor = COMPLAINT_PRIORITIES.find((p) => p.value === c.priority)?.color ?? '';
            return (
              <Link key={c.id} to={`/complaints/${c.id}`} className="block bg-white border rounded-xl p-5 hover:shadow-md transition">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-2 mb-2">
                      <span className={`px-2 py-0.5 text-xs rounded-full ${COMPLAINT_STATUS_COLORS[c.status]}`}>
                        {COMPLAINT_STATUS_LABELS[c.status]}
                      </span>
                      <span className={`px-2 py-0.5 text-xs rounded-full ${priorityColor}`}>{getPriorityLabel(c.priority)}</span>
                      <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100">{getCategoryLabel(c.category)}</span>
                    </div>
                    <h3 className="font-semibold text-gray-900">{c.title}</h3>
                    <p className="text-sm text-gray-600 mt-1 line-clamp-2">{c.description}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-500">
                      {c.locationName && <span>📍 {c.locationName}</span>}
                      {c.landmark && <span>🏷 {c.landmark}</span>}
                      {c.project && <span>🔗 {c.project.name}</span>}
                      {user?.role !== 'CITIZEN' && c.citizen && <span>👤 {c.citizen.user.name}</span>}
                      <span>{new Date(c.createdAt).toLocaleDateString('en-IN')}</span>
                    </div>
                  </div>
                  <span className={`text-sm shrink-0 ${theme.link}`}>View details →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
