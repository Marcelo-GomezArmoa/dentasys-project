# Contrato de API para Frontend — DentaSys MVP

* **Base URL Local:** `http://localhost:3000/api`
* **Autenticación:** Todas las rutas (excepto `/health` y `/auth/login`) requieren el header:
  `Authorization: Bearer <token>`
* **Roles válidos:** `"ADMIN" | "DENTIST" | "RECEPTION"`

---

## 1. Catálogos Cerrados (Enums y Validaciones)

Usar exactamente estos valores en los `<select>` y formularios del frontend:

* **Piezas Dentales FDI (`tooth` - Number):**
  `11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48`
* **Superficies (`surface` - String):**
  `"OCLUSAL" | "MESIAL" | "DISTAL" | "VESTIBULAR" | "PALATINA" | "COMPLETA"`
* **Estados del Odontograma (`state` - String):**
  `"SANO" | "PRESTACION_EXISTENTE" | "PRESTACION_REQUERIDA" | "AUSENTE_EXTRACCION" | "PROTESIS_FIJA" | "PROTESIS_REMOVIBLE" | "CORONA" | "IMPLANTE"`
* **Estados del Turno (`status` - String):**
  `"PROGRAMADO" | "ATENDIDO" | "CANCELADO" | "AUSENTE"`

*(Convención visual en pantalla: Rojo para `PRESTACION_EXISTENTE`, Azul para `PRESTACION_REQUERIDA`, Cruz `X` para `AUSENTE_EXTRACCION`, Sigla `I` para `IMPLANTE`, Círculo `O` para `CORONA`, Rectángulo para `PROTESIS_FIJA`, Doble línea para `PROTESIS_REMOVIBLE`).*

---

## 2. Salud y Autenticación

### `GET /health` (Público)
* **Response `200 OK`:**
  ```json
  { "status": "ok", "service": "DentaSys API" }
  ```

### `POST /auth/login` (Público)
* **Request Body:**
  ```json
  {
    "email": "reception@dentasys.com",
    "password": "admin123"
  }
  ```
