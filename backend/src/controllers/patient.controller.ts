import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import { DomainError } from "../services/clinical.service";
import {
  createPatient as createPatientService,
  deactivatePatient as deactivatePatientService,
  getPatientById as getPatientByIdService,
  listPatients,
  reactivatePatient as reactivatePatientService,
  updatePatient as updatePatientService,
} from "../services/patient.service";
import { CreatePatientDTO, UpdatePatientDTO } from "../types";

export const createPatient = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const payload = req.body as CreatePatientDTO;
    const patient = await createPatientService(payload);
    res.status(201).json(patient);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al registrar paciente:", error);
    res.status(500).json({ message: "Error interno al registrar paciente." });
  }
};

export const getPatients = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const search = req.query.search as string | undefined;
    const patients = await listPatients(search);
    res.status(200).json(patients);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al obtener pacientes:", error);
    res.status(500).json({ message: "Error interno al obtener pacientes." });
  }
};

export const getPatientById = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const patient = await getPatientByIdService(id);
    res.status(200).json(patient);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al obtener paciente:", error);
    res.status(500).json({ message: "Error interno al obtener paciente." });
  }
};

export const updatePatient = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const payload = req.body as UpdatePatientDTO;
    const updated = await updatePatientService(id, payload);
    res.status(200).json(updated);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al actualizar paciente:", error);
    res.status(500).json({ message: "Error interno al actualizar paciente." });
  }
};

export const deactivatePatient = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const deactivated = await deactivatePatientService(id);
    res.status(200).json(deactivated);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al dar de baja al paciente:", error);
    res
      .status(500)
      .json({ message: "Error interno al dar de baja al paciente." });
  }
};

export const reactivatePatient = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const reactivated = await reactivatePatientService(id);
    res.status(200).json(reactivated);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al reactivar al paciente:", error);
    res
      .status(500)
      .json({ message: "Error interno al reactivar al paciente." });
  }
};
