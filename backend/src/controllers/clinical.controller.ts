import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import {
  DomainError,
  auditOdontogramEntry,
  createClinicalAttention,
  getCurrentOdontogram,
  getPatientClinicalHistory,
} from "../services/clinical.service";
import { AuditOdontogramDTO, CreateClinicalAttentionDTO } from "../types";

export const createAttention = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const professionalId = req.user!.id;
    const payload = req.body as CreateClinicalAttentionDTO;

    const attention = await createClinicalAttention(professionalId, payload);
    res.status(201).json(attention);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al registrar atención clínica:", error);
    res.status(500).json({ message: "Error interno al registrar atención." });
  }
};

export const auditOdontogram = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { entryId } = req.params;
    const payload = req.body as AuditOdontogramDTO;

    const result = await auditOdontogramEntry(userId, entryId, payload);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al auditar entrada del odontograma:", error);
    res
      .status(500)
      .json({ message: "Error interno al auditar el odontograma." });
  }
};

export const getPatientHistory = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { patientId } = req.params;
    const history = await getPatientClinicalHistory(patientId);
    res.status(200).json(history);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al obtener historial clínico:", error);
    res.status(500).json({ message: "Error interno al consultar historial." });
  }
};

export const getCurrentPatientOdontogram = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { patientId } = req.params;
    const odontogram = await getCurrentOdontogram(patientId);
    res.status(200).json(odontogram);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al obtener odontograma actual consolidado:", error);
    res
      .status(500)
      .json({ message: "Error interno al consultar odontograma actual." });
  }
};