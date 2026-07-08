import { Outlet, Link, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

import { useRoleTheme } from '../hooks/useRoleTheme';

import { Shield, LogOut, Map, LayoutDashboard, MessageSquare } from 'lucide-react';



export default function Layout() {

  const { user, logout } = useAuth();

  const theme = useRoleTheme();

  const navigate = useNavigate();



  const handleLogout = () => {

    logout();

    navigate('/login');

  };



  const roleLabel = {

    FUND_ADMIN: 'Fund Admin',

    PROJECT_ADMIN: 'Project Admin',

    CITIZEN: 'Citizen',

  }[user?.role ?? 'CITIZEN'];



  return (

    <div className={`min-h-screen ${theme.pageBg}`}>

      <header className={`${theme.header} ${theme.headerText} shadow-lg sticky top-0 z-50 ${theme.loginPanel}`}>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="flex items-center justify-between h-16">

            <Link to="/" className="flex items-center gap-3">

              <Shield className={`h-8 w-8 ${theme.headerIcon}`} />

              <div>

                <h1 className="text-lg font-bold tracking-tight">NAMMA TN 360 Q-GOV</h1>

                <p className={`text-xs ${theme.headerSub}`}>Quantum-Powered Smart Governance</p>

              </div>

            </Link>

            <nav className="flex items-center gap-4">

              <Link to="/" className={`flex items-center gap-1.5 text-sm transition ${theme.navLink}`}>

                <LayoutDashboard className="h-4 w-4" /> Dashboard

              </Link>

              <Link to="/map" className={`flex items-center gap-1.5 text-sm transition ${theme.navLink}`}>

                <Map className="h-4 w-4" /> GIS Map

              </Link>

              {(user?.role === 'CITIZEN' || user?.role === 'PROJECT_ADMIN' || user?.role === 'FUND_ADMIN') && (

                <Link to="/complaints" className={`flex items-center gap-1.5 text-sm transition ${theme.navLink}`}>

                  <MessageSquare className="h-4 w-4" /> Complaints

                </Link>

              )}

              <div className={`border-l ${theme.headerDivider} pl-4 ml-2`}>

                <p className="text-sm font-medium">{user?.name}</p>

                <p className={`text-xs ${theme.headerSub}`}>{roleLabel}</p>

              </div>

              <button onClick={handleLogout} className={`p-2 rounded-lg transition ${theme.logoutHover}`} title="Logout">

                <LogOut className="h-5 w-5" />

              </button>

            </nav>

          </div>

        </div>

      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        <Outlet />

      </main>

    </div>

  );

}


