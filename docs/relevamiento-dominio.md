# Relevamiento de Dominio: Clínico y Administrativo

Este documento consolida la validación empírica realizada en un consultorio odontológico real en funcionamiento (Córdoba, Argentina), integrando la perspectiva clínica profesional, la operatoria administrativa de recepción y el análisis de los formularios físicos oficiales vigentes.

---

## 1. Metodología y Fuentes Primarias

* **Entrevista Clínica:** Dra. Crosa (Odontóloga en ejercicio) — Modalidad presencial en consultorio, enfocada en historia clínica, nomenclatura odontológica, convenciones gráficas del odontograma y trazabilidad legal.
* **Entrevista Administrativa:** Ana (Recepcionista / Secretaria de consultorio) — Modalidad presencial en mostrador, enfocada en gestión de agenda multi-profesional, asignación de sillones/consultorios, identificación de pacientes, sobreturnos y comunicación.
* **Análisis Documental:** Revisión de los formularios físicos oficiales utilizados en la práctica diaria y auditados por obras sociales y el Colegio Odontológico (`docs/assets/historia-clinica-general.pdf`):
  1. *Historia Clínica General* (Declaración Jurada de antecedentes médicos y subsección de anamnesis odontológica).
  2. *Examen Bucodental*, Odontograma FDI y Consentimiento Informado.
  3. *Planilla de Evolución Cronológica y Cuenta Corriente*.

---

## 2. Relevamiento Clínico (Dra. Crosa)

### 2.1. Valor Legal del Odontograma y Trazabilidad
* **Hallazgo:** El odontograma constituye un registro clínico con **valor legal y forense** (utilizado incluso como medio de identificación ante siniestros). Debe reflejar con exactitud tanto el estado vigente de la boca del paciente como el respaldo histórico de intervenciones previas.
* **Regla derivada para DentaSys:** Se descarta la sobrescritura silenciosa de datos. Toda rectificación sobre un registro del odontograma se ejecuta bajo un esquema de **corrección auditada y trazable** (`OdontogramAudit`), exigiendo una justificación clínica obligatoria (`reason`) dentro de una transacción atómica que preserva pieza, superficie y estado anterior y posterior.

### 2.2. Granularidad Anatómica: Piezas y Caras Dentales
* **Hallazgo:** Registrar prestaciones únicamente a nivel de pieza dental resulta clínicamente insuficiente. Es indispensable discriminar cada una de las **5 superficies dentales** para documentar caries y restauraciones con precisión.
* **Regla derivada para DentaSys:** Se eliminan los valores arbitrarios mediante catálogos cerrados:
  * **Piezas Dentales (`tooth`):** Nomenclatura internacional FDI de dos dígitos (`Int`), validada estrictamente en la capa de servicios contra el conjunto de **32 piezas permanentes** (`11`–`18`, `21`–`28`, `31`–`38`, `41`–`48`). La dentición temporaria (`51`–`85`) queda documentada fuera del alcance del MVP para futuras versiones de odontopediatría.
  * **Superficies (`ToothSurface` - Enum Prisma):** `OCLUSAL` (o Incisal), `MESIAL`, `DISTAL`, `VESTIBULAR`, `PALATINA` (o Lingual) y `COMPLETA` (para prestaciones globales sobre la pieza).

### 2.3. Convención Visual, Colores y Siglas Oficiales
* **Hallazgo:** Tanto en la práctica clínica como en la auditoría de obras sociales rige una codificación visual estricta:
  * **Color Azul:** Prestaciones **requeridas / pendientes** o patologías activas detectadas (caries, restauraciones a efectuar).
  * **Color Rojo:** Prestaciones **existentes / ya realizadas** en boca.
  * **Retratamientos:** Cuando una pieza previamente restaurada (en rojo) presenta una nueva patología o requiere recambio, se demarca el contorno o superficie afectada en azul.
  * **Símbolos y siglas normalizadas:**
    * **Cruz (`X`):** Diente ausente o con indicación de extracción.
    * **Rectángulo:** Prótesis fija.
    * **Doble línea / rectángulo paralelo:** Prótesis removible.
    * **Círculo (`O`):** Corona.
    * **Sigla `I`:** Implante dental.
* **Regla derivada para DentaSys:** Se define el catálogo cerrado `OdontogramState` (`SANO`, `PRESTACION_EXISTENTE`, `PRESTACION_REQUERIDA`, `AUSENTE_EXTRACCION`, `PROTESIS_FIJA`, `PROTESIS_REMOVIBLE`, `CORONA`, `IMPLANTE`) y se computa automáticamente el indicador clínico de **cantidad de dientes existentes** exigido en la ficha oficial (`32` piezas permanentes menos aquellas registradas en estado `AUSENTE_EXTRACCION`).

