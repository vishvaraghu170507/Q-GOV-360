import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import { api, formatCurrency } from '../lib/api';
import { useRoleTheme } from '../hooks/useRoleTheme';
import { Link } from 'react-router-dom';

delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

interface GISData {
  projects: Array<{
    id: string; name: string; status: string; latitude: number; longitude: number;
    locationName: string; progressPercent: number; totalBudget: number; spentAmount: number;
    village: string; ward: string;
  }>;
  complaints: Array<{
    id: string; title: string; category: string; status: string;
    latitude: number; longitude: number; locationName: string;
  }>;
  developmentHeatMap: Array<{
    constituency: string; ward: string; village: string; overallScore: number;
  }>;
}

export default function GISMapPage() {
  const theme = useRoleTheme();
  const [data, setData] = useState<GISData | null>(null);
  const [layer, setLayer] = useState<'projects' | 'complaints' | 'heatmap'>('projects');

  useEffect(() => {
    api<GISData>('/gis').then(setData).catch(console.error);
  }, []);

  if (!data) return <div className="animate-pulse h-[600px] bg-gray-200 rounded-xl" />;

  const center: [number, number] = data.projects.length > 0
    ? [data.projects[0].latitude, data.projects[0].longitude]
    : [13.0827, 80.2707];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">GIS Smart Mapping</h1>
          <p className="text-gray-600">Interactive map — projects, complaints & development heat maps</p>
        </div>
        <div className="flex gap-2">
          {(['projects', 'complaints', 'heatmap'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLayer(l)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${
                layer === l ? theme.filterActive : 'bg-white border text-gray-700'
              }`}
            >
              {l === 'heatmap' ? 'Dev Heat Map' : l}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[600px] rounded-xl overflow-hidden border shadow-sm">
        <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {layer === 'projects' && data.projects.map((p) => (
            <Marker key={p.id} position={[p.latitude, p.longitude]}>
              <Popup>
                <div className="min-w-[200px]">
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-sm text-gray-600">{p.locationName}</p>
                  <p className="text-sm mt-1">Progress: {p.progressPercent}%</p>
                  <p className="text-sm">{formatCurrency(p.spentAmount)} / {formatCurrency(p.totalBudget)}</p>
                  <Link to={`/projects/${p.id}`} className="text-blue-600 text-sm hover:underline mt-2 inline-block">
                    View Every Rupee →
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}

          {layer === 'complaints' && data.complaints.map((c) => (
            <Marker key={c.id} position={[c.latitude, c.longitude]}>
              <Popup>
                <div>
                  <h3 className="font-semibold text-sm">{c.title}</h3>
                  <p className="text-xs text-gray-600">{c.category.replace('_', ' ')}</p>
                  <p className="text-xs">{c.status}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {layer === 'heatmap' && data.developmentHeatMap.map((d, i) => {
            const project = data.projects.find((p) => p.village === d.village && p.ward === d.ward);
            if (!project) return null;
            const color = d.overallScore >= 70 ? '#059669' : d.overallScore >= 50 ? '#d97706' : '#dc2626';
            return (
              <CircleMarker
                key={i}
                center={[project.latitude + (i * 0.005), project.longitude]}
                radius={15}
                pathOptions={{ color, fillColor: color, fillOpacity: 0.5 }}
              >
                <Popup>
                  <p className="font-medium">{d.village}</p>
                  <p className="text-sm">Dev Score: {d.overallScore}</p>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border p-4">
          <p className={`text-2xl font-bold ${theme.accent}`}>{data.projects.length}</p>
          <p className="text-sm text-gray-500">Projects on Map</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className={`text-2xl font-bold ${theme.accent}`}>{data.complaints.length}</p>
          <p className="text-sm text-gray-500">Open Complaints</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className={`text-2xl font-bold ${theme.accent}`}>{data.developmentHeatMap.length}</p>
          <p className="text-sm text-gray-500">Areas Scored</p>
        </div>
      </div>
    </div>
  );
}
