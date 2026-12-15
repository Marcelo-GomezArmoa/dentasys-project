import { useState } from 'react';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import { AdminPage } from './pages/AdminPage';
import { DentistPage } from './pages/DentistPage';
import { LoginPage } from './pages/LoginPage';
import { ReceptionPage } from './pages/ReceptionPage';
import type { Role } from './types/api';

type ActiveTab = 'reception' | 'dentist' | 'admin';

function defaultTabForRole(role: Role): ActiveTab {
  if (role === 'ADMIN') return 'admin';
  return role === 'DENTIST' ? 'dentist' : 'reception';
}

function DashboardShell() {
  const { user, logout } = useAuth();
  const [requestedTab, setRequestedTab] = useState<ActiveTab>('reception');

  if (!user) {
    return <LoginPage />;
  }

  const canAccessReception = user.role === 'RECEPTION';
  const canAccessDentist = user.role === 'DENTIST';
  const canAccessAdmin = user.role === 'ADMIN';
  const activeTab =
    (requestedTab === 'reception' && canAccessReception) ||
    (requestedTab === 'dentist' && canAccessDentist) ||
    (requestedTab === 'admin' && canAccessAdmin)
      ? requestedTab
      : defaultTabForRole(user.role);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="text-lg font-bold text-sky-700">DentaSys</span>

          <nav className="flex items-center gap-2">
            {canAccessReception && (
              <button
                type="button"
                onClick={() => setRequestedTab("reception")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  activeTab === "reception"
                    ? "bg-sky-100 text-sky-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Recepción
              </button>
            )}

            {canAccessDentist && (
              <button
                type="button"
                onClick={() => setRequestedTab("dentist")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  activeTab === "dentist"
                    ? "bg-sky-100 text-sky-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Clínica y Odontograma
              </button>
            )}

            {canAccessAdmin && (
              <button
                type="button"
                onClick={() => setRequestedTab("admin")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  activeTab === "admin"
                    ? "bg-sky-100 text-sky-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Administración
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
        {activeTab === "reception" && canAccessReception && <ReceptionPage />}
        {activeTab === "dentist" && canAccessDentist && <DentistPage />}
        {activeTab === "admin" && canAccessAdmin && <AdminPage />}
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