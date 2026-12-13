# Backlog Funcional y Requerimientos — DentaSys MVP

> **Alcance del documento:** Especificación funcional y trazabilidad entre las historias de usuario del MVP y la implementación efectiva en el backend (`backend/prisma/schema.prisma`, `backend/src/services/*` y `backend/src/routes/*`). Las funcionalidades fuera del recorte de esta entrega se explicitan como evolución futura.

---

## EP1: Identidad y Seguridad

| ID | Historia de Usuario | Criterios de Aceptación y Cobertura Implementada | Estado |
| :--- | :--- | :--- | :--- |
| **HU-1.1** | **Como** usuario del sistema,<br>**quiero** identificarme con mis credenciales,<br>**para** acceder según mi perfil. | **CA1:** La entidad `User` almacena `email` único y credenciales cifradas con `bcryptjs` (`passwordHash`).<br>**CA2:** El endpoint `POST /api/auth/login` valida el estado activo (`isActive`) y emite un token JWT firmado con `JWT_SECRET` obligatorio por entorno (`8h` de vigencia). | Implementado |
| **HU-1.2** | **Como** responsable de la clínica,<br>**quiero** que el acceso a las funciones dependa del rol,<br>**para** limitar cada operación a usuarios autorizados. | **CA1:** Se implementa el enum `Role` (`ADMIN`, `RECEPTION`, `DENTIST`) bajo el Principio de Mínimo Privilegio (PoLP).<br>**CA2:** El middleware `authenticateToken` + `requireRole(...)` restringe las rutas clínicas a usuarios con rol `DENTIST` bajo una política de acceso clínico institucional compartido entre los odontólogos de la clínica (permitiendo continuidad de atención y coberturas), asigna bajas/reactivaciones y gestión de sillones a `RECEPTION`, y otorga consulta supervisora de lectura general a `ADMIN`. | Implementado |

---

## EP2: Gestión de Pacientes

| ID | Historia de Usuario | Criterios de Aceptación y Cobertura Implementada | Estado |
| :--- | :--- | :--- | :--- |
| **HU-2.1** | **Como** recepcionista,<br>**quiero** registrar un paciente,<br>**para** incorporarlo a la clínica. | **CA1:** `POST /api/patients` valida DNI, nombre, apellido y teléfono obligatorios.<br>**CA2:** El atributo `dni` es único en base de datos, rechazando duplicados con `409 Conflict` e informando si corresponde a un paciente activo o dado de baja. | Implementado |
| **HU-2.2** | **Como** recepcionista,<br>**quiero** consultar y actualizar los datos de un paciente,<br>**para** mantener vigente su información de contacto. | **CA1:** `GET /api/patients` permite filtrado parcial insensible a mayúsculas por DNI, nombre o apellido (`?search=`).<br>**CA2:** `PATCH /api/patients/:id` actualiza datos filiatorios preservando el historial clínico y de turnos, bloqueando modificaciones sobre pacientes inactivos. | Implementado |
| **HU-2.3** | **Como** recepcionista,<br>**quiero** dar de baja o reactivar a un paciente sin perder su historial,<br>**para** gestionar el archivo pasivo de forma reversible. | **CA1:** El modelo `Patient` incorpora el atributo `isActive` (`Boolean @default(true)`).<br>**CA2:** `DELETE /api/patients/:id` ejecuta baja lógica (`isActive: false`) y `PATCH /api/patients/:id/reactivate` restaura el estado activo (`isActive: true`), conservando intactos todos los turnos y atenciones históricas. | Implementado |

---

## EP3: Gestión de Agenda, Sillones y Turnos

