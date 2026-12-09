// backend/src/services/appointment.service.ts
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import {
  AppStatus,
  CreateAppointmentDTO,
  RescheduleAppointmentDTO,
  Role,
  UpdateAppointmentStatusDTO,
} from "../types";
import { DomainError } from "./clinical.service";

const VALID_APP_STATUSES = new Set<string>(Object.values(AppStatus));

export interface AppointmentFilters {
  date?: string;
  professionalId?: string;
  patientId?: string;
  chairId?: string;
  status?: AppStatus;
}

const APPOINTMENT_INCLUDE = {
  patient: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      dni: true,
      phone: true,
    },
  },
  chair: {
    select: { id: true, name: true },
  },
  professional: {
    select: { id: true, firstName: true, lastName: true },
  },
} as const;

const parseAndValidateSlot = (
  date: string,
  startTime: string,
  endTime: string,
) => {
  const appointmentDate = new Date(date);
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (
    Number.isNaN(appointmentDate.getTime()) ||
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    throw new DomainError(400, "Formato de fecha u hora inválido.");
  }

  if (start >= end) {
    throw new DomainError(
      400,
      "La hora de inicio del turno debe ser anterior a la hora de finalización.",
    );
  }

  return { appointmentDate, start, end };
};

const assertNoOverlap = async (
  tx: Prisma.TransactionClient,
  params: {
    appointmentDate: Date;
    start: Date;
    end: Date;
    chairId: string;
    professionalId: string;
    excludeAppointmentId?: string;
  },
) => {
  const {
    appointmentDate,
    start,
    end,
    chairId,
    professionalId,
    excludeAppointmentId,
  } = params;

  const baseWhere = {
    ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    date: appointmentDate,
    status: { notIn: [AppStatus.CANCELADO, AppStatus.AUSENTE] },
    AND: [{ startTime: { lt: end } }, { endTime: { gt: start } }],
  };

  const [overlappingChair, overlappingProfessional] = await Promise.all([
    tx.appointment.findFirst({ where: { ...baseWhere, chairId } }),
    tx.appointment.findFirst({ where: { ...baseWhere, professionalId } }),
  ]);

  if (overlappingChair && overlappingProfessional) {
    throw new DomainError(
      409,
      "Conflicto de agenda: tanto el sillón como el profesional ya se encuentran ocupados en ese horario.",
    );
  }
  if (overlappingChair) {
    throw new DomainError(
      409,
      "Conflicto de agenda: el sillón seleccionado ya se encuentra ocupado en ese horario.",
    );
  }
  if (overlappingProfessional) {
    throw new DomainError(
      409,
      "Conflicto de agenda: el profesional ya tiene asignado otro turno en ese horario.",
    );
  }
};

export const createAppointment = async (data: CreateAppointmentDTO) => {
  const {
    patientId,
    professionalId,
    chairId,
    date,
    startTime,
    endTime,
    isOverbooking = false,
  } = data;

  if (
    !patientId ||
    !professionalId ||
    !chairId ||
    !date ||
    !startTime ||
    !endTime
  ) {
    throw new DomainError(
      400,
      "Paciente, profesional, sillón, fecha, hora de inicio y hora de fin son obligatorios.",
    );
  }

  const { appointmentDate, start, end } = parseAndValidateSlot(
    date,
    startTime,
    endTime,
  );

  try {
    return await prisma.$transaction(
      async (tx) => {
        const [patient, professional, chair] = await Promise.all([
          tx.patient.findUnique({ where: { id: patientId } }),
          tx.user.findUnique({ where: { id: professionalId } }),
          tx.chair.findUnique({ where: { id: chairId } }),
        ]);

        if (!patient) throw new DomainError(404, "Paciente no encontrado.");
        if (!patient.isActive) {
          throw new DomainError(
            400,
            "No se puede asignar un turno a un paciente dado de baja.",
          );
        }
        if (!professional || !professional.isActive) {
          throw new DomainError(
            404,
            "Profesional no encontrado o inactivo en el sistema.",
          );
        }
        if (professional.role !== Role.DENTIST) {
          throw new DomainError(
            400,
            "El usuario asignado al turno debe tener rol de odontólogo (DENTIST).",
          );
        }
        if (!chair || !chair.isActive) {
          throw new DomainError(
            400,
            "El sillón seleccionado no existe o no está operativo.",
          );
        }

        if (!isOverbooking) {
          await assertNoOverlap(tx, {
            appointmentDate,
            start,
            end,
            chairId,
            professionalId,
          });
        }

        return tx.appointment.create({
          data: {
            patientId,
            professionalId,
            chairId,
            date: appointmentDate,
            startTime: start,
            endTime: end,
            status: AppStatus.PROGRAMADO,
            isOverbooking,
          },
          include: APPOINTMENT_INCLUDE,
        });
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
        "Conflicto de concurrencia en agenda: otro usuario acaba de reservar esa franja horaria.",
      );
    }
    throw error;
  }
};

