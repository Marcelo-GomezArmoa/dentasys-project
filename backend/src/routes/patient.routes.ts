import { Router } from "express";
import {
  createPatient,
  deactivatePatient,
  getPatientById,
  getPatients,
  reactivatePatient,
  updatePatient,
} from "../controllers/patient.controller";
import { authenticateToken, requireRole } from "../middlewares/auth.middleware";
import { Role } from "../types";

const router = Router();
router.use(authenticateToken);

router.post("/", requireRole([Role.RECEPTION, Role.DENTIST]), createPatient);
router.get(
  "/",
  requireRole([Role.ADMIN, Role.RECEPTION, Role.DENTIST]),
  getPatients,
);
router.get(
  "/:id",
  requireRole([Role.ADMIN, Role.RECEPTION, Role.DENTIST]),
  getPatientById,
);
router.patch(
  "/:id",
  requireRole([Role.RECEPTION, Role.DENTIST]),
  updatePatient,
);
router.patch(
  "/:id/reactivate",
  requireRole([Role.RECEPTION]),
  reactivatePatient,
);
router.delete("/:id", requireRole([Role.RECEPTION]), deactivatePatient);

export default router;