* **Response `200 OK`:**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "cuid",
      "email": "reception@dentasys.com",
      "firstName": "Lucas",
      "lastName": "Recepcionista",
      "role": "RECEPTION"
    }
  }
  ```

---

## 3. Endpoints de Pacientes (`/patients`)

### `GET /patients` (Roles: `ADMIN`, `RECEPTION`, `DENTIST`)
* **Query opcional:** `?search=35123` (filtra pacientes activos por DNI, nombre o apellido).
* **Response `200 OK`:**
  ```json
  [
    {
      "id": "cuid",
      "dni": "35123456",
      "firstName": "Carlos",
      "lastName": "Pérez",
      "phone": "3515551234",
      "isActive": true,
      "createdAt": "2026-12-08T00:00:00.000Z",
      "updatedAt": "2026-12-08T00:00:00.000Z"
    }
  ]
  ```

### `GET /patients/:id` (Roles: `ADMIN`, `RECEPTION`, `DENTIST`)
* **Response `200 OK`:** Objeto paciente (`404` si no existe).

### `POST /patients` (Roles: `RECEPTION`, `DENTIST`)
* **Request Body:**
  ```json
  {
    "dni": "35123456",
    "firstName": "Carlos",
    "lastName": "Pérez",
    "phone": "3515551234"
  }
  ```
* **Response `201 Created`:** Objeto paciente creado (`409` si el DNI ya existe, ya sea activo o dado de baja).

### `PATCH /patients/:id` (Roles: `RECEPTION`, `DENTIST`)
* **Request Body (campos opcionales):**
  ```json
  {
    "dni": "35123456",
    "firstName": "Carlos",
    "lastName": "Pérez",
    "phone": "3515559999"
  }
  ```
* **Response `200 OK`:** Objeto paciente actualizado (`400` si está dado de baja, `409` si el nuevo DNI pertenece a otro paciente).

### `DELETE /patients/:id` (Exclusivo Rol: `RECEPTION`)
* Realiza una **baja lógica** (`isActive: false`) preservando turnos e historial clínico.
* **Response `200 OK`:** Objeto paciente con `isActive: false`.

### `PATCH /patients/:id/reactivate` (Exclusivo Rol: `RECEPTION`)
* Reactiva un paciente dado de baja previamente (`isActive: true`).
* **Request Body:** Vacío (`{}`).
* **Response `200 OK`:** Objeto paciente con `isActive: true` (`400` si ya se encuentra activo, `404` si no existe).

---

## 4. Catálogos Operativos: Sillones y Profesionales

### `GET /chairs` (Roles: `ADMIN`, `RECEPTION`, `DENTIST`)
* **Response `200 OK`:** Lista de sillones activos ordenados alfabéticamente.
  ```json
  [
    { "id": "cuid", "name": "Sillón Principal 1", "isActive": true }
  ]
  ```

### `POST /chairs` (Exclusivo Rol: `RECEPTION`)
* **Request Body:**
  ```json
  { "name": "Sillón Ortodoncia 3" }
  ```
* **Response `201 Created`:** Sillón creado (`409` si el nombre ya existe).

### `PATCH /chairs/:id/status` (Exclusivo Rol: `RECEPTION`)
* **Request Body:**
  ```json
  { "isActive": false }
  ```
* **Response `200 OK`:** Sillón actualizado.

### `GET /users/dentists` (Roles: `ADMIN`, `RECEPTION`, `DENTIST`)
* **Response `200 OK`:** Lista de odontólogos activos (`role === "DENTIST" && isActive === true`) para poblar selectores de agenda.
  ```json
  [
    {
      "id": "cuid",
      "firstName": "Dra. María",
      "lastName": "González",
      "email": "dentist@dentasys.com"
    }
  ]
  ```

---

## 5. Endpoints de Agenda y Turnos (`/appointments`)

### `GET /appointments` (Roles: `ADMIN`, `RECEPTION`, `DENTIST`)
* **Queries opcionales:** `?date=YYYY-MM-DD`, `?professionalId=`, `?patientId=`, `?chairId=`, `?status=`
* **Response `200 OK`:**
  ```json
  [
    {
      "id": "cuid",
      "patientId": "cuid",
      "professionalId": "cuid",
      "chairId": "cuid",
      "date": "2026-12-10T00:00:00.000Z",
      "startTime": "1970-01-01T10:00:00.000Z",
      "endTime": "1970-01-01T10:30:00.000Z",
      "status": "PROGRAMADO",
      "isOverbooking": false,
      "patient": { "id": "cuid", "firstName": "Carlos", "lastName": "Pérez", "dni": "35123456", "phone": "3515551234" },
      "professional": { "id": "cuid", "firstName": "Dra. María", "lastName": "González" },
      "chair": { "id": "cuid", "name": "Sillón Principal 1" }
    }
  ]
  ```

### `POST /appointments` (Roles: `RECEPTION`, `DENTIST`)
* **Request Body:**
  ```json
  {
    "patientId": "cuid",
    "professionalId": "cuid",
    "chairId": "cuid",
    "date": "2026-12-10",
    "startTime": "2026-12-10T10:00:00-03:00",
    "endTime": "2026-12-10T10:30:00-03:00",
    "isOverbooking": false
  }
  ```
* **Responses:** `201 Created` | `400 Bad Request` (datos/horarios inválidos o entidad inactiva) | `409 Conflict` (solapamiento de sillón, profesional o ambos cuando `isOverbooking` es `false`).

### `PATCH /appointments/:id/status` (Roles: `RECEPTION`, `DENTIST`)
* **Transiciones válidas desde `PROGRAMADO` o `AUSENTE`:** `"PROGRAMADO" | "ATENDIDO" | "CANCELADO" | "AUSENTE"` (no permite cambios si ya figura como `ATENDIDO` o `CANCELADO`).
* **Request Body:**
  ```json
  { "status": "ATENDIDO" }
  ```
* **Response `200 OK`:** Turno actualizado.

### `PATCH /appointments/:id/reschedule` (Roles: `RECEPTION`, `DENTIST`)
* Reprograma fecha, franja horaria y opcionalmente sillón o profesional de un turno existente (vuelve su estado a `PROGRAMADO` si figuraba como `AUSENTE`).
* **Request Body (`chairId` y `professionalId` son opcionales):**
  ```json
  {
    "date": "2026-12-12",
    "startTime": "2026-12-12T11:00:00-03:00",
    "endTime": "2026-12-12T11:30:00-03:00",
    "chairId": "cuid",
    "professionalId": "cuid"
  }
  ```
* **Responses:** `200 OK` (turno reprogramado) | `400 Bad Request` (datos/horarios inválidos, paciente inactivo o turno ya `ATENDIDO` / `CANCELADO`) | `404 Not Found` | `409 Conflict` (solapamiento horario o conflicto de concurrencia).

---

## 6. Endpoints Clínicos y Odontograma (`/clinical` — Política de Acceso Institucional Rol: `DENTIST`)

> Todos los odontólogos activos (`Role.DENTIST`) comparten acceso clínico institucional sobre el legajo odontológico de la clínica para garantizar continuidad asistencial y cobertura entre profesionales. Los roles `ADMIN` y `RECEPTION` reciben `403 Forbidden`.

### `POST /clinical/attentions`
* **Request Body:**
  ```json
  {
    "patientId": "cuid",
    "diagnosis": "Caries oclusal profunda",
    "treatment": "Restauración con resina compuesta",
    "notes": "Sin complicaciones",
    "odontogramEntries": [
      {
        "tooth": 46,
        "surface": "OCLUSAL",
        "state": "PRESTACION_EXISTENTE"
      }
    ]
  }
  ```
* **Response `201 Created`:** Objeto atención clínica con `professional` y su arreglo `odontogram` creado.

### `POST /clinical/odontogram/:entryId/audit`
* **Request Body:** (`reason` obligatorio; se puede rectificar `tooth`, `surface` y/o `state`)
  ```json
  {
    "tooth": 46,
    "surface": "OCLUSAL",
    "state": "AUSENTE_EXTRACCION",
    "reason": "Error de carga inicial: correspondía pieza 46 y no 47"
  }
  ```
* **Response `200 OK`:** `{ "updated": { ... }, "audit": { ... } }`.

### `GET /clinical/patients/:patientId/history`
* **Response `200 OK`:** Lista de atenciones ordenadas de más reciente a más antigua, incluyendo `professional`, `odontogram[]` y dentro de cada entrada su historial `audits[]`.

### `GET /clinical/patients/:patientId/odontogram/current`
* **Response `200 OK`:** Proyección consolidada del odontograma actual del paciente (reduciendo el historial por par único `tooth` + `surface` con el último estado vigente) y cálculo automático de dientes existentes (`32` piezas permanentes FDI menos las piezas registradas en estado `AUSENTE_EXTRACCION`).
  ```json
  {
    "patientId": "cuid",
    "totalPermanentTeeth": 32,
    "existingTeethCount": 31,
    "entries": [
      {
        "id": "cuid",
        "attentionId": "cuid",
        "attendedAt": "2026-12-10T14:00:00.000Z",
        "professional": { "firstName": "Dra. María", "lastName": "González" },
        "tooth": 46,
        "surface": "OCLUSAL",
        "state": "AUSENTE_EXTRACCION",
        "recordedAt": "2026-12-10T14:00:00.000Z",
        "isRectified": true,
        "audits": [
          {
            "id": "cuid",
            "previousTooth": 47,
            "newTooth": 46,
            "previousSurface": "OCLUSAL",
            "newSurface": "OCLUSAL",
            "previousState": "PRESTACION_EXISTENTE",
            "newState": "AUSENTE_EXTRACCION",
            "reason": "Error de carga inicial: correspondía pieza 46 y no 47",
            "createdAt": "2026-12-10T14:05:00.000Z",
            "user": { "firstName": "Dra. María", "lastName": "González" }
          }
        ]
      }
    ]
  }
  ```