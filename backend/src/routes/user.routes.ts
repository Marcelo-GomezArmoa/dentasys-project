import { Router } from "express";
import { getActiveDentists } from "../controllers/user.controller";
import { authenticateToken, requireRole } from "../middlewares/auth.middleware";
import { Role } from "../types";

const router = Router();
router.use(authenticateToken);

router.get(
  "/dentists",
  requireRole([Role.ADMIN, Role.RECEPTION, Role.DENTIST]),
  getActiveDentists,
);

export default router;
