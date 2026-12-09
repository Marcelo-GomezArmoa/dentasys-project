import { Router } from "express";
import {
  createAppointment,
  getAppointments,
  rescheduleAppointment,
  updateAppointmentStatus,
} from "../controllers/appointment.controller";
import { authenticateToken, requireRole } from "../middlewares/auth.middleware";
import { Role } from "../types";

const router = Router();
router.use(authenticateToken);

router.post(
  "/",
  requireRole([Role.RECEPTION, Role.DENTIST]),
  createAppointment,
);
router.get(
  "/",
  requireRole([Role.ADMIN, Role.RECEPTION, Role.DENTIST]),
  getAppointments,
);
router.patch(
  "/:id/status",
  requireRole([Role.RECEPTION, Role.DENTIST]),
  updateAppointmentStatus,
);
router.patch(
  "/:id/reschedule",
  requireRole([Role.RECEPTION, Role.DENTIST]),
  rescheduleAppointment,
);

export default router;