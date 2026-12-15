# DentaSys

## Sistema de Gestión Odontológica

**Proyecto Integrador Final — Tecnicatura Universitaria en Programación, UTN**

**Equipo:** Marcelo Gomez Armoa e Iván Nievas Zorn

---

## Descripción del Proyecto

DentaSys es un sistema de gestión integral para consultorios y clínicas odontológicas. Su objetivo es centralizar la información administrativa y clínica de la atención, agilizando el padrón de pacientes, la planificación de turnos multi-profesional por sillón y el seguimiento evolutivo mediante un odontograma digital con nomenclatura FDI.

El diseño prioriza la consistencia transaccional de los datos, la trazabilidad legal de las modificaciones clínicas (sin sobrescritura silenciosa) y la segregación de permisos según el **Principio de Mínimo Privilegio (PoLP)**.

---

## Tecnologías y Decisiones Arquitectónicas

| Área | Tecnología | Decisión de diseño |
| --- | --- | --- |
| Entorno de servidor | Node.js + Express | API RESTful modular y ligera para operaciones transaccionales del consultorio. |
| Lenguaje | TypeScript | Tipado estático estricto en contratos (DTOs), servicios y reglas de dominio. |
| Persistencia | PostgreSQL (Neon) | Base de datos relacional para garantizar integridad referencial y transacciones ACID. |
| Modelado de datos | Prisma ORM | Esquema declarativo, migraciones versionadas y consultas tipadas en tiempo de compilación. |
| Seguridad | JWT + bcryptjs + RBAC | Autenticación stateless y control de acceso granular por rol (`ADMIN`, `RECEPTION`, `DENTIST`). |
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS v4 | SPA responsiva desacoplada consumiendo la API REST mediante contratos tipados. |

Se adopta una **arquitectura N-Tier en capas** (`routes` → `controllers` → `services` → `prisma`), aislando las reglas de negocio (`DomainError`) y validaciones de dominio respecto de la capa de transporte HTTP.

---

## Estructura del Repositorio

```text
dentasys-project/
├── docs/
│   ├── assets/                   # Anexo documental oficial (historia-clinica-general.pdf)
│   ├── api-contract.md           # Contrato RESTful completo para integración frontend
│   ├── backlog-funcional.md      # Épicas, historias de usuario y criterios de aceptación
│   ├── escenario-negocio.md      # Validación de escenarios críticos y concurrencia
│   └── relevamiento-dominio.md   # Relevamiento clínico y administrativo en consultorio real
├── backend/                      # API RESTful operativa (Node.js + Express + TypeScript)
│   ├── prisma/
│   │   ├── migrations/           # Migraciones SQL versionadas (Prisma Migrate)
│   │   ├── schema.prisma         # Modelo relacional (User, Patient, Chair, Appointment, ClinicalAttention, Odontogram)
│   │   └── seed.ts               # Carga inicial idempotente de usuarios testigo, sillones y paciente de prueba
│   ├── src/
│   │   ├── config/               # Validación de variables de entorno obligatorias (JWT_SECRET, CORS_ORIGIN)
│   │   ├── controllers/          # Traducción HTTP (req/res) y manejo de códigos de estado
│   │   ├── services/             # Reglas de negocio, transacciones Serializable y validaciones de dominio
│   │   ├── routes/               # Enrutamiento modular y autorización por rol (requireRole)
│   │   ├── middlewares/          # Autenticación JWT y guardas RBAC
│   │   ├── lib/                  # Instancia singleton de Prisma Client
│   │   ├── types/                # DTOs, enums y validadores de nomenclatura FDI
│   │   ├── app.ts                # Configuración de Express, CORS y montaje de rutas
│   │   └── server.ts             # Punto de entrada del servidor HTTP
│   ├── tests/
│   │   └── domain.test.mjs       # Suite de integración y concurrencia sobre reglas críticas de dominio
│   ├── .env.example              # Plantilla de variables de entorno y guardas de seguridad
│   ├── tsconfig.json             # Configuración TypeScript del servidor
│   └── tsconfig.scripts.json     # Configuración TypeScript para scripts Prisma (seed)
├── frontend/                     # Cliente web SPA (React 19 + Vite + TypeScript + Tailwind CSS)
│   ├── public/                   # Recursos estáticos públicos (favicon, íconos) y fallback SPA (_redirects)
│   ├── src/
│   │   ├── api/                  # Cliente HTTP fetch con inyección JWT, manejo de errores y healthcheck
│   │   ├── assets/               # Recursos gráficos estáticos del cliente
│   │   ├── auth/                 # Contexto global de sesión, persistencia local y cierre ante 401/403
│   │   ├── pages/                # Vistas por rol (LoginPage, ReceptionPage, DentistPage, AdminPage)
│   │   ├── types/                # Tipos TypeScript y catálogos cerrados alineados con el contrato API
│   │   ├── App.tsx               # Shell de navegación condicionada por rol (PoLP)
│   │   ├── App.css               # Estilos auxiliares de interfaz
│   │   ├── index.css             # Configuración de estilos Tailwind CSS
│   │   └── main.tsx              # Punto de entrada de la aplicación React
│   ├── .env.example              # Plantilla de variable pública VITE_API_URL
│   ├── eslint.config.js          # Configuración de ESLint para TypeScript y React
│   ├── index.html                # Documento base HTML
│   ├── tsconfig.json             # Configuración raíz de TypeScript del cliente
│   ├── tsconfig.app.json         # Configuración TypeScript de la aplicación
│   ├── tsconfig.node.json        # Configuración TypeScript para herramientas de build (Vite)
│   ├── vercel.json               # Configuración de rewrites SPA para despliegue en Vercel
│   └── vite.config.ts            # Configuración de Vite y proxy local /api
└── README.md                     # Documentación general del proyecto
```

