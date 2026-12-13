import { Router } from "express";
import {
  createAttention,
  auditOdontogram,
  getPatientHistory,
  getCurrentPatientOdontogram,
} from "../controllers/clinical.controller";
import { authenticateToken, requireRole } from "../middlewares/auth.middleware";
import { Role } from "../types";

const router = Router();
router.use(authenticateToken);

router.post("/attentions", requireRole([Role.DENTIST]), createAttention);
router.post(
  "/odontogram/:entryId/audit",
  requireRole([Role.DENTIST]),
  auditOdontogram,
);
router.get(
  "/patients/:patientId/history",
  requireRole([Role.DENTIST]),
  getPatientHistory,
);
router.get(
  "/patients/:patientId/odontogram/current",
  requireRole([Role.DENTIST]),
  getCurrentPatientOdontogram,
);

export default router;