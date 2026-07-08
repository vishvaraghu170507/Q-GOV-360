import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { getRoleTheme } from './lib/roleTheme';
import LoginPage from './pages/LoginPage';
import FundAdminDashboard from './pages/FundAdminDashboard';
import ProjectAdminDashboard from './pages/ProjectAdminDashboard';
import CitizenDashboard from './pages/CitizenDashboard';
import ProjectDetailPage from './pages/ProjectDetailPage';
import GISMapPage from './pages/GISMapPage';
import ComplaintDetailPage from './pages/ComplaintDetailPage';
import ComplaintsPage from './pages/ComplaintsPage';
import Layout from './components/Layout';

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  const theme = getRoleTheme(user?.role);
  if (loading) return <div className="flex items-center justify-center min-h-screen"><div className={`animate-spin rounded-full h-12 w-12 border-b-2 ${theme.spinner}`} /></div>;
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return <>{children}</>;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gov-primary to-blue-900">
        <div className="text-center text-white">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-white mx-auto mb-4" />
          <h2 className="text-xl font-semibold">NAMMA TN 360 Q-GOV</h2>
          <p className="text-blue-200 mt-2">Loading Smart Governance Platform...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={
          user?.role === 'FUND_ADMIN' ? <FundAdminDashboard /> :
          user?.role === 'PROJECT_ADMIN' ? <ProjectAdminDashboard /> :
          user?.role === 'CITIZEN' ? <CitizenDashboard /> :
          <Navigate to="/login" />
        } />
        <Route path="projects/:id" element={<ProjectDetailPage />} />
        <Route path="complaints" element={<ComplaintsPage />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="map" element={<GISMapPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
