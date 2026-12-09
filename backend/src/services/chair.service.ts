import { prisma } from "../lib/prisma";
import { DomainError } from "./clinical.service";

export const listActiveChairs = async () => {
  return prisma.chair.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
};

export const createChair = async (name: string) => {
  const cleanName = name?.trim();
  if (!cleanName) {
    throw new DomainError(400, "El nombre del sillón es obligatorio.");
  }

  const existing = await prisma.chair.findUnique({
    where: { name: cleanName },
  });

  if (existing) {
    throw new DomainError(
      409,
      "Ya existe un sillón registrado con ese nombre.",
    );
  }

  return prisma.chair.create({
    data: {
      name: cleanName,
      isActive: true,
    },
  });
};

export const toggleChairStatus = async (chairId: string, isActive: boolean) => {
  if (typeof isActive !== "boolean") {
    throw new DomainError(400, "El estado 'isActive' debe ser booleano.");
  }

  const existing = await prisma.chair.findUnique({
    where: { id: chairId },
  });

  if (!existing) {
    throw new DomainError(404, "Sillón odontológico no encontrado.");
  }

  return prisma.chair.update({
    where: { id: chairId },
    data: { isActive },
  });
};
