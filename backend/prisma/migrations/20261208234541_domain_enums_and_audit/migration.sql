-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'RECEPTION', 'DENTIST');

-- CreateEnum
CREATE TYPE "AppStatus" AS ENUM ('PROGRAMADO', 'ATENDIDO', 'CANCELADO', 'AUSENTE');

-- CreateEnum
CREATE TYPE "ToothSurface" AS ENUM ('OCLUSAL', 'MESIAL', 'DISTAL', 'VESTIBULAR', 'PALATINA', 'COMPLETA');

-- CreateEnum
CREATE TYPE "OdontogramState" AS ENUM ('SANO', 'PRESTACION_EXISTENTE', 'PRESTACION_REQUERIDA', 'AUSENTE_EXTRACCION', 'PROTESIS_FIJA', 'PROTESIS_REMOVIBLE', 'CORONA', 'IMPLANTE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'RECEPTION',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chair" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Chair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "professionalId" TEXT NOT NULL,
    "chairId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" TIME(0) NOT NULL,
    "endTime" TIME(0) NOT NULL,
    "status" "AppStatus" NOT NULL DEFAULT 'PROGRAMADO',
    "isOverbooking" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalAttention" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "professionalId" TEXT NOT NULL,
    "attendedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diagnosis" TEXT,
    "treatment" TEXT,
    "notes" TEXT,

    CONSTRAINT "ClinicalAttention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdontogramEntry" (
    "id" TEXT NOT NULL,
    "clinicalAttentionId" TEXT NOT NULL,
    "tooth" INTEGER NOT NULL,
    "surface" "ToothSurface" NOT NULL,
    "state" "OdontogramState" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OdontogramEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdontogramAudit" (
    "id" TEXT NOT NULL,
    "odontogramEntryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "previousTooth" INTEGER NOT NULL,
    "newTooth" INTEGER NOT NULL,
    "previousSurface" "ToothSurface" NOT NULL,
    "newSurface" "ToothSurface" NOT NULL,
    "previousState" "OdontogramState" NOT NULL,
    "newState" "OdontogramState" NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OdontogramAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Patient_dni_key" ON "Patient"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "Chair_name_key" ON "Chair"("name");

-- CreateIndex
CREATE INDEX "Appointment_date_professionalId_idx" ON "Appointment"("date", "professionalId");

-- CreateIndex
CREATE INDEX "Appointment_date_chairId_idx" ON "Appointment"("date", "chairId");

-- CreateIndex
CREATE INDEX "Appointment_patientId_date_idx" ON "Appointment"("patientId", "date");

-- CreateIndex
CREATE INDEX "OdontogramEntry_clinicalAttentionId_tooth_idx" ON "OdontogramEntry"("clinicalAttentionId", "tooth");

-- CreateIndex
CREATE INDEX "OdontogramAudit_odontogramEntryId_createdAt_idx" ON "OdontogramAudit"("odontogramEntryId", "createdAt");

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_chairId_fkey" FOREIGN KEY ("chairId") REFERENCES "Chair"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAttention" ADD CONSTRAINT "ClinicalAttention_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAttention" ADD CONSTRAINT "ClinicalAttention_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramEntry" ADD CONSTRAINT "OdontogramEntry_clinicalAttentionId_fkey" FOREIGN KEY ("clinicalAttentionId") REFERENCES "ClinicalAttention"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramAudit" ADD CONSTRAINT "OdontogramAudit_odontogramEntryId_fkey" FOREIGN KEY ("odontogramEntryId") REFERENCES "OdontogramEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramAudit" ADD CONSTRAINT "OdontogramAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