| ID | Historia de Usuario | Criterios de Aceptación y Cobertura Implementada | Estado |
| :--- | :--- | :--- | :--- |
| **HU-3.1** | **Como** recepcionista,<br>**quiero** consultar los turnos filtrados por fecha, profesional o sillón,<br>**para** organizar la agenda diaria de la clínica. | **CA1:** `GET /api/appointments` soporta filtros combinables por `date` (`YYYY-MM-DD`), `professionalId`, `chairId`, `patientId` y `status`.<br>**CA2:** Se exponen los catálogos operativos de sillones activos (`GET /api/chairs`, con alta y habilitación por `RECEPTION`) y odontólogos activos (`GET /api/users/dentists`). | Implementado |
| **HU-3.2** | **Como** recepcionista,<br>**quiero** reservar un turno evitando superposiciones,<br>**para** garantizar exclusividad horaria de sillón y profesional. | **CA1:** `POST /api/appointments` valida existencia y estado activo de paciente, odontólogo (`Role.DENTIST`) y sillón, además de `startTime < endTime`.<br>**CA2:** Dentro de una transacción con aislamiento `Serializable`, verifica solapamiento de intervalos (`startTime < end && endTime > start`) de forma independiente por `chairId` y `professionalId`, retornando `409 Conflict` discriminado salvo que se marque explícitamente como sobreturno (`isOverbooking: true`). | Implementado |
| **HU-3.3** | **Como** recepcionista u odontólogo,<br>**quiero** actualizar el estado o reprogramar un turno,<br>**para** reflejar la atención, inasistencia, cancelación o cambio de horario. | **CA1:** `PATCH /api/appointments/:id/status` implementa la máquina de estados `PROGRAMADO` → `ATENDIDO` \| `CANCELADO` \| `AUSENTE`, impidiendo modificar turnos ya cerrados como `ATENDIDO` o `CANCELADO`.<br>**CA2:** `PATCH /api/appointments/:id/reschedule` permite mover fecha, franja horaria, sillón o profesional bajo las mismas garantías transaccionales de no superposición. | Implementado |

---

## EP4: Historial Clínico y Odontograma FDI

| ID | Historia de Usuario | Criterios de Aceptación y Cobertura Implementada | Estado |
| :--- | :--- | :--- | :--- |
| **HU-4.1** | **Como** odontólogo,<br>**quiero** registrar una atención y sus hallazgos en el odontograma,<br>**para** mantener la evolución clínica del paciente. | **CA1:** `POST /api/clinical/attentions` (acceso clínico institucional `DENTIST`) crea de forma atómica la `ClinicalAttention` y sus `OdontogramEntry` asociadas.<br>**CA2:** Se validan estrictamente las 32 piezas permanentes FDI (`11`–`48`), las 6 superficies (`OCLUSAL`, `MESIAL`, `DISTAL`, `VESTIBULAR`, `PALATINA`, `COMPLETA`) y los 8 estados clínicos cerrados (`OdontogramState`). | Implementado |
| **HU-4.2** | **Como** odontólogo,<br>**quiero** rectificar un registro del odontograma dejando trazabilidad legal,<br>**para** corregir errores de carga sin sobrescritura silenciosa. | **CA1:** `POST /api/clinical/odontogram/:entryId/audit` exige una justificación clínica obligatoria (`reason`, rechazando vacíos con `400 Bad Request`).<br>**CA2:** Dentro de una transacción `Serializable`, captura en `OdontogramAudit` el snapshot completo anterior y posterior (`previousTooth`/`newTooth`, `previousSurface`/`newSurface`, `previousState`/`newState`), el usuario responsable y la marca temporal antes de actualizar `OdontogramEntry`. | Implementado |
| **HU-4.3** | **Como** odontólogo,<br>**quiero** consultar tanto la evolución odontológica completa como el odontograma actual consolidado de un paciente,<br>**para** revisar sus antecedentes clínicos, auditorías previas y estado bucal vigente. | **CA1:** `GET /api/clinical/patients/:patientId/history` reconstruye cronológicamente todas las atenciones del paciente junto con el profesional actuante, el detalle de piezas/superficies/estados y el historial completo de rectificaciones (`audits`).<br>**CA2:** `GET /api/clinical/patients/:patientId/odontogram/current` consolida el último estado vigente por par `(tooth, surface)` y calcula automáticamente `existingTeethCount` descontando de las 32 piezas permanentes aquellas registradas como `AUSENTE_EXTRACCION`. | Implementado |

---

## Garantías de Dominio Implementadas y Alcance Futuro

1. **Concurrencia transaccional en agenda y clínica:** La exclusión de solapamientos horarios y la integridad de las rectificaciones del odontograma se garantizan mediante transacciones `Serializable` en Prisma/PostgreSQL (capturando conflictos de serialización `P2034` como `409 Conflict`), complementadas por índices compuestos en `Appointment` (`[date, professionalId]`, `[date, chairId]`, `[patientId, date]`).
2. **Evolución futura (fuera del alcance del MVP):**
   * **Cuenta corriente y facturación por obra social:** Aranceles, coseguros y liquidaciones contables.
   * **Adjuntos legales digitalizados:** Carga de consentimientos informados y declaraciones juradas firmadas, incorporando firma electrónica verificable o respaldo digitalizado al legajo.
   * **Notificaciones automáticas:** Recordatorios de turnos por WhatsApp o correo electrónico 24 h antes de la cita.
   * **Dentición temporaria:** Extensión del catálogo FDI a piezas deciduas (`51`–`85`) para odontopediatría.