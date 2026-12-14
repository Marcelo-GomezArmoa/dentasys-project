export type Role = 'ADMIN' | 'RECEPTION' | 'DENTIST';

export type AppStatus = 'PROGRAMADO' | 'ATENDIDO' | 'CANCELADO' | 'AUSENTE';

export type ToothSurface =
  | 'OCLUSAL'
  | 'MESIAL'
  | 'DISTAL'
  | 'VESTIBULAR'
  | 'PALATINA'
  | 'COMPLETA';

export type OdontogramState =
  | 'SANO'
  | 'PRESTACION_EXISTENTE'
  | 'PRESTACION_REQUERIDA'
  | 'AUSENTE_EXTRACCION'
  | 'PROTESIS_FIJA'
  | 'PROTESIS_REMOVIBLE'
  | 'CORONA'
  | 'IMPLANTE';

// Piezas FDI permanentes válidas: cuadrantes 1, 2, 3, 4 y piezas 1..8
export const VALID_FDI_TEETH: number[] = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
];

export const TOOTH_SURFACES: ToothSurface[] = [
  'OCLUSAL',
  'MESIAL',
  'DISTAL',
  'VESTIBULAR',
  'PALATINA',
  'COMPLETA',
];

export const ODONTOGRAM_STATES: OdontogramState[] = [
  'SANO',
  'PRESTACION_EXISTENTE',
  'PRESTACION_REQUERIDA',
  'AUSENTE_EXTRACCION',
  'PROTESIS_FIJA',
  'PROTESIS_REMOVIBLE',
  'CORONA',
  'IMPLANTE',
];

export const APP_STATUSES: AppStatus[] = [
  'PROGRAMADO',
  'ATENDIDO',
  'CANCELADO',
  'AUSENTE',
];

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface Patient {
  id: string;
  dni: string;
  firstName: string;
  lastName: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Chair {
  id: string;
  name: string;
  isActive: boolean;
}

export interface DentistOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  professionalId: string;
  chairId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppStatus;
  isOverbooking: boolean;
  createdAt: string;
  updatedAt: string;
  patient: {
    id: string;
    firstName: string;
    lastName: string;
    dni: string;
    phone: string;
  };
  professional: {
    id: string;
    firstName: string;
    lastName: string;
  };
  chair: {
    id: string;
    name: string;
  };
}

export interface OdontogramEntry {
  id: string;
  clinicalAttentionId: string;
  tooth: number;
  surface: ToothSurface;
  state: OdontogramState;
  recordedAt: string;
}

export interface OdontogramAudit {
  id: string;
  odontogramEntryId: string;
  userId: string;
  previousTooth: number;
  newTooth: number;
  previousSurface: ToothSurface;
  newSurface: ToothSurface;
  previousState: OdontogramState;
  newState: OdontogramState;
  reason: string;
  createdAt: string;
  user?: {
    firstName: string;
    lastName: string;
  };
}

export interface CurrentOdontogram {
  patientId: string;
  totalPermanentTeeth: number;
  existingTeethCount: number;
  entries: {
    id: string;
    attentionId: string;
    attendedAt: string;
    professional: { firstName: string; lastName: string };
    tooth: number;
    surface: ToothSurface;
    state: OdontogramState;
    recordedAt: string;
    isRectified: boolean;
    audits: (Omit<OdontogramAudit, 'odontogramEntryId' | 'userId' | 'user'> & {
      user: { firstName: string; lastName: string };
    })[];
  }[];
}

export interface HistoryOdontogramEntry extends OdontogramEntry {
  audits: OdontogramAudit[];
}

export interface HistoryAttention {
  id: string;
  patientId: string;
  professionalId: string;
  attendedAt: string;
  diagnosis: string | null;
  treatment: string | null;
  notes: string | null;
  professional: {
    firstName: string;
    lastName: string;
  };
  odontogram: HistoryOdontogramEntry[];
}