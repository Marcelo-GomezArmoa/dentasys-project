import { Router } from "express";
import {
  createChair,
  getChairs,
  updateChairStatus,
} from "../controllers/chair.controller";
import { authenticateToken, requireRole } from "../middlewares/auth.middleware";
import { Role } from "../types";

const router = Router();
router.use(authenticateToken);

router.get(
  "/",
  requireRole([Role.ADMIN, Role.RECEPTION, Role.DENTIST]),
  getChairs,
);
router.post("/", requireRole([Role.RECEPTION]), createChair);
router.patch("/:id/status", requireRole([Role.RECEPTION]), updateChairStatus);

export default router;
