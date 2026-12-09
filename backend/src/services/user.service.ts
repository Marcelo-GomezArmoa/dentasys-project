import { prisma } from "../lib/prisma";
import { DentistOptionDTO, Role } from "../types";

export const listActiveDentists = async (): Promise<DentistOptionDTO[]> => {
  return prisma.user.findMany({
    where: {
      role: Role.DENTIST,
      isActive: true,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
};
