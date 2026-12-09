import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import {
  AppointmentFilters,
  createAppointment as createAppointmentService,
  listAppointments,
  rescheduleAppointment as rescheduleAppointmentService,
  updateAppointmentStatus as updateAppointmentStatusService,
} from "../services/appointment.service";
import { DomainError } from "../services/clinical.service";
import {
  AppStatus,
  CreateAppointmentDTO,
  RescheduleAppointmentDTO,
  UpdateAppointmentStatusDTO,
} from "../types";

export const createAppointment = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const payload = req.body as CreateAppointmentDTO;
    const newAppointment = await createAppointmentService(payload);
    res.status(201).json(newAppointment);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al registrar turno:", error);
    res.status(500).json({ message: "Error interno al registrar turno." });
  }
};

export const getAppointments = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const filters: AppointmentFilters = {
      date: req.query.date as string | undefined,
      professionalId: req.query.professionalId as string | undefined,
      patientId: req.query.patientId as string | undefined,
      chairId: req.query.chairId as string | undefined,
      status: req.query.status as AppStatus | undefined,
    };

    const appointments = await listAppointments(filters);
    res.status(200).json(appointments);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al listar turnos:", error);
    res.status(500).json({ message: "Error interno al listar turnos." });
  }
};

export const updateAppointmentStatus = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const payload = req.body as UpdateAppointmentStatusDTO;

    const updated = await updateAppointmentStatusService(id, payload);
    res.status(200).json(updated);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al actualizar estado del turno:", error);
    res
      .status(500)
      .json({ message: "Error interno al actualizar el estado del turno." });
  }
};

export const rescheduleAppointment = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { id } = req.params;
    const payload = req.body as RescheduleAppointmentDTO;

    const rescheduled = await rescheduleAppointmentService(id, payload);
    res.status(200).json(rescheduled);
  } catch (error) {
    if (error instanceof DomainError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("Error al reprogramar turno:", error);
    res.status(500).json({ message: "Error interno al reprogramar el turno." });
  }
};
