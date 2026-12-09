import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import appointmentRoutes from "./routes/appointment.routes";
import authRoutes from "./routes/auth.routes";
import chairRoutes from "./routes/chair.routes";
import clinicalRoutes from "./routes/clinical.routes";
import patientRoutes from "./routes/patient.routes";
import userRoutes from "./routes/user.routes";
import { env } from "./config/env";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
    credentials: true,
  }),
);
app.use(express.json());

// Healthcheck
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok", service: "DentaSys API" });
});

// Rutas de dominio
app.use("/api/auth", authRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/chairs", chairRoutes);
app.use("/api/users", userRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/clinical", clinicalRoutes);

export default app;
