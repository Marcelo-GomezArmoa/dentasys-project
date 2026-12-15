import { useEffect, useState, type FormEvent } from "react";
import { ApiError, checkApiHealth } from "../api/client";
import { useAuth } from "../auth/useAuth";

type ServerStatus = "checking" | "online" | "offline";

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [serverStatus, setServerStatus] = useState<ServerStatus>("checking");
  const [showActivator, setShowActivator] = useState(false);

  useEffect(() => {
    let active = true;

    const slowTimer = window.setTimeout(() => {
      if (active) setShowActivator(true);
    }, 1500);

    checkApiHealth(60000)
      .then((res) => {
        if (!active) return;
        window.clearTimeout(slowTimer);
        if (res.status === "ok") {
          setServerStatus("online");
          setShowActivator(false);
        } else {
          setServerStatus("offline");
          setShowActivator(true);
        }
      })
      .catch(() => {
        if (!active) return;
        window.clearTimeout(slowTimer);
        setServerStatus("offline");
        setShowActivator(true);
      });

    return () => {
      active = false;
      window.clearTimeout(slowTimer);
    };
  }, []);

  const handleManualWakeUp = async () => {
    setShowActivator(true);
    setServerStatus("checking");
    try {
      const res = await checkApiHealth(60000);
      if (res.status === "ok") {
        setServerStatus("online");
        setShowActivator(false);
      } else {
        setServerStatus("offline");
      }
    } catch {
      setServerStatus("offline");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg("Ingresá tu correo y contraseña.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setServerStatus("offline");
        setShowActivator(true);
        setErrorMsg("No se pudo conectar con el servidor.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoUser = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("admin123");
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">DentaSys</h1>
          <p className="text-sm text-slate-500 mt-1">
            Sistema de Gestión Odontológica — Acceso al MVP
          </p>

          {/* Indicador de estado debajo del subtítulo */}
          {/* Indicador de estado debajo del subtítulo */}
          <div className="mt-2.5 flex items-center gap-2 text-xs font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                serverStatus === "online"
                  ? "bg-emerald-500"
                  : serverStatus === "checking"
                    ? "bg-amber-400 animate-pulse"
                    : "bg-rose-500"
              }`}
            />
            <span
              className={
                serverStatus === "online"
                  ? "text-emerald-700"
                  : serverStatus === "checking"
                    ? "text-amber-700"
                    : "text-rose-700"
              }
            >
              {serverStatus === "online"
                ? "Servidor listo"
                : serverStatus === "checking"
                  ? "Conectando con el servidor..."
                  : "Servidor sin conexión"}
            </span>
          </div>
        </div>

        {/* Aviso de activación: informativo en cold start, botón solo si queda offline */}
        {showActivator && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 flex items-center justify-between gap-3">
            <div className="text-xs leading-tight">
              <p className="font-medium text-slate-800">
                {serverStatus === "checking"
                  ? "Activando servidor..."
                  : "Servidor sin respuesta"}
              </p>
              <p className="text-slate-600 mt-0.5">
                {serverStatus === "checking"
                  ? "Aguardá unos segundos mientras se inicia el servicio."
                  : "Verificá tu conexión o intentá nuevamente."}
              </p>
            </div>

            {serverStatus === "offline" && (
              <button
                type="button"
                onClick={() => void handleManualWakeUp()}
                className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium bg-sky-600 text-white hover:bg-sky-700 cursor-pointer whitespace-nowrap"
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@dentasys.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-medium py-2 text-sm transition cursor-pointer"
          >
            {submitting ? "Ingresando..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100">
          <p className="text-xs text-slate-500 mb-2">
            Accesos rápidos de prueba (seed local):
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemoUser("reception@dentasys.com")}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Recepción
            </button>
            <button
              type="button"
              onClick={() => fillDemoUser("dentist@dentasys.com")}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Odontólogo
            </button>
            <button
              type="button"
              onClick={() => fillDemoUser("admin@dentasys.com")}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
