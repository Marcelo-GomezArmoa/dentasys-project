import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiRequest } from '../api/client';
import {
  APP_STATUSES,
  type AppStatus,
  type Appointment,
  type Chair,
  type DentistOption,
  type Patient,
} from '../types/api';

function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayTime(value: string): string {
  const match = value.match(/T(\d{2}:\d{2})/) || value.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : value;
}

const STATUS_STYLES: Record<AppStatus, string> = {
  PROGRAMADO: 'bg-sky-100 text-sky-800',
  ATENDIDO: 'bg-emerald-100 text-emerald-800',
  CANCELADO: 'bg-rose-100 text-rose-800',
  AUSENTE: 'bg-amber-100 text-amber-800',
};

export function AdminPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [chairs, setChairs] = useState<Chair[]>([]);
  const [dentists, setDentists] = useState<DentistOption[]>([]);
  const [activePatientCount, setActivePatientCount] = useState(0);

  const [patientSearch, setPatientSearch] = useState('');
  const [appliedPatientSearch, setAppliedPatientSearch] = useState('');
  const [filterDate, setFilterDate] = useState(todayIsoDate());
  const [showAllDates, setShowAllDates] = useState(false);
  const [filterProfessionalId, setFilterProfessionalId] = useState('');
  const [filterChairId, setFilterChairId] = useState('');
  const [filterStatus, setFilterStatus] = useState<AppStatus | ''>('');

  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const query = appliedPatientSearch.trim();
        const endpoint = query
          ? `/patients?search=${encodeURIComponent(query)}`
          : '/patients';
        const data = await apiRequest<Patient[]>(endpoint);
        if (active) {
          setPatients(data);
          if (!query) setActivePatientCount(data.length);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError ? err.message : 'Error al cargar pacientes.'
          );
        }
      } finally {
        if (active) setLoadingPatients(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [appliedPatientSearch]);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [chairsData, dentistsData] = await Promise.all([
          apiRequest<Chair[]>('/chairs'),
          apiRequest<DentistOption[]>('/users/dentists'),
        ]);
        if (active) {
          setChairs(chairsData);
          setDentists(dentistsData);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError ? err.message : 'Error al cargar catálogos.'
          );
        }
      } finally {
        if (active) setLoadingCatalogs(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      const params = new URLSearchParams();
      if (!showAllDates && filterDate) params.set('date', filterDate);
      if (filterProfessionalId) {
        params.set('professionalId', filterProfessionalId);
      }
      if (filterChairId) params.set('chairId', filterChairId);
      if (filterStatus) params.set('status', filterStatus);
      const query = params.toString();
      const endpoint = query ? `/appointments?${query}` : '/appointments';

      try {
        const data = await apiRequest<Appointment[]>(endpoint);
        if (active) setAppointments(data);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError ? err.message : 'Error al cargar la agenda.'
          );
        }
      } finally {
        if (active) setLoadingAppointments(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    filterChairId,
    filterDate,
    filterProfessionalId,
    filterStatus,
    showAllDates,
  ]);

  const handlePatientSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoadingPatients(true);
    setAppliedPatientSearch(patientSearch);
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div
          className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {errorMsg}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Pacientes activos', value: activePatientCount },
          { label: 'Turnos según filtro', value: appointments.length },
          { label: 'Sillones habilitados', value: chairs.length },
          { label: 'Odontólogos activos', value: dentists.length },
        ].map((metric) => (
          <article
            key={metric.label}
            className="rounded-xl bg-white border border-slate-200 p-5"
          >
            <p className="text-sm font-medium text-slate-500">{metric.label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">
              {metric.value}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Staff y Sillones
          </h2>
          <p className="text-xs text-slate-500">
            Catálogos activos disponibles en la clínica.
          </p>
        </div>
        {loadingCatalogs ? (
          <p className="text-sm text-slate-500">Cargando catálogos...</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                Odontólogos activos
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-4">Nombre</th>
                      <th className="py-2">Correo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dentists.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-4 text-center text-slate-500">
                          No hay odontólogos activos.
                        </td>
                      </tr>
                    ) : (
                      dentists.map((dentist) => (
                        <tr key={dentist.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-4 font-medium text-slate-800">
                            {dentist.firstName} {dentist.lastName}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {dentist.email}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                Sillones habilitados
              </h3>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {chairs.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-slate-500">
                    No hay sillones habilitados.
                  </li>
                ) : (
                  chairs.map((chair) => (
                    <li
                      key={chair.id}
                      className="px-3 py-2.5 text-sm font-medium text-slate-800"
                    >
                      {chair.name}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Agenda de Turnos
          </h2>
          <p className="text-xs text-slate-500">
            Consulta de agenda sin acciones de edición.
          </p>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Fecha
            <input
              type="date"
              value={filterDate}
              onChange={(event) => {
                setLoadingAppointments(true);
                setFilterDate(event.target.value);
              }}
              disabled={showAllDates}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showAllDates}
              onChange={(event) => {
                setLoadingAppointments(true);
                setShowAllDates(event.target.checked);
              }}
              className="rounded border-slate-300"
            />
            Ver todas las fechas
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Odontólogo
            <select
              value={filterProfessionalId}
              onChange={(event) => {
                setLoadingAppointments(true);
                setFilterProfessionalId(event.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              {dentists.map((dentist) => (
                <option key={dentist.id} value={dentist.id}>
                  {dentist.firstName} {dentist.lastName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Sillón
            <select
              value={filterChairId}
              onChange={(event) => {
                setLoadingAppointments(true);
                setFilterChairId(event.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              {chairs.map((chair) => (
                <option key={chair.id} value={chair.id}>
                  {chair.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Estado
            <select
              value={filterStatus}
              onChange={(event) => {
                setLoadingAppointments(true);
                setFilterStatus(event.target.value as AppStatus | '');
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              {APP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loadingAppointments ? (
          <p className="text-sm text-slate-500">Cargando turnos...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Fecha</th>
                  <th className="py-2 pr-4">Horario</th>
                  <th className="py-2 pr-4">Paciente</th>
                  <th className="py-2 pr-4">Odontólogo</th>
                  <th className="py-2 pr-4">Sillón</th>
                  <th className="py-2">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-500">
                      No hay turnos para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  appointments.map((appointment) => (
                    <tr key={appointment.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 text-slate-600">
                        {appointment.date.slice(0, 10)}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {formatDisplayTime(appointment.startTime)} -{' '}
                        {formatDisplayTime(appointment.endTime)}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-800">
                        {appointment.patient.lastName},{' '}
                        {appointment.patient.firstName}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {appointment.professional.firstName}{' '}
                        {appointment.professional.lastName}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {appointment.chair.name}
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[appointment.status]}`}
                          >
                            {appointment.status}
                          </span>
                          {appointment.isOverbooking && (
                            <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-medium text-violet-800">
                              Sobreturno
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Padrón de Pacientes
            </h2>
            <p className="text-xs text-slate-500">
              Solo pacientes activos; la búsqueda admite DNI, nombre o apellido.
            </p>
          </div>
          <form
            onSubmit={handlePatientSearch}
            className="flex w-full gap-2 sm:max-w-md"
          >
            <input
              type="search"
              value={patientSearch}
              onChange={(event) => setPatientSearch(event.target.value)}
              placeholder="Buscar por DNI, nombre o apellido"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 cursor-pointer"
            >
              Buscar
            </button>
          </form>
        </div>

        {loadingPatients ? (
          <p className="text-sm text-slate-500">Cargando pacientes...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">DNI</th>
                  <th className="py-2 pr-4">Apellido y Nombre</th>
                  <th className="py-2">Teléfono</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-slate-500">
                      No hay pacientes activos para mostrar.
                    </td>
                  </tr>
                ) : (
                  patients.map((patient) => (
                    <tr key={patient.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        {patient.dni}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-800">
                        {patient.lastName}, {patient.firstName}
                      </td>
                      <td className="py-2.5 text-slate-600">{patient.phone}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