---

## Alcance Implementado

### Backend (API RESTful)

- **Autenticación y Seguridad (`HU-1.1`, `HU-1.2`):** Login con emisión de JWT (`POST /api/auth/login`, vigencia `8h`) y autorización por rol bajo Principio de Mínimo Privilegio (PoLP).
- **Padrón de Pacientes (`HU-2.1` a `HU-2.3`):** Alta con unicidad por DNI, búsqueda parcial por DNI/nombre/apellido, actualización de datos filiatorios y baja lógica (`isActive: false`) / reactivación preservando turnos e historial clínico.
- **Recursos Físicos y Profesionales:** Gestión de sillones activos (`GET/POST /api/chairs`, `PATCH /api/chairs/:id/status`) a cargo de recepción y catálogo operativo de odontólogos activos (`GET /api/users/dentists`).
- **Agenda de Turnos (`HU-3.1` a `HU-3.3`):** Consulta filtrada por fecha, profesional, sillón, paciente o estado; reserva con detección diferenciada de conflictos (`409 Conflict` por sillón, profesional o ambos) bajo transacciones `Serializable`, soporte de sobreturnos (`isOverbooking`), transiciones controladas de estado (`PROGRAMADO` → `ATENDIDO` | `CANCELADO` | `AUSENTE`) y reprogramación de turnos.
- **Historia Clínica y Odontograma FDI (`HU-4.1` a `HU-4.3`):** Registro transaccional de atenciones con piezas permanentes FDI (`11`–`48`) y 6 superficies anatómicas, corrección auditada atómica (`OdontogramAudit`) con justificación clínica obligatoria (`reason`), consulta cronológica (`/history`) y vista consolidada vigente (`/odontogram/current`) con cálculo automático de dientes existentes sobre 32 piezas permanentes.

### Frontend (SPA React)

- **Autenticación y Estado del Servidor (`LoginPage`):** Inicio de sesión con accesos rápidos de prueba, verificación automática de disponibilidad del backend (`/api/health`) con aviso de activación en frío y reintento manual.
- **Módulo de Recepción (`ReceptionPage` — Rol `RECEPTION`):** Alta y búsqueda de pacientes activos, baja lógica con reactivación rápida en sesión, creación de turnos con validación de solapamientos y soporte de sobreturnos, filtrado de agenda y actualización de estado de turnos.
- **Módulo Clínico y Odontograma (`DentistPage` — Rol `DENTIST`):** Selección de paciente, registro de atenciones clínicas con carga múltiple de piezas FDI/superficies/estados, visualización del odontograma actual consolidado con conteo de piezas existentes, historial cronológico y formulario de rectificación auditada con motivo obligatorio.
- **Módulo de Administración (`AdminPage` — Rol `ADMIN`):** Panel de supervisión de solo lectura con métricas generales, catálogo de odontólogos activos y sillones habilitados, consulta filtrada de agenda y buscador del padrón de pacientes activos.

---

## Frontend MVP y Despliegue

