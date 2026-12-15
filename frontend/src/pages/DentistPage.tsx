import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiRequest } from '../api/client';
import {
  ODONTOGRAM_STATES,
  TOOTH_SURFACES,
  VALID_FDI_TEETH,
  type CurrentOdontogram,
  type HistoryAttention,
  type OdontogramEntry,
  type OdontogramState,
  type Patient,
  type ToothSurface,
} from '../types/api';

interface DraftToothRow {
  localId: string;
  tooth: number;
  surface: ToothSurface;
  state: OdontogramState;
}

function createDraftRow(idSuffix = '1'): DraftToothRow {
  return {
    localId: `${Date.now()}-${idSuffix}`,
    tooth: 16,
    surface: 'OCLUSAL',
    state: 'PRESTACION_REQUERIDA',
  };
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function CurrentOdontogramView({ patientId }: { patientId: string }) {
  const [odontogram, setOdontogram] = useState<CurrentOdontogram | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await apiRequest<CurrentOdontogram>(
          `/clinical/patients/${encodeURIComponent(patientId)}/odontogram/current`
        );
        if (active) setOdontogram(data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Error al cargar el odontograma actual.'
          );
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [patientId]);

  return (
    <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
      <h3 className="text-base font-semibold text-slate-900">
        Odontograma actual
      </h3>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : odontogram ? (
        <>
          <p className="text-sm font-medium text-slate-800">
            Piezas existentes: {odontogram.existingTeethCount} /{' '}
            {odontogram.totalPermanentTeeth}
          </p>
          {odontogram.entries.length === 0 ? (
            <p className="text-sm text-slate-500">
              No hay registros en el odontograma actual.
            </p>
          ) : (
            <ul className="space-y-2">
              {odontogram.entries.map((entry) => (
                <li
                  key={`${entry.tooth}-${entry.surface}`}
                  className="rounded bg-slate-50 border border-slate-200 p-3 text-sm"
                >
                  <span className="font-semibold">Pieza FDI {entry.tooth}</span>{' '}
                  · Superficie: {entry.surface} · Estado:{' '}
                  <span className="font-medium text-sky-800">{entry.state}</span>
                  {entry.isRectified && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      Rectificada por auditoría
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-500">Cargando odontograma actual...</p>
      )}
    </section>
  );
}

export function DentistPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [history, setHistory] = useState<HistoryAttention[]>([]);
  const [odontogramVersion, setOdontogramVersion] = useState(0);

  // --- Nueva atención clínica ---
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [notes, setNotes] = useState('');
  const [includeOdontogram, setIncludeOdontogram] = useState(true);
  const [draftRows, setDraftRows] = useState<DraftToothRow[]>([createDraftRow()]);
  const [savingAttention, setSavingAttention] = useState(false);

  // --- Rectificación auditada ---
  const [rectifyingEntry, setRectifyingEntry] = useState<OdontogramEntry | null>(
    null
  );
  const [auditTooth, setAuditTooth] = useState<number>(16);
  const [auditSurface, setAuditSurface] = useState<ToothSurface>('OCLUSAL');
  const [auditState, setAuditState] = useState<OdontogramState>('SANO');
  const [auditReason, setAuditReason] = useState('');
  const [savingAudit, setSavingAudit] = useState(false);

  // --- Estados de UI ---
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadPatients = useCallback(async (query = '') => {
    setLoadingPatients(true);
    try {
      const trimmed = query.trim();
      const endpoint = trimmed
        ? `/patients?search=${encodeURIComponent(trimmed)}`
        : '/patients';
      const list = await apiRequest<Patient[]>(endpoint);
      setPatients(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Error al cargar pacientes.'
      );
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  const loadHistory = useCallback(async (patientId: string) => {
    if (!patientId) {
      setHistory([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const data = await apiRequest<HistoryAttention[]>(
        `/clinical/patients/${encodeURIComponent(patientId)}/history`
      );
      setHistory(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Error al cargar la historia clínica.'
      );
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const list = await apiRequest<Patient[]>('/patients');
        if (active) {
          setPatients(list);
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
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return;
    let active = true;
    void (async () => {
      try {
        const data = await apiRequest<HistoryAttention[]>(
          `/clinical/patients/${encodeURIComponent(selectedPatientId)}/history`
        );
        if (active) setHistory(data);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : 'Error al cargar la historia clínica.'
          );
        }
      } finally {
        if (active) setLoadingHistory(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedPatientId]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    await loadPatients(searchTerm);
  };

  const handleOpenPatientRecord = (patientId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRectifyingEntry(null);
    setHistory([]);
    setLoadingHistory(true);
    setSelectedPatientId(patientId);
  };

  const handleClosePatientRecord = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRectifyingEntry(null);
    setHistory([]);
    setSelectedPatientId('');
  };

  const addDraftToothRow = () => {
    setDraftRows((prev) => [...prev, createDraftRow(String(prev.length + 1))]);
  };

  const removeDraftToothRow = (localId: string) => {
    setDraftRows((prev) => prev.filter((row) => row.localId !== localId));
  };

  const updateDraftToothRow = (
    localId: string,
    patch: Partial<Omit<DraftToothRow, 'localId'>>
  ) => {
    setDraftRows((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  };

  const handleCreateAttention = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedPatientId) {
      setErrorMsg('Seleccioná un paciente antes de registrar la atención.');
      return;
    }

    const odontogramEntries = includeOdontogram
      ? draftRows.map(({ tooth, surface, state }) => ({
          tooth,
          surface,
          state,
        }))
      : undefined;

    setSavingAttention(true);
    try {
      await apiRequest('/clinical/attentions', {
        method: 'POST',
        body: JSON.stringify({
          patientId: selectedPatientId,
          diagnosis: diagnosis.trim() || undefined,
          treatment: treatment.trim() || undefined,
          notes: notes.trim() || undefined,
          odontogramEntries,
        }),
      });
      setDiagnosis('');
      setTreatment('');
      setNotes('');
      setDraftRows([createDraftRow()]);
      setSuccessMsg('Atención clínica registrada en la historia del paciente.');
      setOdontogramVersion((version) => version + 1);
      await loadHistory(selectedPatientId);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'No se pudo registrar la atención clínica.'
      );
    } finally {
      setSavingAttention(false);
    }
  };

  const openRectifyForm = (entry: OdontogramEntry) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRectifyingEntry(entry);
    setAuditTooth(entry.tooth);
    setAuditSurface(entry.surface);
    setAuditState(entry.state);
    setAuditReason('');
  };

  const handleSubmitAudit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rectifyingEntry) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedReason = auditReason.trim();
    if (!trimmedReason) {
      setErrorMsg('El motivo clínico de la rectificación es obligatorio.');
      return;
    }

    const hasChange =
      auditTooth !== rectifyingEntry.tooth ||
      auditSurface !== rectifyingEntry.surface ||
      auditState !== rectifyingEntry.state;

    if (!hasChange) {
      setErrorMsg(
        'Modificá al menos la pieza FDI, la superficie o el estado respecto al registro actual.'
      );
      return;
    }

    setSavingAudit(true);
    try {
      await apiRequest(`/clinical/odontogram/${rectifyingEntry.id}/audit`, {
        method: 'POST',
        body: JSON.stringify({
          reason: trimmedReason,
          tooth: auditTooth,
          surface: auditSurface,
          state: auditState,
        }),
      });
      setRectifyingEntry(null);
      setAuditReason('');
      setSuccessMsg(
        `Pieza FDI ${auditTooth} rectificada y auditada correctamente.`
      );
      setOdontogramVersion((version) => version + 1);
      await loadHistory(selectedPatientId);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'No se pudo registrar la rectificación.'
      );
    } finally {
      setSavingAudit(false);
    }
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);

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

      {/* --- PASO 1: BUSCADOR Y SELECCIÓN DE PACIENTE --- */}
      {!selectedPatientId && (
        <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-900">
                Selección de Paciente
              </h2>
              <p className="text-xs text-slate-500">
                Buscá y seleccioná un paciente activo para abrir su legajo clínico y odontograma FDI.
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por DNI, nombre o apellido..."
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64"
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
                    void loadPatients('');
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </form>
          </div>

          {loadingPatients ? (
            <p className="text-sm text-slate-500">Cargando pacientes activos...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">DNI</th>
                    <th className="py-2 pr-4">Apellido y Nombre</th>
                    <th className="py-2 pr-4">Teléfono</th>
                    <th className="py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patients.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No se encontraron pacientes activos con ese criterio.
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
                            onClick={() => handleOpenPatientRecord(p.id)}
                            className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                          >
                            Abrir legajo
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* --- PASO 2: LEGAJO CLÍNICO DEL PACIENTE SELECCIONADO --- */}
      {selectedPatientId && (
        <>
          <section className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                Legajo Clínico Activo
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {selectedPatient
                  ? `${selectedPatient.lastName}, ${selectedPatient.firstName}`
                  : 'Paciente seleccionado'}
              </h2>
              {selectedPatient && (
                <p className="text-xs text-slate-500 mt-0.5">
                  DNI: <span className="font-mono">{selectedPatient.dni}</span> ·
                  Teléfono: {selectedPatient.phone}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleClosePatientRecord}
              className="self-start sm:self-auto rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 px-3.5 py-2 text-xs font-medium cursor-pointer"
            >
              ← Cambiar paciente
            </button>
          </section>

          <CurrentOdontogramView
            key={`${selectedPatientId}-${odontogramVersion}`}
            patientId={selectedPatientId}
          />

          {/* --- NUEVA ATENCIÓN Y CARGA DE ODONTOGRAMA --- */}
          <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Registrar nueva atención clínica
            </h3>

            <form onSubmit={handleCreateAttention} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Diagnóstico
                  </label>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="Ej. Caries oclusal en pieza 16"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tratamiento / Prestación
                  </label>
                  <input
                    type="text"
                    value={treatment}
                    onChange={(e) => setTreatment(e.target.value)}
                    placeholder="Ej. Restauración con resina compuesta"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Notas clínicas
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observaciones de la consulta..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeOdontogram}
                      onChange={(e) => setIncludeOdontogram(e.target.checked)}
                    />
                    Incluir registros en odontograma FDI
                  </label>

                  {includeOdontogram && (
                    <button
                      type="button"
                      onClick={addDraftToothRow}
                      className="rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 px-3 py-1 text-xs font-medium cursor-pointer"
                    >
                      + Agregar pieza FDI
                    </button>
                  )}
                </div>

                {includeOdontogram && (
                  <div className="space-y-2">
                    {draftRows.map((row) => (
                      <div
                        key={row.localId}
                        className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200"
                      >
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            Pieza FDI
                          </label>
                          <select
                            value={row.tooth}
                            onChange={(e) =>
                              updateDraftToothRow(row.localId, {
                                tooth: Number(e.target.value),
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                          >
                            {VALID_FDI_TEETH.map((t) => (
                              <option key={t} value={t}>
                                Pieza {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            Superficie
                          </label>
                          <select
                            value={row.surface}
                            onChange={(e) =>
                              updateDraftToothRow(row.localId, {
                                surface: e.target.value as ToothSurface,
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                          >
                            {TOOTH_SURFACES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            Estado
                          </label>
                          <select
                            value={row.state}
                            onChange={(e) =>
                              updateDraftToothRow(row.localId, {
                                state: e.target.value as OdontogramState,
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                          >
                            {ODONTOGRAM_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex justify-end pt-3 sm:pt-4">
                          {draftRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDraftToothRow(row.localId)}
                              className="text-xs text-rose-600 hover:underline cursor-pointer"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingAttention}
                  className="rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-medium px-4 py-2 text-sm cursor-pointer"
                >
                  {savingAttention ? 'Guardando...' : 'Guardar atención clínica'}
                </button>
              </div>
            </form>
          </section>

          {/* --- FORMULARIO DE RECTIFICACIÓN AUDITADA --- */}
          {rectifyingEntry && (
            <section className="rounded-xl bg-amber-50/70 border border-amber-300 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-amber-950">
                    Rectificar registro odontológico (FDI {rectifyingEntry.tooth} ·{' '}
                    {rectifyingEntry.surface} · {rectifyingEntry.state})
                  </h3>
                  <p className="text-xs text-amber-800">
                    Toda rectificación genera un registro de auditoría atómico con snapshot previo y posterior.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRectifyingEntry(null)}
                  className="text-xs text-amber-900 underline cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <form onSubmit={handleSubmitAudit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nueva pieza FDI
                    </label>
                    <select
                      value={auditTooth}
                      onChange={(e) => setAuditTooth(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {VALID_FDI_TEETH.map((t) => (
                        <option key={t} value={t}>
                          Pieza {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nueva superficie
                    </label>
                    <select
                      value={auditSurface}
                      onChange={(e) =>
                        setAuditSurface(e.target.value as ToothSurface)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {TOOTH_SURFACES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nuevo estado
                    </label>
                    <select
                      value={auditState}
                      onChange={(e) =>
                        setAuditState(e.target.value as OdontogramState)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {ODONTOGRAM_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Motivo clínico obligatorio *
                  </label>
                  <input
                    type="text"
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    placeholder="Ej. Corrección tras radiografía periapical de control"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingAudit}
                    className="rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-medium px-4 py-2 text-sm cursor-pointer"
                  >
                    {savingAudit ? 'Auditando...' : 'Confirmar rectificación'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* --- HISTORIAL CLÍNICO Y AUDITORÍAS --- */}
          <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Historial clínico del paciente
            </h3>

            {loadingHistory ? (
              <p className="text-sm text-slate-500">Cargando historial...</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-slate-500">
                Este paciente aún no tiene atenciones clínicas registradas.
              </p>
            ) : (
              <div className="space-y-4">
                {history.map((att) => (
                  <article
                    key={att.id}
                    className="rounded-lg border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div className="text-sm font-semibold text-slate-800">
                        {formatDateTime(att.attendedAt)} — Dr/a.{' '}
                        {att.professional.lastName}, {att.professional.firstName}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                      <div>
                        <span className="text-xs font-medium text-slate-500 block">
                          Diagnóstico
                        </span>
                        <span>{att.diagnosis || 'Sin especificar'}</span>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-slate-500 block">
                          Tratamiento
                        </span>
                        <span>{att.treatment || 'Sin especificar'}</span>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-slate-500 block">
                          Notas
                        </span>
                        <span>{att.notes || 'Sin notas'}</span>
                      </div>
                    </div>

                    {att.odontogram.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="text-xs font-semibold uppercase text-slate-500">
                          Piezas registradas en esta atención
                        </div>

                        {att.odontogram.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded bg-slate-50 border border-slate-200 p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <div>
                                <span className="font-semibold">
                                  Pieza FDI {entry.tooth}
                                </span>{' '}
                                · Superficie: <span>{entry.surface}</span> ·
                                Estado:{' '}
                                <span className="font-medium text-sky-800">
                                  {entry.state}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => openRectifyForm(entry)}
                                className="rounded border border-amber-300 bg-white hover:bg-amber-50 text-amber-900 px-2.5 py-1 text-xs font-medium cursor-pointer"
                              >
                                Rectificar
                              </button>
                            </div>

                            {entry.audits && entry.audits.length > 0 && (
                              <div className="pl-3 border-l-2 border-amber-300 space-y-1 text-xs text-slate-600">
                                <div className="font-medium text-slate-700">
                                  Trazabilidad de auditorías ({entry.audits.length}):
                                </div>
                                {entry.audits.map((aud) => (
                                  <div key={aud.id}>
                                    [{formatDateTime(aud.createdAt)}] FDI{' '}
                                    {aud.previousTooth} ({aud.previousSurface}/
                                    {aud.previousState}) → FDI {aud.newTooth} (
                                    {aud.newSurface}/{aud.newState}) — Motivo:{' '}
                                    <em>"{aud.reason}"</em>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}