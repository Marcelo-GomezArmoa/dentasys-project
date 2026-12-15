import { useCallback, useEffect, useState, type FormEvent } from 'react';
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

function toIsoSlot(dateStr: string, timeStr: string): string {
  // Si el usuario ingresa HH:MM, completamos segundos para un ISO local válido
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return `${dateStr}T${normalizedTime}`;
}

function formatDisplayDate(value: string): string {
  if (!value) return '-';
  // Si viene como YYYY-MM-DD o ISO, extraemos la parte fecha sin desfasar por zona horaria
  const datePart = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [y, m, d] = datePart.split('-');
    return `${d}/${m}/${y}`;
  }
  return value;
}

function formatDisplayTime(value: string): string {
  if (!value) return '-';
  // Soporta tanto "HH:MM:SS" como strings ISO tipo "1970-01-01T10:30:00.000Z" o "2026-12-13T10:30:00"
  const match = value.match(/T(\d{2}:\d{2})/) || value.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : value;
}

export function ReceptionPage() {
  // --- Catálogos y listas ---
  const [patients, setPatients] = useState<Patient[]>([]);
  const [dentists, setDentists] = useState<DentistOption[]>([]);
  const [chairs, setChairs] = useState<Chair[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [inactivePatients, setInactivePatients] = useState<Patient[]>([]);

  // --- Búsqueda y filtros ---
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState(todayIsoDate());
  const [showAllDates, setShowAllDates] = useState(false);

  // --- Alta de paciente ---
  const [dni, setDni] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [creatingPatient, setCreatingPatient] = useState(false);

  // --- Alta de turno ---
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedDentistId, setSelectedDentistId] = useState('');
  const [selectedChairId, setSelectedChairId] = useState('');
  const [appDate, setAppDate] = useState(todayIsoDate());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:30');
  const [isOverbooking, setIsOverbooking] = useState(false);
  const [creatingAppointment, setCreatingAppointment] = useState(false);

  // --- Feedback ---
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadPatients = useCallback(async (query = '') => {
    const trimmed = query.trim();
    const endpoint = trimmed
      ? `/patients?search=${encodeURIComponent(trimmed)}`
      : '/patients';
    const data = await apiRequest<Patient[]>(endpoint);
    setPatients(data);
    setSelectedPatientId((prev) => {
      if (prev && data.some((patient) => patient.id === prev)) return prev;
      return data[0]?.id || '';
    });
  }, []);

  const loadCatalogs = useCallback(async () => {
    const [dentistsData, chairsData] = await Promise.all([
      apiRequest<DentistOption[]>('/users/dentists'),
      apiRequest<Chair[]>('/chairs'),
    ]);
    setDentists(dentistsData);
    setChairs(chairsData);

    setSelectedDentistId((prev) => prev || dentistsData[0]?.id || '');
    setSelectedChairId((prev) => prev || chairsData[0]?.id || '');
  }, []);

  const loadAppointments = useCallback(async () => {
    const endpoint =
      !showAllDates && filterDate
        ? `/appointments?date=${encodeURIComponent(filterDate)}`
        : '/appointments';
    const data = await apiRequest<Appointment[]>(endpoint);
    setAppointments(data);
  }, [filterDate, showAllDates]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        await Promise.all([loadPatients(''), loadCatalogs()]);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError ? err.message : 'Error al cargar datos iniciales.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCatalogs, loadPatients]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const endpoint =
          !showAllDates && filterDate
            ? `/appointments?date=${encodeURIComponent(filterDate)}`
            : '/appointments';
        const data = await apiRequest<Appointment[]>(endpoint);
        if (active) setAppointments(data);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError ? err.message : 'Error al cargar la agenda.'
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [filterDate, showAllDates]);

  const handleSearchPatients = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await loadPatients(searchTerm);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Error al buscar pacientes.'
      );
    }
  };

  const handleCreatePatient = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!dni.trim() || !firstName.trim() || !lastName.trim() || !phone.trim()) {
      setErrorMsg('Completá DNI, nombre, apellido y teléfono del paciente.');
      return;
    }

    setCreatingPatient(true);
    try {
      const created = await apiRequest<Patient>('/patients', {
        method: 'POST',
        body: JSON.stringify({
          dni: dni.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
        }),
      });
      setDni('');
      setFirstName('');
      setLastName('');
      setPhone('');
      setSuccessMsg(
        `Paciente ${created.lastName}, ${created.firstName} registrado.`
      );
      await loadPatients(searchTerm);
      setSelectedPatientId(created.id);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'No se pudo crear el paciente.'
      );
    } finally {
      setCreatingPatient(false);
    }
  };

  const handleDeactivatePatient = async (patient: Patient) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await apiRequest<Patient>(`/patients/${patient.id}`, {
        method: 'DELETE',
      });
      setInactivePatients((prev) => {
        const filtered = prev.filter((p) => p.id !== updated.id);
        return [updated, ...filtered];
      });
      setSuccessMsg(
        `Paciente ${patient.lastName}, ${patient.firstName} dado de baja.`
      );
      await loadPatients(searchTerm);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'No se pudo dar de baja al paciente.'
      );
    }
  };

  const handleReactivatePatient = async (patientId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const reactivated = await apiRequest<Patient>(
        `/patients/${patientId}/reactivate`,
        {
          method: 'PATCH',
        }
      );
      setInactivePatients((prev) => prev.filter((p) => p.id !== patientId));
      setSuccessMsg(
        `Paciente ${reactivated.lastName}, ${reactivated.firstName} reactivado.`
      );
      await loadPatients(searchTerm);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'No se pudo reactivar al paciente.'
      );
    }
  };

  const handleCreateAppointment = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      !selectedPatientId ||
      !selectedDentistId ||
      !selectedChairId ||
      !appDate ||
      !startTime ||
      !endTime
    ) {
      setErrorMsg('Completá todos los campos obligatorios del turno.');
      return;
    }

    setCreatingAppointment(true);
    try {
      await apiRequest<Appointment>('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patientId: selectedPatientId,
          professionalId: selectedDentistId,
          chairId: selectedChairId,
          date: appDate,
          startTime: toIsoSlot(appDate, startTime),
          endTime: toIsoSlot(appDate, endTime),
          isOverbooking,
        }),
      });
      setIsOverbooking(false);
      setSuccessMsg('Turno registrado correctamente en la agenda.');
      await loadAppointments();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'No se pudo crear el turno.'
      );
    } finally {
      setCreatingAppointment(false);
    }
  };

  const handleStatusChange = async (
    appointmentId: string,
    newStatus: AppStatus
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiRequest<Appointment>(`/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setSuccessMsg(`Estado actualizado a ${newStatus}.`);
      await loadAppointments();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'No se pudo actualizar el estado del turno.'
      );
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-6 text-sm text-slate-600">
        Cargando datos de Recepción...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* --- SECCIÓN 1: PACIENTES --- */}
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Pacientes</h2>
            <p className="text-xs text-slate-500">
              Alta, búsqueda por DNI/nombre/apellido y baja lógica de pacientes activos.
            </p>
          </div>

          <form onSubmit={handleSearchPatients} className="flex gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por DNI, nombre o apellido..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 text-sm font-medium cursor-pointer"
            >
              Buscar
            </button>
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  loadPatients('');
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </form>
        </div>

        <form
          onSubmit={handleCreatePatient}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200"
        >
          <input
            type="text"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            placeholder="DNI *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Nombre *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Apellido *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Teléfono *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={creatingPatient}
            className="rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-medium px-4 py-2 text-sm cursor-pointer"
          >
            {creatingPatient ? 'Guardando...' : '+ Nuevo paciente'}
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">DNI</th>
                <th className="py-2 pr-4">Apellido y Nombre</th>
                <th className="py-2 pr-4">Teléfono</th>
                <th className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-500">
                    No hay pacientes activos para mostrar.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono text-xs">{p.dni}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">
                      {p.lastName}, {p.firstName}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{p.phone}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeactivatePatient(p)}
                        className="rounded border border-rose-200 text-rose-700 hover:bg-rose-50 px-2.5 py-1 text-xs font-medium cursor-pointer"
                      >
                        Dar de baja
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {inactivePatients.length > 0 && (
          <div className="pt-3 border-t border-slate-200">
            <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Dados de baja en esta sesión (reactivación rápida)
            </h3>
            <div className="flex flex-wrap gap-2">
              {inactivePatients.map((ip) => (
                <div
                  key={ip.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span>
                    {ip.lastName}, {ip.firstName} (DNI {ip.dni})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleReactivatePatient(ip.id)}
                    className="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 font-medium cursor-pointer"
                  >
                    Reactivar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* --- SECCIÓN 2: AGENDA DE TURNOS --- */}
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Agenda de Turnos</h2>
            <p className="text-xs text-slate-500">
              Asignación por paciente, odontólogo, sillón y franja horaria con control de conflictos.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={filterDate}
              disabled={showAllDates}
              onChange={(e) => setFilterDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:bg-slate-100"
            />
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showAllDates}
                onChange={(e) => setShowAllDates(e.target.checked)}
              />
              Ver todas las fechas
            </label>
          </div>
        </div>

        <form
          onSubmit={handleCreateAppointment}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Paciente *
            </label>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar paciente...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName} ({p.dni})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Odontólogo *
            </label>
            <select
              value={selectedDentistId}
              onChange={(e) => setSelectedDentistId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar odontólogo...</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.lastName}, {d.firstName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Sillón *
            </label>
            <select
              value={selectedChairId}
              onChange={(e) => setSelectedChairId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar sillón...</option>
              {chairs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Fecha *
            </label>
            <input
              type="date"
              value={appDate}
              onChange={(e) => setAppDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Hora inicio *
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Hora fin *
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isOverbooking}
                onChange={(e) => setIsOverbooking(e.target.checked)}
              />
              Sobreturno (`isOverbooking`)
            </label>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creatingAppointment}
              className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-medium px-4 py-2 text-sm cursor-pointer"
            >
              {creatingAppointment ? 'Agendando...' : '+ Agendar turno'}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2 pr-3">Horario</th>
                <th className="py-2 pr-3">Paciente</th>
                <th className="py-2 pr-3">Odontólogo</th>
                <th className="py-2 pr-3">Sillón</th>
                <th className="py-2 pr-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-slate-500">
                    No hay turnos para el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                appointments.map((app) => {
                  const isTerminal =
                    app.status === 'ATENDIDO' || app.status === 'CANCELADO';
                  return (
                    <tr key={app.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {formatDisplayDate(app.date)}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-xs">
                        {formatDisplayTime(app.startTime)} -{' '}
                        {formatDisplayTime(app.endTime)}
                        {app.isOverbooking && (
                          <span className="ml-2 rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-sans font-medium">
                            Sobreturno
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {app.patient.lastName}, {app.patient.firstName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {app.professional.lastName}, {app.professional.firstName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {app.chair.name}
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          value={app.status}
                          disabled={isTerminal}
                          onChange={(e) =>
                            handleStatusChange(app.id, e.target.value as AppStatus)
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-60"
                        >
                          {APP_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
