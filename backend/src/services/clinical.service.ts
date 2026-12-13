import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import {
  AuditOdontogramDTO,
  ConsolidatedOdontogramEntry,
  CreateClinicalAttentionDTO,
  CurrentOdontogramResponse,
  OdontogramState,
  TOTAL_PERMANENT_TEETH,
  ToothSurface,
  isValidFdiTooth,
} from "../types";

export class DomainError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

const VALID_SURFACES = new Set<string>(Object.values(ToothSurface));
const VALID_STATES = new Set<string>(Object.values(OdontogramState));

const validateOdontogramItem = (
  tooth: number,
  surface: string,
  state: string,
): void => {
  if (!isValidFdiTooth(tooth)) {
    throw new DomainError(
      400,
      `La pieza dental ${tooth} no pertenece a la nomenclatura FDI permanente válida (11-18, 21-28, 31-38, 41-48).`,
    );
  }

  if (!VALID_SURFACES.has(surface)) {
    throw new DomainError(
      400,
      `Superficie dental inválida: "${surface}". Valores permitidos: ${Object.values(ToothSurface).join(", ")}.`,
    );
  }

  if (!VALID_STATES.has(state)) {
    throw new DomainError(
      400,
      `Estado odontológico inválido: "${state}". Valores permitidos: ${Object.values(OdontogramState).join(", ")}.`,
    );
  }
};

export const createClinicalAttention = async (
  professionalId: string,
  data: CreateClinicalAttentionDTO,
) => {
  const { patientId, diagnosis, treatment, notes, odontogramEntries } = data;

  if (!patientId || patientId.trim() === "") {
    throw new DomainError(400, "El identificador del paciente es obligatorio.");
  }

  if (odontogramEntries && odontogramEntries.length > 0) {
    for (const entry of odontogramEntries) {
      validateOdontogramItem(entry.tooth, entry.surface, entry.state);
    }
  }

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const patient = await tx.patient.findUnique({
      where: { id: patientId },
    });

    if (!patient) {
      throw new DomainError(404, "Paciente no encontrado.");
    }

    if (!patient.isActive) {
      throw new DomainError(
        400,
        "No se puede registrar una atención porque el paciente está dado de baja.",
      );
    }

    return tx.clinicalAttention.create({
      data: {
        patientId,
        professionalId,
        diagnosis,
        treatment,
        notes,
        ...(odontogramEntries && odontogramEntries.length > 0
          ? {
              odontogram: {
                create: odontogramEntries.map((entry) => ({
                  tooth: entry.tooth,
                  surface: entry.surface,
                  state: entry.state,
                })),
              },
            }
          : {}),
      },
      include: {
        professional: { select: { firstName: true, lastName: true } },
        odontogram: true,
      },
    });
  });
};

export const auditOdontogramEntry = async (
  userId: string,
  entryId: string,
  data: AuditOdontogramDTO,
) => {
  const { tooth, surface, state, reason } = data;

  if (!reason || reason.trim() === "") {
    throw new DomainError(
      400,
      "El motivo de la corrección clínica es obligatorio.",
    );
  }

  try {
    return await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const existingEntry = await tx.odontogramEntry.findUnique({
          where: { id: entryId },
        });

        if (!existingEntry) {
          throw new DomainError(404, "Entrada de odontograma no encontrada.");
        }

        const nextTooth = tooth ?? existingEntry.tooth;
        const nextSurface = surface ?? existingEntry.surface;
        const nextState = state ?? existingEntry.state;

        validateOdontogramItem(nextTooth, nextSurface, nextState);

        const hasChanges =
          nextTooth !== existingEntry.tooth ||
          nextSurface !== existingEntry.surface ||
          nextState !== existingEntry.state;

        if (!hasChanges) {
          throw new DomainError(
            400,
            "La rectificación debe modificar al menos la pieza, la superficie o el estado registrado.",
          );
        }

        const audit = await tx.odontogramAudit.create({
          data: {
            odontogramEntryId: entryId,
            userId,
            previousTooth: existingEntry.tooth,
            newTooth: nextTooth,
            previousSurface: existingEntry.surface,
            newSurface: nextSurface,
            previousState: existingEntry.state,
            newState: nextState,
            reason: reason.trim(),
          },
        });

        const updated = await tx.odontogramEntry.update({
          where: { id: entryId },
          data: {
            tooth: nextTooth,
            surface: nextSurface,
            state: nextState,
          },
        });

        return { updated, audit };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new DomainError(
        409,
        "Conflicto de concurrencia clínica: otro profesional acaba de rectificar esta pieza.",
      );
    }
    throw error;
  }
};

export const getPatientClinicalHistory = async (patientId: string) => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!patient) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  return prisma.clinicalAttention.findMany({
    where: { patientId },
    include: {
      professional: { select: { firstName: true, lastName: true } },
      odontogram: {
        include: {
          audits: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { recordedAt: "asc" },
      },
    },
    orderBy: { attendedAt: "desc" },
  });
};

export const getCurrentOdontogram = async (
  patientId: string,
): Promise<CurrentOdontogramResponse> => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!patient) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  const attentions = await prisma.clinicalAttention.findMany({
    where: { patientId },
    include: {
      professional: { select: { firstName: true, lastName: true } },
      odontogram: {
        include: {
          audits: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { recordedAt: "asc" },
      },
    },
    orderBy: { attendedAt: "asc" },
  });

  const consolidatedMap = new Map<string, ConsolidatedOdontogramEntry>();

  for (const attention of attentions) {
    for (const entry of attention.odontogram) {
      const key = `${entry.tooth}-${entry.surface}`;
      consolidatedMap.set(key, {
        id: entry.id,
        attentionId: attention.id,
        attendedAt: attention.attendedAt,
        professional: attention.professional,
        tooth: entry.tooth,
        surface: entry.surface,
        state: entry.state,
        recordedAt: entry.recordedAt,
        isRectified: entry.audits.length > 0,
        audits: entry.audits,
      });
    }
  }

  const entries = Array.from(consolidatedMap.values()).sort((a, b) =>
    a.tooth !== b.tooth
      ? a.tooth - b.tooth
      : a.surface.localeCompare(b.surface),
  );

  const extractedTeeth = new Set<number>();
  for (const entry of entries) {
    if (entry.state === OdontogramState.AUSENTE_EXTRACCION) {
      extractedTeeth.add(entry.tooth);
    }
  }

  return {
    patientId,
    totalPermanentTeeth: TOTAL_PERMANENT_TEETH,
    existingTeethCount: TOTAL_PERMANENT_TEETH - extractedTeeth.size,
    entries,
  };
};