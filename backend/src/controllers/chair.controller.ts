import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import {
  createChair as createChairService,
  listActiveChairs,
  toggleChairStatus as toggleChairStatusService,
} from "../services/chair.service";
import { DomainError } from "../services/clinical.service";

export const getChairs = async (
  _req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const chairs = await listActiveChairs();
    res.status(200).json(chairs);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al listar sillones:", error);
    res.status(500).json({ message: "Error interno al listar sillones." });
  }
};

export const createChair = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { name } = req.body as { name: string };
    const chair = await createChairService(name);
    res.status(201).json(chair);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al crear sillón:", error);
    res.status(500).json({ message: "Error interno al crear sillón." });
  }
};

export const updateChairStatus = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { isActive } = req.body as { isActive: boolean };
    const updated = await toggleChairStatusService(id, isActive);
    res.status(200).json(updated);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al actualizar estado del sillón:", error);
    res
      .status(500)
      .json({ message: "Error interno al actualizar estado del sillón." });
  }
};
