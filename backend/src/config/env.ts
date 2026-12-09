import dotenv from "dotenv";

dotenv.config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim() === "") {
  throw new Error(
    "FATAL: La variable de entorno JWT_SECRET es obligatoria y no está definida.",
  );
}

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  JWT_SECRET: process.env.JWT_SECRET,
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
};
