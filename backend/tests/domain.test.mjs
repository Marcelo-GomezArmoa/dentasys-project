import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import appModule from "../dist/src/app.js";
const app = appModule.default || appModule;

function assertSafeTestDatabase() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("Abortado: DATABASE_URL no está definida en el entorno.");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Abortado: no se permite ejecutar domain.test.mjs con NODE_ENV=production.",
    );
  }
  if (process.env.ALLOW_DESTRUCTIVE_TESTS !== "true") {
    throw new Error(
      "Abortado: domain.test.mjs limpia registros existentes. Ejecutalo con ALLOW_DESTRUCTIVE_TESTS=true sobre una base de pruebas.",
    );
  }

  const parsed = new URL(dbUrl);
  const isLocalHost =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (!isLocalHost && !parsed.hostname.includes("test")) {
    throw new Error(
      `Abortado: el host de base de datos (${parsed.hostname}) no parece ser local ni de test.`,
    );
  }
}

assertSafeTestDatabase();

const prisma = new PrismaClient();
let server;
let baseUrl;

let tokenAdmin;
let tokenReception;
let tokenDentist;

let chair1;
let chair2;
let dentist1;
let dentist2;
let patientA;
let patientB;
let createdAttentionEntryId;

const api = async (path, { method = "GET", token, body } = {}) => {
  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

before(async () => {
  // Limpieza y datos testigo determinísticos para la suite de pruebas
  await prisma.odontogramAudit.deleteMany();
  await prisma.odontogramEntry.deleteMany();
  await prisma.clinicalAttention.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.chair.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("admin123", 10);

  await prisma.user.create({
    data: {
      email: "admin@dentasys.com",
      firstName: "Admin",
      lastName: "Principal",
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      email: "reception@dentasys.com",
      firstName: "Lucas",
      lastName: "Recepcionista",
      passwordHash,
      role: Role.RECEPTION,
      isActive: true,
    },
  });

  dentist1 = await prisma.user.create({
    data: {
      email: "dentist@dentasys.com",
      firstName: "Dra. María",
      lastName: "González",
      passwordHash,
      role: Role.DENTIST,
      isActive: true,
    },
  });

  dentist2 = await prisma.user.create({
    data: {
      email: "dentist2@dentasys.com",
      firstName: "Dr. Juan",
      lastName: "Martínez",
      passwordHash,
      role: Role.DENTIST,
      isActive: true,
    },
  });

  chair1 = await prisma.chair.create({
    data: { name: "Sillón Principal 1", isActive: true },
  });

  chair2 = await prisma.chair.create({
    data: { name: "Sillón Quirúrgico 2", isActive: true },
  });

  patientA = await prisma.patient.create({
    data: {
      dni: "35123456",
      firstName: "Carlos",
      lastName: "Pérez",
      phone: "3515551234",
      isActive: true,
    },
  });

  patientB = await prisma.patient.create({
    data: {
      dni: "36987654",
      firstName: "Ana",
      lastName: "Sosa",
      phone: "3515559876",
      isActive: true,
    },
  });

  // Levantar Express en puerto efímero local
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });

  const [resAdmin, resReception, resDentist] = await Promise.all([
    api("/auth/login", {
      method: "POST",
      body: { email: "admin@dentasys.com", password: "admin123" },
    }),
    api("/auth/login", {
      method: "POST",
      body: { email: "reception@dentasys.com", password: "admin123" },
    }),
    api("/auth/login", {
      method: "POST",
      body: { email: "dentist@dentasys.com", password: "admin123" },
    }),
  ]);

  tokenAdmin = resAdmin.data.token;
  tokenReception = resReception.data.token;
  tokenDentist = resDentist.data.token;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
});

