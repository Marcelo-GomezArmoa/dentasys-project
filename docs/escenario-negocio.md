# Validación del Modelo de Datos: Escenario Complejo

En respuesta a los requerimientos de arquitectura y dominio, se validó el diseño relacional (Prisma + PostgreSQL) y la capa de servicios ejecutando un escenario de estrés sobre las reglas de negocio principales.

---

## Escenario Solicitado

1. Superposición horaria de turnos y gestión de sobreturnos.
2. Atenciones sucesivas sobre una misma pieza dental y consolidación del estado vigente.
3. Corrección posterior de una atención con trazabilidad legal.
4. Intento de acceso clínico desde un rol no autorizado bajo política de acceso clínico institucional.

---

## Resolución basada en la Arquitectura Implementada

### 1. Intento de superposición de turnos y soporte de sobreturnos
* **Situación:** Recepción intenta agendar un turno en el *Sillón Principal 1* con la *Dra. González* el día 20/09 de 10:00 a 10:30, existiendo ya otro turno activo que se solapa parcial o totalmente en esa franja horaria.
* **Resolución:** En lugar de depender únicamente de una restricción rígida de igualdad exacta, `appointment.service.ts` ejecuta una verificación cruzada por solapamiento de intervalos (`startTime < end && endTime > start`) sobre dos ejes independientes (`chairId` y `professionalId`), ignorando turnos en estado `CANCELADO` o `AUSENTE`.
  * Si `isOverbooking` es `false` (turno regular), la operación es rechazada con **`409 Conflict`**, discriminando si el conflicto ocurre en el sillón, en el profesional o en ambos.
  * Si `isOverbooking` es `true` (urgencia autorizada en recepción), el sistema permite el registro diferenciado sin cancelar ni sobrescribir el turno preexistente.

### 2. Atenciones sucesivas sobre una misma pieza dental y odontograma actual
* **Situación:** Un paciente ingresa con una caries en la pieza `14` (superficie `OCLUSAL`) y meses después requiere una restauración definitiva en la misma pieza, además de contar con extracciones previas.
* **Resolución:** El modelo preserva la línea temporal sin destruir eventos previos. En la primera consulta (Atención A), se crea una `ClinicalAttention` con un registro `OdontogramEntry` en estado `PRESTACION_REQUERIDA`. En la segunda consulta (Atención B), se genera una **nueva** `ClinicalAttention` con su correspondiente `OdontogramEntry` en estado `PRESTACION_EXISTENTE`.
  * La evolución cronológica completa se consulta mediante `GET /api/clinical/patients/:patientId/history`.
  * El estado vigente consolidado se obtiene mediante `GET /api/clinical/patients/:patientId/odontogram/current`, el cual reduce las entradas cronológicas por par `(tooth, surface)` conservando el último estado registrado y computa automáticamente `existingTeethCount` descontando de las `32` piezas permanentes FDI aquellas en estado `AUSENTE_EXTRACCION`.

### 3. Corrección clínica auditable (Sin sobrescritura silenciosa)
* **Situación:** El odontólogo comete un error de carga inicial y registra una extracción (`AUSENTE_EXTRACCION`) en la pieza `47`, cuando en realidad correspondía a la pieza `46`.
* **Resolución:** La API no expone operaciones de borrado sobre entradas clínicas. Al invocar `POST /api/clinical/odontogram/:entryId/audit`, el servicio `auditOdontogramEntry` exige un motivo obligatorio (`reason`, retornando `400 Bad Request` si falta) y ejecuta una **transacción atómica (`prisma.$transaction` con aislamiento `Serializable`)** que:
  1. Inserta un registro inmutable en `OdontogramAudit` capturando el actor (`userId`), la marca temporal (`createdAt`), el estado previo (`previousTooth: 47`, `previousSurface`, `previousState`), el nuevo estado (`newTooth: 46`, `newSurface`, `newState`) y la justificación clínica (`reason`).
  2. Actualiza la entrada vigente en `OdontogramEntry` para reflejar el estado consolidado correcto en el odontograma actual.

### 4. Acceso denegado por Principio de Mínimo Privilegio (RBAC / PoLP)
* **Situación:** Un usuario autenticado con rol `ADMIN` o `RECEPTION` intenta consultar o modificar el historial clínico o el odontograma actual mediante los endpoints `/api/clinical/*`.
* **Resolución:** El middleware `authenticateToken` valida la firma del token JWT e inyecta el perfil del usuario (`id`, `email`, `role`). A continuación, el guard `requireRole([Role.DENTIST])` verifica que únicamente los profesionales odontólogos habilitados de la clínica puedan operar sobre el módulo clínico bajo una **política de acceso clínico institucional compartido** (cualquier odontólogo activo con rol `DENTIST` puede consultar y evolucionar el legajo clínico del paciente atendido en la institución, asegurando continuidad asistencial y cobertura entre profesionales), rechazando las peticiones de `ADMIN` o `RECEPTION` con **`403 Forbidden`** en resguardo de la confidencialidad asistencial prevista en la Ley Nacional 26.529 de Derechos del Paciente.