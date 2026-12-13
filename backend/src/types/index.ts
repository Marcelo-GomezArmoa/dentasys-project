import { Role, AppStatus, ToothSurface, OdontogramState } from "@prisma/client";

export { Role, AppStatus, ToothSurface, OdontogramState };

export const VALID_FDI_TEETH = new Set<number>([
  11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33,
  34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48,
]);

export const TOTAL_PERMANENT_TEETH = VALID_FDI_TEETH.size;

export const isValidFdiTooth = (tooth: number): boolean =>
  Number.isInteger(tooth) && VALID_FDI_TEETH.has(tooth);

export interface JwtPayload {
  id: string;
  email: string;
  role: Role;
}

export interface CreatePatientDTO {
  dni: string;
  firstName: string;
  lastName: string;
  phone: string;
}

export interface UpdatePatientDTO {
  dni?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface CreateAppointmentDTO {
  patientId: string;
  professionalId: string;
  chairId: string;
  date: string;
  startTime: string;
  endTime: string;
  isOverbooking?: boolean;
}

export interface RescheduleAppointmentDTO {
  date: string;
  startTime: string;
  endTime: string;
  chairId?: string;
  professionalId?: string;
}

export interface UpdateAppointmentStatusDTO {
  status: AppStatus;
}

export interface OdontogramEntryDTO {
  tooth: number;
  surface: ToothSurface;
  state: OdontogramState;
}

export interface CreateClinicalAttentionDTO {
  patientId: string;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
  odontogramEntries?: OdontogramEntryDTO[];
}

export interface AuditOdontogramDTO {
  tooth?: number;
  surface?: ToothSurface;
  state?: OdontogramState;
  reason: string;
}

export interface DentistOptionDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface ProfessionalSummary {
  firstName: string;
  lastName: string;
}

export interface OdontogramAuditRecord {
  id: string;
  previousTooth: number;
  newTooth: number;
  previousSurface: ToothSurface;
  newSurface: ToothSurface;
  previousState: OdontogramState;
  newState: OdontogramState;
  reason: string;
  createdAt: Date;
  user: ProfessionalSummary;
}

export interface ConsolidatedOdontogramEntry {
  id: string;
  attentionId: string;
  attendedAt: Date;
  professional: ProfessionalSummary;
  tooth: number;
  surface: ToothSurface;
  state: OdontogramState;
  recordedAt: Date;
  isRectified: boolean;
  audits: OdontogramAuditRecord[];
}

export interface CurrentOdontogramResponse {
  patientId: string;
  totalPermanentTeeth: number;
  existingTeethCount: number;
  entries: ConsolidatedOdontogramEntry[];
}