describe("DentaSys — Pruebas de Integración y Reglas Críticas de Dominio", () => {
  test("1. RBAC / PoLP: Acceso clínico denegado (403) a ADMIN y RECEPTION", async () => {
    const [
      adminHistory,
      receptionHistory,
      receptionCurrentOdontogram,
      receptionCreateAttention,
    ] = await Promise.all([
      api(`/clinical/patients/${patientA.id}/history`, {
        token: tokenAdmin,
      }),
      api(`/clinical/patients/${patientA.id}/history`, {
        token: tokenReception,
      }),
      api(`/clinical/patients/${patientA.id}/odontogram/current`, {
        token: tokenReception,
      }),
      api("/clinical/attentions", {
        method: "POST",
        token: tokenReception,
        body: {
          patientId: patientA.id,
          diagnosis: "Intento no autorizado",
        },
      }),
    ]);

    assert.equal(adminHistory.status, 403);
    assert.equal(receptionHistory.status, 403);
    assert.equal(receptionCurrentOdontogram.status, 403);
    assert.equal(receptionCreateAttention.status, 403);
  });

  test("2. Agenda: Rechaza superposición horaria por profesional (409 Conflict)", async () => {
    const baseAppointment = await api("/appointments", {
      method: "POST",
      token: tokenReception,
      body: {
        patientId: patientA.id,
        professionalId: dentist1.id,
        chairId: chair1.id,
        date: "2026-12-20",
        startTime: "2026-12-20T10:00:00-03:00",
        endTime: "2026-12-20T10:30:00-03:00",
      },
    });
    assert.equal(baseAppointment.status, 201);

    // Mismo profesional (dentist1), distinto sillón (chair2), horario superpuesto
    const sameProfessionalConflict = await api("/appointments", {
      method: "POST",
      token: tokenReception,
      body: {
        patientId: patientB.id,
        professionalId: dentist1.id,
        chairId: chair2.id,
        date: "2026-12-20",
        startTime: "2026-12-20T10:15:00-03:00",
        endTime: "2026-12-20T10:45:00-03:00",
      },
    });

    assert.equal(sameProfessionalConflict.status, 409);
    assert.match(sameProfessionalConflict.data.message, /profesional/i);
  });

  test("3. Agenda: Rechaza superposición horaria por sillón (409 Conflict)", async () => {
    // Distinto profesional (dentist2), mismo sillón (chair1), horario superpuesto
    const sameChairConflict = await api("/appointments", {
      method: "POST",
      token: tokenReception,
      body: {
        patientId: patientB.id,
        professionalId: dentist2.id,
        chairId: chair1.id,
        date: "2026-12-20",
        startTime: "2026-12-20T10:00:00-03:00",
        endTime: "2026-12-20T10:30:00-03:00",
      },
    });

    assert.equal(sameChairConflict.status, 409);
    assert.match(sameChairConflict.data.message, /sillón/i);
  });

  test("4. Concurrencia de Agenda: Dos reservas simultáneas idénticas producen exactamente un 201 y un 409", async () => {
    const slotPayload = {
      patientId: patientA.id,
      professionalId: dentist2.id,
      chairId: chair2.id,
      date: "2026-12-21",
      startTime: "2026-12-21T11:00:00-03:00",
      endTime: "2026-12-21T11:30:00-03:00",
    };

    const [res1, res2] = await Promise.all([
      api("/appointments", {
        method: "POST",
        token: tokenReception,
        body: slotPayload,
      }),
      api("/appointments", {
        method: "POST",
        token: tokenReception,
        body: { ...slotPayload, patientId: patientB.id },
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepEqual(statuses, [201, 409]);
  });

  test("5. Clínica y Odontograma FDI: Registra atención y piezas/caras válidas (201 Created)", async () => {
    const res = await api("/clinical/attentions", {
      method: "POST",
      token: tokenDentist,
      body: {
        patientId: patientA.id,
        diagnosis: "Caries oclusal profunda en pieza 47",
        treatment: "Restauración con resina compuesta",
        notes: "Paciente tolera bien anestesia local",
        odontogramEntries: [
          {
            tooth: 47,
            surface: "OCLUSAL",
            state: "PRESTACION_EXISTENTE",
          },
        ],
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.odontogram.length, 1);
    assert.equal(res.data.odontogram[0].tooth, 47);
    createdAttentionEntryId = res.data.odontogram[0].id;
  });

  test("6. Auditoría Odontograma: Rechaza rectificación sin motivo clínico (400 Bad Request)", async () => {
    const res = await api(
      `/clinical/odontogram/${createdAttentionEntryId}/audit`,
      {
        method: "POST",
        token: tokenDentist,
        body: {
          tooth: 46,
          reason: "   ",
        },
      },
    );

    assert.equal(res.status, 400);
    assert.match(res.data.message, /motivo/i);
  });

  test("7. Auditoría Odontograma Atómica: Registra snapshot antes/después y conserva trazabilidad (200 OK)", async () => {
    const auditRes = await api(
      `/clinical/odontogram/${createdAttentionEntryId}/audit`,
      {
        method: "POST",
        token: tokenDentist,
        body: {
          tooth: 46,
          surface: "OCLUSAL",
          state: "AUSENTE_EXTRACCION",
          reason: "Rectificación: correspondía pieza 46 en lugar de 47",
        },
      },
    );

    assert.equal(auditRes.status, 200);
    assert.equal(auditRes.data.updated.tooth, 46);
    assert.equal(auditRes.data.updated.state, "AUSENTE_EXTRACCION");
    assert.equal(auditRes.data.audit.previousTooth, 47);
    assert.equal(auditRes.data.audit.newTooth, 46);

    const historyRes = await api(`/clinical/patients/${patientA.id}/history`, {
      token: tokenDentist,
    });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.data[0].odontogram[0].audits.length, 1);
    assert.equal(
      historyRes.data[0].odontogram[0].audits[0].reason,
      "Rectificación: correspondía pieza 46 en lugar de 47",
    );
  });

  test("8. Odontograma Actual Consolidado: Conserva historial, consolida último estado por pieza/superficie y descuenta dientes ausentes (200 OK)", async () => {
    // Atención A sobre pieza 14 / OCLUSAL -> PRESTACION_REQUERIDA
    const attentionA = await api("/clinical/attentions", {
      method: "POST",
      token: tokenDentist,
      body: {
        patientId: patientA.id,
        diagnosis: "Caries oclusal en pieza 14",
        treatment: "Plan de restauración en próxima sesión",
        odontogramEntries: [
          {
            tooth: 14,
            surface: "OCLUSAL",
            state: "PRESTACION_REQUERIDA",
          },
        ],
      },
    });
    assert.equal(attentionA.status, 201);

    // Atención B sobre la misma pieza 14 / OCLUSAL -> PRESTACION_EXISTENTE
    const attentionB = await api("/clinical/attentions", {
      method: "POST",
      token: tokenDentist,
      body: {
        patientId: patientA.id,
        diagnosis: "Restauración completada en pieza 14",
        treatment: "Obturación oclusal con composite",
        odontogramEntries: [
          {
            tooth: 14,
            surface: "OCLUSAL",
            state: "PRESTACION_EXISTENTE",
          },
        ],
      },
    });
    assert.equal(attentionB.status, 201);

    // 1. El historial cronológico debe conservar las 3 atenciones (Test 5 + Atención A + Atención B)
    const historyRes = await api(`/clinical/patients/${patientA.id}/history`, {
      token: tokenDentist,
    });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.data.length, 3);

    // 2. El odontograma consolidado debe mostrar solo 2 entradas vigentes: pieza 14 (PRESTACION_EXISTENTE) y pieza 46 (AUSENTE_EXTRACCION)
    const currentRes = await api(
      `/clinical/patients/${patientA.id}/odontogram/current`,
      { token: tokenDentist },
    );
    assert.equal(currentRes.status, 200);
    assert.equal(currentRes.data.patientId, patientA.id);
    assert.equal(currentRes.data.totalPermanentTeeth, 32);
    assert.equal(currentRes.data.existingTeethCount, 31);
    assert.equal(currentRes.data.entries.length, 2);

    const entry14 = currentRes.data.entries.find(
      (e) => e.tooth === 14 && e.surface === "OCLUSAL",
    );
    assert.ok(entry14);
    assert.equal(entry14.state, "PRESTACION_EXISTENTE");
    assert.equal(entry14.isRectified, false);

    const entry46 = currentRes.data.entries.find(
      (e) => e.tooth === 46 && e.surface === "OCLUSAL",
    );
    assert.ok(entry46);
    assert.equal(entry46.state, "AUSENTE_EXTRACCION");
    assert.equal(entry46.isRectified, true);
    assert.equal(entry46.audits.length, 1);
  });
});