### 2.4. Estado Vigente vs. Historial Evolutivo
* **Hallazgo:** Durante la consulta, la profesional necesita visualizar de inmediato el **odontograma consolidado al día de hoy**, pero requiere poder consultar el historial evolutivo (ej. estado bucal seis meses atrás). En soporte papel, cuando una ficha se satura o deteriora, se transcriben manualmente los estados vigentes (en rojo) a una hoja nueva y se envía la ficha anterior a un archivo pasivo.
* **Regla derivada para DentaSys:** El sistema expone una vista consolidada del estado actual por pieza/superficie (`GET /api/clinical/patients/:patientId/odontogram/current`) mientras preserva intacta la línea temporal de cada `ClinicalAttention` (`GET /api/clinical/patients/:patientId/history`).

---

## 3. Relevamiento Administrativo y Agenda (Recepción — Ana)

### 3.1. Estructura Modular de la Agenda (Slots de 30 Minutos)
* **Hallazgo:** La agenda física se organiza en módulos base ("renglones") de **30 minutos**:
  * **Consulta de control / limpieza / restauración simple:** 1 módulo (`30 min`).
  * **Turno largo / endodoncia (tratamiento de conducto) / prótesis:** 2 o 3 módulos (`60` a `90 min`) según la complejidad indicada por el odontólogo.
* **Regla derivada para DentaSys:** El modelo de turnos soporta intervalos horarios flexibles con validación estricta (`startTime < endTime`), permitiendo reservar bloques de 30, 60 o 90 minutos sin rigidez de grillas fijas de una hora.

### 3.2. Asignación Dinámica de Profesionales y Sillones
* **Hallazgo:** En el consultorio operan múltiples profesionales con esquemas mixtos (odontólogos generales de planta y especialistas visitantes como ortodoncia los martes o cirugía los jueves). Los sillones/consultorios **no son fijos por profesional**: pueden asignarse a un odontólogo durante toda la jornada o compartirse por franjas horarias (ej. un profesional atiende hasta las 13:00 y otro ocupa el mismo sillón por la tarde).
* **Regla derivada para DentaSys:** Se ratifica la validación transaccional de conflictos en dos ejes independientes: un turno no puede superponerse ni para el mismo **profesional** ni para el mismo **sillón**, garantizando integridad ante reservas concurrentes.

### 3.3. Manejo de Sobreturnos y Urgencias
* **Hallazgo:** Ante una urgencia con la agenda completa, recepción no elimina ni pisa turnos programados; registra un **sobreturno** al margen e informa al paciente que será atendido en un intervalo de espera.
* **Regla derivada para DentaSys:** Se incorpora el atributo booleano `isOverbooking` (sobreturno) en el modelo `Appointment` para distinguir turnos regulares (sujetos a exclusividad estricta de sillón/profesional) de urgencias autorizadas.

### 3.4. Identificación de Pacientes, Homónimos y Pre-Alta
* **Hallazgo:** El archivo físico ordenado alfabéticamente presenta fricciones severas: demoras en la búsqueda de apellidos compuestos (ej. búsqueda por primera o segunda inicial), riesgo de colisión entre homónimos (ej. *Cristina Pérez*) y turnos solicitados por terceros (ej. madres agendando hijos menores donde el teléfono de contacto pertenece al adulto responsable). Asimismo, cuando un paciente llama por primera vez, se registra una nota mínima con nombre, teléfono y marca de `"Primera vez"` para completar su ficha clínica al asistir.
* **Regla derivada para DentaSys:**
  * El **DNI** se establece como identificador unívoco de negocio para evitar duplicados por homonimia.
  * El buscador permite filtrado rápido por DNI o subcadena parcial de nombre/apellido.
  * Se soporta la baja lógica (`isActive = false`) para el pase a archivo pasivo sin pérdida histórica.

### 3.5. Evolución Diaria, Nomencladores y Recordatorios
* **Hallazgo:**
  * En la evolución diaria se combinan códigos de nomenclador de obra social (ej. `05.01`) con descripción clínica en texto libre.
  * Recepción invierte tiempo operativo diario enviando recordatorios manuales por WhatsApp un día antes de cada turno para confirmar asistencia y reducir el ausentismo.
* **Regla derivada para DentaSys:**
  * Se incorpora la máquina de estados del turno (`PROGRAMADO` $\rightarrow$ `ATENDIDO` | `CANCELADO` | `AUSENTE`).
  * Se documenta el envío automatizado de recordatorios y confirmación de turnos como mejora evolutiva prioritaria en el backlog.

---

## 4. Matriz de Trazabilidad: Realidad del Consultorio vs. DentaSys

