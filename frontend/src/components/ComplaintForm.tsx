import { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { useRoleTheme } from '../hooks/useRoleTheme';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  ComplaintFormData,
  emptyComplaintForm,
} from '../lib/complaints';

interface Props {
  onSubmit: (data: ComplaintFormData) => Promise<void>;
  onCancel: () => void;
  projects?: Array<{ id: string; name: string; village: string }>;
  citizenDefaults?: Partial<ComplaintFormData>;
}

export default function ComplaintForm({ onSubmit, onCancel, projects = [], citizenDefaults }: Props) {
  const theme = useRoleTheme();
  const [form, setForm] = useState<ComplaintFormData>(() => emptyComplaintForm(citizenDefaults));
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [step, setStep] = useState(1);

  const selectedCategory = COMPLAINT_CATEGORIES.find((c) => c.value === form.category);

  const set = (patch: Partial<ComplaintFormData>) => setForm((f) => ({ ...f, ...patch }));

  const captureLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        });
        setLocating(false);
      },
      () => setLocating(false)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(form);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex gap-2 text-xs">
        {[1, 2, 3].map((s) => (
          <div key={s} className={`flex-1 h-1.5 rounded-full ${step >= s ? theme.progress : 'bg-gray-200'}`} />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-900">Step 1 — Issue Category</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COMPLAINT_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => set({ category: cat.value })}
                className={`text-left p-3 border rounded-xl transition ${
                  form.category === cat.value ? `border-2 ${theme.accentBorder} ${theme.accentBg} ring-2 ${theme.ring}` : 'hover:border-gray-300'
                }`}
              >
                <span className="text-xl">{cat.icon}</span>
                <p className="font-medium text-sm mt-1">{cat.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{cat.description}</p>
              </button>
            ))}
          </div>
          {selectedCategory && (
            <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
              Selected: <strong>{selectedCategory.label}</strong> — {selectedCategory.description}
            </p>
          )}
          <button type="button" onClick={() => setStep(2)} className={`w-full py-2.5 rounded-lg font-medium ${theme.btn}`}>
            Continue to Details
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-900">Step 2 — Complaint Details</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Complaint Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="e.g. Large potholes near bus stop"
              className="w-full px-3 py-2 border rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Detailed Description *</label>
            <textarea
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Describe the issue in detail — when it started, how it affects residents, any safety concerns..."
              className="w-full px-3 py-2 border rounded-lg"
              rows={4}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority Level</label>
            <div className="grid grid-cols-2 gap-2">
              {COMPLAINT_PRIORITIES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => set({ priority: p.value })}
                  className={`p-2 border rounded-lg text-left text-sm ${
                    form.priority === p.value ? `${theme.accentBorder} ${theme.accentBg}` : ''
                  }`}
                >
                  <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${p.color}`}>{p.label}</span>
                  <p className="text-xs text-gray-500 mt-1">{p.description}</p>
                </button>
              ))}
            </div>
          </div>
          {projects.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Link to Project (optional)</label>
              <select value={form.projectId} onChange={(e) => set({ projectId: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                <option value="">Not linked to a project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {p.village}</option>
                ))}
              </select>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className="flex-1 py-2 border rounded-lg">Back</button>
            <button type="button" onClick={() => setStep(3)} className={`flex-1 py-2.5 rounded-lg font-medium ${theme.btn}`}>Continue to Location</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-900">Step 3 — Location & Contact</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location / Area Name</label>
            <input
              type="text"
              value={form.locationName}
              onChange={(e) => set({ locationName: e.target.value })}
              placeholder="e.g. Main Road, T Nagar"
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nearby Landmark</label>
            <input
              type="text"
              value={form.landmark}
              onChange={(e) => set({ landmark: e.target.value })}
              placeholder="e.g. Near Government School, Bus Stop #12"
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Address / Additional Details</label>
            <textarea
              value={form.addressDetail}
              onChange={(e) => set({ addressDetail: e.target.value })}
              placeholder="Street name, building number, directions to reach the spot..."
              className="w-full px-3 py-2 border rounded-lg"
              rows={2}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
              <MapPin className="h-4 w-4" /> GPS Coordinates (optional)
            </label>
            <div className="flex gap-2">
              <input type="text" value={form.latitude} onChange={(e) => set({ latitude: e.target.value })} placeholder="Latitude" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
              <input type="text" value={form.longitude} onChange={(e) => set({ longitude: e.target.value })} placeholder="Longitude" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
            </div>
            <button type="button" onClick={captureLocation} disabled={locating} className={`mt-2 flex items-center gap-1.5 text-sm ${theme.link}`}>
              <Navigation className="h-4 w-4" /> {locating ? 'Getting location...' : 'Use my current location'}
            </button>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contact Mobile</label>
            <input
              type="tel"
              value={form.contactMobile}
              onChange={(e) => set({ contactMobile: e.target.value })}
              placeholder="Registered mobile for follow-up"
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Evidence / Reference Note</label>
            <textarea
              value={form.evidenceNote}
              onChange={(e) => set({ evidenceNote: e.target.value })}
              placeholder="Mention if you have photos, video, or witness details. (File upload can be added in production)"
              className="w-full px-3 py-2 border rounded-lg"
              rows={2}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className="flex-1 py-2 border rounded-lg">Back</button>
            <button type="submit" disabled={loading} className={`flex-1 py-2.5 rounded-lg font-medium disabled:opacity-50 ${theme.btn}`}>
              {loading ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </div>
      )}

      <button type="button" onClick={onCancel} className="w-full py-2 text-sm text-gray-500 hover:text-gray-700">
        Cancel
      </button>
    </form>
  );
}