**Frontend desplegado:** [https://dentasys-project.vercel.app](https://dentasys-project.vercel.app)

### Desarrollo local

Con el backend iniciado en `http://localhost:3000`:

```bash
cd frontend
npm install
npm run dev
```

Por defecto, el frontend usa `/api` y el proxy de Vite lo envía al backend local. Para utilizar otro backend, copiar `frontend/.env.example` a `frontend/.env.local` y definir, por ejemplo:

```dotenv
VITE_API_URL=https://backend.example.com/api
```

Se admite también la URL sin `/api` ni barra final. La variable se incorpora durante la compilación, es pública y no debe contener secretos. Reiniciar Vite después de modificarla. El proxy solo funciona en el servidor de desarrollo: para un hosting estático configurar `VITE_API_URL` con la URL pública HTTPS del backend y volver a compilar.

### Despliegue en Vercel

1. Desplegar primero el backend en Render y verificar que `https://<backend>/api/health` responda correctamente.
2. Importar el repositorio en Vercel y configurar:
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Variable de entorno:** `VITE_API_URL=https://<backend>/api` (sin incluir endpoints individuales).
3. En el backend, incluir el origen exacto del frontend en `CORS_ORIGIN`, por ejemplo `https://dentasys-project.vercel.app`. Para varios orígenes, separarlos con comas, sin rutas ni barras finales. Incluir también los orígenes de preview que se necesiten y reiniciar o redesplegar el backend.
4. Desplegar el frontend. Si cambia `VITE_API_URL`, volver a desplegarlo: Vite la integra en el build. Comprobar login, acceso por rol y recarga de la página.

El frontend actualmente usa navegación por estado, no rutas de navegador. `frontend/vercel.json` proporciona fallback a `index.html` ante futuras rutas SPA (conservando además `frontend/public/_redirects` por compatibilidad con otros hostings estáticos).

---

## Puesta en Marcha del Backend

### Requisitos Previos
- Node.js (versión 20.x recomendada)
- npm (versión 10.x recomendada)

### Pasos de Ejecución

1. **Ingresar a la carpeta del backend:**
   ```bash
   cd backend
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno:**
   Crear el archivo `.env` a partir de la plantilla:
   ```bash
   cp .env.example .env
   ```
   *(Completar `DATABASE_URL` y `JWT_SECRET` con las credenciales de tu entorno PostgreSQL local o Neon).*

4. **Aplicar migraciones de base de datos:**
   ```bash
   npx prisma migrate deploy
   ```
   *(En desarrollo local con cambios en `schema.prisma`, utilizar `npx prisma migrate dev`).*

5. **Poblar datos iniciales (Seed):**
   ```bash
   npx prisma db seed
   ```
   Por defecto el script opera en modo seguro idempotente (`upsert`), verificando o creando los usuarios testigo, sillones y paciente inicial sin eliminar registros existentes. Para limpiar la base y regenerar los datos desde cero en un entorno no productivo, ejecutar explícitamente con `ALLOW_DESTRUCTIVE_SEED=true` (en PowerShell: `$env:ALLOW_DESTRUCTIVE_SEED="true"; npx prisma db seed`).

6. **Ejecutar pruebas automatizadas de integración y concurrencia (opcional):**
   ```bash
   # En PowerShell (requiere base local/de pruebas y confirmación explícita):
   $env:ALLOW_DESTRUCTIVE_TESTS="true"; npm test
   ```
   *(Nota: la suite limpia y recrea registros de prueba en base de datos y está bloqueada por defecto contra entornos productivos; volver a ejecutar `npx prisma db seed` tras correr los tests para restaurar los datos testigo originales).*

7. **Iniciar el servidor en modo desarrollo:**
   ```bash
   npm run dev
   ```
   El servidor quedará operativo en `http://localhost:3000` (verificable en `GET http://localhost:3000/api/health`).

---

## Usuarios Testigo y Matriz de Permisos (PoLP)

El script de `seed` carga automáticamente los siguientes perfiles para validar flujos de autorización:

| Rol | Correo Electrónico | Contraseña | Alcance de Permisos (PoLP) |
| --- | --- | --- | --- |
| Administrador (`ADMIN`) | `admin@dentasys.com` | `admin123` | Supervisión y consulta de lectura general (pacientes, turnos, sillones y profesionales) |
| Odontólogo (`DENTIST`) | `dentist@dentasys.com` | `admin123` | Acceso clínico institucional compartido (historia clínica, odontograma FDI y auditoría clínica sobre cualquier paciente de la clínica), gestión de turnos y alta/edición de pacientes |
| Recepción (`RECEPTION`) | `reception@dentasys.com` | `admin123` | Gestión completa de agenda/turnos, alta/edición/baja lógica/reactivación de pacientes y administración de sillones |

---

## Índice de Documentación

- [Contrato de API para Frontend](docs/api-contract.md) — endpoints, payloads, códigos HTTP y catálogos cerrados.
- [Relevamiento de Dominio](docs/relevamiento-dominio.md) — entrevistas en consultorio real y trazabilidad clínica/administrativa.
- [Arquitectura y Escenarios Complejos](docs/escenario-negocio.md) — validación de concurrencia, historial y seguridad RBAC.
- [Backlog Funcional e Historias de Usuario](docs/backlog-funcional.md) — requerimientos y criterios de aceptación.