| Dimensión | Evidencia Relevada en Consultorio | Impacto Técnico en DentaSys |
| :--- | :--- | :--- |
| **Piezas y Caras** | Nomenclatura FDI + 5 caras obligatorias (O, M, D, V, P/L). | Catálogo FDI permanente (32 piezas) validado en servicio + Enum `ToothSurface` en Prisma. |
| **Estados Clínicos** | Azul (pendiente), Rojo (realizado), `X` (extracción/ausente), `I` (implante), `O` (corona), prótesis fija/removible. | Enum cerrado `OdontogramState` + cálculo automático de piezas existentes (`32 - AUSENTE_EXTRACCION`). |
| **Valor Legal** | Documento legal; los errores no se borran sin dejar constancia. | `OdontogramAudit` atómico con `reason` obligatorio y snapshot antes/después (pieza, cara y estado). |
| **Agenda y Sillones** | Bloques de 30/60/90 min; sillones compartidos por horario entre profesionales. | Validación transaccional de solapamiento independiente por `professionalId` y `chairId`. |
| **Sobreturnos** | Urgencias anotadas al margen sin cancelar turnos existentes. | Flag `isOverbooking` en `Appointment`. |
| **Identificación** | Conflictos con apellidos compuestos y homónimos; archivo pasivo. | Búsqueda indexada por DNI y apellido parcial; baja lógica (`isActive`). |
| **Seguridad / Roles** | Recepción gestiona agenda/padrón; Odontólogos gestionan historia clínica de manera compartida. | Matriz RBAC estricta (`RECEPTION`, `DENTIST`, `ADMIN`) con acceso clínico institucional compartido entre `DENTIST`. |

---

## 5. Delimitación de Alcance: MVP vs. Backlog Evolutivo

A partir del contraste entre la operatoria relevada en el consultorio y la prioridad funcional definida para esta primera entrega, se delimita explícitamente qué procesos forman parte del núcleo transaccional del **MVP** y cuáles quedan planificados como iteraciones posteriores (**Backlog**):

| Dimensión Relevada | Alcance en el MVP Actual | Evolución Planificada (Backlog) | Justificación Técnica y de Negocio |
| :--- | :--- | :--- | :--- |
| **Documentos Legales Estáticos** *(Declaración Jurada y Consentimiento Informado)* | Se mantienen en soporte físico firmado de puño y letra por el paciente al ingreso como recorte operativo del MVP. | Módulo de digitalización y adjuntos en legajo (`PatientDocument` en PDF/JPG) + firma electrónica verificable y alertas médicas estructuradas en cabecera. | Conforme a la **Ley 26.529 (arts. 13 y 14)** y la **Ley 25.506 de Firma Digital**, la historia clínica y el consentimiento informado son legalmente admisibles en soporte electrónico siempre que se asegure autenticidad, integridad, inalterabilidad y conservación. La permanencia del soporte papel en esta etapa responde exclusivamente a una **decisión de alcance del MVP** para priorizar el núcleo clínico-operativo antes de integrar captura biométrica/firma digital o gestión documental. |
| **Cuenta Corriente y Caja** *(Columnas `DEBE`, `HABER`, `SALDO` y nomencladores)* | Fuera de alcance; el registro se centra en la evolución clínica y las prestaciones realizadas. | Módulo de facturación, aranceles por obra social/prepaga, coseguros y cuenta corriente del paciente. | Modelar pagos parciales, señas de prótesis/ortodoncia y liquidaciones por obra social introduce reglas contables complejas que exceden el núcleo clínico-operativo priorizado. |
| **Recordatorios de Turnos** *(Confirmación manual por WhatsApp)* | Gestión de estados del turno (`PROGRAMADO`, `ATENDIDO`, `CANCELADO`, `AUSENTE`) para seguimiento manual. | Envío automatizado de recordatorios y confirmación vía API de mensajería (WhatsApp / email) 24 h antes. | Requiere integración con proveedores externos y colas de mensajería asíncrona; se priorizó primero la integridad transaccional de la agenda y sillones. |
| **Dentición Temporaria** *(Odontopediatría — piezas `51`–`85`)* | Catálogo restringido a las 32 piezas permanentes (`11`–`48`). | Habilitación del esquema mixto/temporario según edad del paciente. | Cubre la casuística principal del consultorio relevado manteniendo estricto control de validación FDI en el MVP. |

---

## 6. Anexo Documental: Formulario Oficial Analizado

* **Anexo Único (`docs/assets/historia-clinica-general.pdf`):** Formulario físico oficial de consultorio compuesto por 3 páginas:
  * **Página 01:** *Historia Clínica General* (Declaración Jurada de antecedentes médicos, alergias y subsección de anamnesis odontológica).
  * **Página 02:** *Examen Bucodental*, Odontograma FDI (dentición permanente y temporaria), tabla de referencias gráficas (Rojo/Azul, `X`, prótesis, coronas) y Consentimiento Informado.
  * **Página 03:** *Planilla de Evolución Cronológica y Cuenta Corriente* (`FECHA`, `TRATAMIENTO REALIZADO`, `DEBE`, `HABER`, `SALDO`, `FIRMA`).