import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import { DomainError } from "../services/clinical.service";
import { listActiveDentists } from "../services/user.service";

export const getActiveDentists = async (
  _req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const dentists = await listActiveDentists();
    res.status(200).json(dentists);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al listar odontólogos activos:", error);
    res
      .status(500)
      .json({ message: "Error interno al listar odontólogos activos." });
  }
};
