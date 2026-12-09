import { prisma } from "../lib/prisma";
import { CreatePatientDTO, UpdatePatientDTO } from "../types";
import { DomainError } from "./clinical.service";

export const createPatient = async (data: CreatePatientDTO) => {
  const dni = data.dni?.trim();
  const firstName = data.firstName?.trim();
  const lastName = data.lastName?.trim();
  const phone = data.phone?.trim();

  if (!dni || !firstName || !lastName || !phone) {
    throw new DomainError(
      400,
      "DNI, nombre, apellido y teléfono son obligatorios.",
    );
  }

  const existing = await prisma.patient.findUnique({ where: { dni } });
  if (existing) {
    const statusText = existing.isActive
      ? "Ya existe un paciente activo registrado con ese DNI."
      : "Ya existe un paciente con ese DNI que se encuentra dado de baja.";
    throw new DomainError(409, statusText);
  }

  return prisma.patient.create({
    data: {
      dni,
      firstName,
      lastName,
      phone,
      isActive: true,
    },
  });
};

export const listPatients = async (search?: string) => {
  const cleanSearch = search?.trim();

  return prisma.patient.findMany({
    where: {
      isActive: true,
      ...(cleanSearch
        ? {
            OR: [
              { dni: { contains: cleanSearch, mode: "insensitive" } },
              { firstName: { contains: cleanSearch, mode: "insensitive" } },
              { lastName: { contains: cleanSearch, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
};

export const getPatientById = async (patientId: string) => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!patient) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  return patient;
};

export const updatePatient = async (
  patientId: string,
  data: UpdatePatientDTO,
) => {
  const existing = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!existing) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  if (!existing.isActive) {
    throw new DomainError(
      400,
      "No se pueden modificar los datos de un paciente dado de baja.",
    );
  }

  const nextDni = data.dni !== undefined ? data.dni.trim() : existing.dni;
  const nextFirstName =
    data.firstName !== undefined ? data.firstName.trim() : existing.firstName;
  const nextLastName =
    data.lastName !== undefined ? data.lastName.trim() : existing.lastName;
  const nextPhone =
    data.phone !== undefined ? data.phone.trim() : existing.phone;

  if (!nextDni || !nextFirstName || !nextLastName || !nextPhone) {
    throw new DomainError(
      400,
      "DNI, nombre, apellido y teléfono no pueden quedar vacíos.",
    );
  }

  if (nextDni !== existing.dni) {
    const dniInUse = await prisma.patient.findUnique({
      where: { dni: nextDni },
    });
    if (dniInUse) {
      throw new DomainError(
        409,
        "Ya existe otro paciente registrado con ese DNI.",
      );
    }
  }

  return prisma.patient.update({
    where: { id: patientId },
    data: {
      dni: nextDni,
      firstName: nextFirstName,
      lastName: nextLastName,
      phone: nextPhone,
    },
  });
};

export const deactivatePatient = async (patientId: string) => {
  const existing = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!existing) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  if (!existing.isActive) {
    throw new DomainError(400, "El paciente ya se encuentra dado de baja.");
  }

  return prisma.patient.update({
    where: { id: patientId },
    data: { isActive: false },
  });
};

export const reactivatePatient = async (patientId: string) => {
  const existing = await prisma.patient.findUnique({
    where: { id: patientId },
  });

  if (!existing) {
    throw new DomainError(404, "Paciente no encontrado.");
  }

  if (existing.isActive) {
    throw new DomainError(400, "El paciente ya se encuentra activo.");
  }

  return prisma.patient.update({
    where: { id: patientId },
    data: { isActive: true },
  });
};