export const listAppointments = async (filters: AppointmentFilters) => {
  const { date, professionalId, patientId, chairId, status } = filters;

  if (status && !VALID_APP_STATUSES.has(status)) {
    throw new DomainError(
      400,
      `Estado de turno inválido: "${status}". Valores permitidos: ${Object.values(AppStatus).join(", ")}.`,
    );
  }

  let parsedDate: Date | undefined;
  if (date) {
    parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new DomainError(
        400,
        "El parámetro 'date' debe tener formato YYYY-MM-DD.",
      );
    }
  }

  return prisma.appointment.findMany({
    where: {
      ...(parsedDate ? { date: parsedDate } : {}),
      ...(professionalId ? { professionalId } : {}),
      ...(patientId ? { patientId } : {}),
      ...(chairId ? { chairId } : {}),
      ...(status ? { status } : {}),
    },
    include: APPOINTMENT_INCLUDE,
    orderBy: { startTime: "asc" },
  });
};

export const updateAppointmentStatus = async (
  appointmentId: string,
  data: UpdateAppointmentStatusDTO,
) => {
  const { status } = data;

  if (!status || !VALID_APP_STATUSES.has(status)) {
    throw new DomainError(
      400,
      `Estado de turno inválido: "${status}". Valores permitidos: ${Object.values(AppStatus).join(", ")}.`,
    );
  }

  const existing = await prisma.appointment.findUnique({
    where: { id: appointmentId },
  });

  if (!existing) {
    throw new DomainError(404, "Turno no encontrado.");
  }

  if (
    existing.status === AppStatus.ATENDIDO ||
    existing.status === AppStatus.CANCELADO
  ) {
    throw new DomainError(
      400,
      `No se puede cambiar el estado de un turno que ya figura como ${existing.status}.`,
    );
  }

  return prisma.appointment.update({
    where: { id: appointmentId },
    data: { status },
    include: APPOINTMENT_INCLUDE,
  });
};

export const rescheduleAppointment = async (
  appointmentId: string,
  data: RescheduleAppointmentDTO,
) => {
  const { date, startTime, endTime, chairId, professionalId } = data;

  if (!date || !startTime || !endTime) {
    throw new DomainError(
      400,
      "La nueva fecha, hora de inicio y hora de fin son obligatorias.",
    );
  }

  const { appointmentDate, start, end } = parseAndValidateSlot(
    date,
    startTime,
    endTime,
  );

  try {
    return await prisma.$transaction(
      async (tx) => {
        const existing = await tx.appointment.findUnique({
          where: { id: appointmentId },
          include: { patient: true },
        });

        if (!existing) throw new DomainError(404, "Turno no encontrado.");
        if (!existing.patient.isActive) {
          throw new DomainError(
            400,
            "No se puede reprogramar un turno de un paciente inactivo.",
          );
        }
        if (
          existing.status === AppStatus.ATENDIDO ||
          existing.status === AppStatus.CANCELADO
        ) {
          throw new DomainError(
            400,
            `No se puede reprogramar un turno que ya figura como ${existing.status}.`,
          );
        }

        const nextChairId = chairId ?? existing.chairId;
        const nextProfessionalId = professionalId ?? existing.professionalId;

        const [chair, professional] = await Promise.all([
          tx.chair.findUnique({ where: { id: nextChairId } }),
          tx.user.findUnique({ where: { id: nextProfessionalId } }),
        ]);

        if (!chair || !chair.isActive) {
          throw new DomainError(
            400,
            "El sillón seleccionado no existe o no está operativo.",
          );
        }
        if (
          !professional ||
          !professional.isActive ||
          professional.role !== Role.DENTIST
        ) {
          throw new DomainError(
            400,
            "El profesional seleccionado no es válido o está inactivo.",
          );
        }

        if (!existing.isOverbooking) {
          await assertNoOverlap(tx, {
            appointmentDate,
            start,
            end,
            chairId: nextChairId,
            professionalId: nextProfessionalId,
            excludeAppointmentId: appointmentId,
          });
        }

        return tx.appointment.update({
          where: { id: appointmentId },
          data: {
            date: appointmentDate,
            startTime: start,
            endTime: end,
            chairId: nextChairId,
            professionalId: nextProfessionalId,
            status: AppStatus.PROGRAMADO,
          },
          include: APPOINTMENT_INCLUDE,
        });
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
        "Conflicto de concurrencia al reprogramar: el horario acaba de ser ocupado.",
      );
    }
    throw error;
  }
};
