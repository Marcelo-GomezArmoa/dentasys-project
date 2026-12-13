import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { DentistPage } from './pages/DentistPage';
import { LoginPage } from './pages/LoginPage';
import { ReceptionPage } from './pages/ReceptionPage';
import type { Role } from './types/api';

type ActiveTab = 'reception' | 'dentist';

function defaultTabForRole(role: Role): ActiveTab {
  return role === 'DENTIST' ? 'dentist' : 'reception';
}

function DashboardShell() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    user ? defaultTabForRole(user.role) : 'reception'
  );

  useEffect(() => {
    if (user) {
      setActiveTab(defaultTabForRole(user.role));
    }
  }, [user]);

  if (!user) {
    return <LoginPage />;
  }

  const canAccessReception = user.role === 'RECEPTION' || user.role === 'ADMIN';
  const canAccessDentist = user.role === 'DENTIST';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="text-lg font-bold text-sky-700">DentaSys</span>

          <nav className="flex items-center gap-2">
            {canAccessReception && (
              <button
                type="button"
                onClick={() => setActiveTab('reception')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  activeTab === 'reception'
                    ? 'bg-sky-100 text-sky-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Recepción
              </button>
            )}

            {canAccessDentist && (
              <button
                type="button"
                onClick={() => setActiveTab('dentist')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  activeTab === 'dentist'
                    ? 'bg-sky-100 text-sky-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Clínica y Odontograma
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm font-medium text-slate-800">
              {user.firstName} {user.lastName}
            </div>
            <div className="text-xs text-slate-500">Rol: {user.role}</div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {activeTab === 'reception' && canAccessReception && <ReceptionPage />}
        {activeTab === 'dentist' && canAccessDentist && <DentistPage />}
      </main>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <DashboardShell />
    </AuthProvider>
  );
}

export default App;