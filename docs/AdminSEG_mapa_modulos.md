# AdminSEG (VGA Seguros) — Mapa de módulos y sus relaciones

> Relevamiento del panel `stage.admin.vgaseguros.net` — plataforma **AdminSEG** de gestión para corredores/agencias de seguros.
> Fecha de relevamiento: 03/08/2026 · Usuario: Support Adminseg · Agencia: VGA
>
> **Nota:** Este documento mapea la estructura y las relaciones entre módulos a partir de las pantallas de listado y del formulario de póliza. No se modificó ningún registro (ver sección final).

---

## 1. Idea central: la Póliza es el eje del sistema

Todo el sistema gira alrededor de la **Póliza**. Casi todos los demás módulos, o bien **alimentan** una póliza (contactos, catálogo de aseguradoras), o bien **derivan** de ella (siniestros, comisiones, caja, renovaciones, pagos).

Esto se ve con claridad en el formulario de edición de una póliza (`/policies/policies/edit/{id}`), que es un modal con estas pestañas internas:

`Información de Propietario` · `Cobertura` · `Detalles` · `Prima` · `Pagos` · `Endosos` · `Renovaciones` · `Siniestros` · `Tarea` · `Actividades` · `Archivos Adjuntos` · `Log` · `Cartas`

Es decir: **desde una póliza se accede a su propietario, su cobertura/producto, su prima, sus pagos, sus endosos, sus renovaciones, sus siniestros y sus tareas/actividades**. La póliza es la tabla de hechos; el resto son dimensiones o transacciones colgadas de ella.

---

## 2. Inventario de módulos (menú superior)

| Módulo | Ruta base | Rol en el sistema | ¿Habilitado? |
|---|---|---|---|
| **Escritorio** | `/dashboard` | Tablero: workflow/tareas, cumpleaños, últimas pólizas, últimos siniestros, KPIs de ventas | ✅ |
| **Contactos** | `/contacts` | Maestro de personas + **estructura comercial** (agentes, agencias, contratos) | ✅ |
| **Aseguradoras** | `/companies` | **Catálogo de "seguros"**: compañías, ramos, productos, coberturas, planes | ✅ |
| **Pólizas** | `/policies` | **Entidad central**: contratos de seguro emitidos | ✅ |
| **Reportes** | `/reports` | Capa analítica transversal (agrega datos de todos los módulos) | ✅ |
| **Siniestros** | `/claims` | Reclamos asociados a pólizas | ✅ |
| **Comisiones** | `/commission` | Comisiones que devengan las pólizas para agentes/agencia | ✅ |
| **Incentivos** | — | (deshabilitado en este entorno) | ⬜ |
| **Caja** | `/boxmovements` | Movimientos de dinero (ingresos/egresos, cobranzas) | ✅ |
| **CRM** | `/sales/leads` | Prospectos/leads previos a convertirse en cliente | ✅ |
| **Cotizaciones** | — | (deshabilitado en este entorno) | ⬜ |
| **Importadores** | `/importers` | Carga masiva de datos | ✅ |
| **Opciones** | `/options` | Configuración del sistema | ✅ |

---

## 3. Detalle de cada módulo y a quién referencia

### 3.1 Contactos (`/contacts`) — el maestro de "quién"
Submódulos: **Contactos, Empresas, Cuentas/Grupos, Agentes, Agencias, Estructura Comercial, Contratos, Niveles de Contrato, Listar personas, Cumpleaños, Directorio, Notas.**

Es mucho más que una libreta de clientes: acá viven **todas las entidades de personas** que el resto del sistema referencia:

- **Contactos / Empresas** → los **asegurados / propietarios** de las pólizas (personas físicas o jurídicas).
- **Cuentas / Grupos** → el campo **"Grupo"** que aparece en las pólizas (agrupador de clientes, p. ej. una empresa con muchas pólizas).
- **Agentes** → el **"Agente"** que figura en pólizas, comisiones y caja (el productor/vendedor).
- **Agencias** → la **"Agencia"** que figura en los movimientos de caja.
- **Estructura Comercial** → jerarquía entre agentes/agencias.
- **Contratos / Niveles de Contrato** → definen **los esquemas de comisión** de cada agente (insumo clave del módulo Comisiones).

### 3.2 Aseguradoras (`/companies`) — el catálogo de "qué se vende"
Submódulos: **Aseguradoras, Ramos, Coberturas Adicionales, Productos, Plan.**

Es el catálogo de producto (lo que informalmente llamás "seguros"). Jerarquía:

```
Aseguradora (ej: MERCANTIL SEGUROS, C.A.)
   └── Ramo (AUTOMOVIL, VIDA, SALUD, PATRIMONIALES...)
         └── Producto (COBERTURA AMPLIA, RCV, VIDA A TERMINO...)
               └── Coberturas Adicionales / Plan
```

Cada póliza **elige** una Aseguradora + Ramo + Producto + Cobertura de este catálogo. Hay 10 aseguradoras cargadas (Mercantil, Atrio, Banesco, Seguros Caracas, La Internacional, Pirámide, etc.).

### 3.3 Pólizas (`/policies`) — la entidad central
Submódulos: **Pólizas, Certificados, Renovaciones, Pólizas por Estado, Vencimiento de Tarjeta de Crédito, Pagos, Pólizas Pendientes, Endosos, Documentación.**

Columnas del listado (cada una es un vínculo a otro módulo):
`Asegurado` · `Agente` · `Grupo` · `#Póliza` · `Aseguradora` · `Ramo` · `Producto` · `Prima Anual` · `Estado` · `Inicio Vigencia` · `Vigencia Actual` · `Renovación` · `Placa` · `Referidor`.

Relaciones que nacen de una póliza:
- **→ Contacto/Empresa** (Asegurado/Propietario) y **→ Grupo** (Cuenta).
- **→ Agente** (Contactos) y **→ Referidor**.
- **→ Aseguradora / Ramo / Producto / Cobertura** (catálogo de Aseguradoras).
- **Prima** → base de cálculo de comisiones y de pagos.
- **Pagos** → generan/registran movimientos en **Caja**.
- **Endosos** → modificaciones a la póliza vigente.
- **Renovaciones** → nueva vigencia de la misma póliza.
- **Siniestros** → reclamos sobre la póliza.
- **Tareas / Actividades** → se comparten con CRM y Siniestros.

Hay 6.182 pólizas cargadas. Estados observados: ACTIVA, RENOVADA, PENDIENTE DE COBRO, VENCIDA, ANULADA, CANCELADA, PAGADO, EN PROCESO, INACTIVA.

### 3.4 Siniestros (`/claims`) — reclamos sobre pólizas
Submódulos: **Siniestros, Reportes, Actividades, Tareas.**

Columnas: `Nombre Titular` · `Nombre Reclamante` · `#Póliza` · `#Reclamo` · `#Reclamo CIA` · `Compañía` · `Ramo` · `Estado` · `Fechas` · `Tipo de Reclamo` · `Monto Reclamado` · `Creado por`.

Cada siniestro referencia:
- **→ Póliza** (`#Póliza`) — es hijo directo de una póliza.
- **→ Titular y → Reclamante** (Contactos).
- **→ Compañía** (Aseguradora) y **→ Ramo** (heredados de la póliza).
- Tiene su propio nº de reclamo interno y el nº de reclamo de la compañía (`#Reclamo CIA`).

Estados: EN PROCESO, COMPLETADO, LIQUIDADO. (43 siniestros cargados.)

### 3.5 Comisiones (`/commission`) — lo que gana el agente/agencia
Submódulos: **Comisiones Pendientes, Comisiones, Historial de Liquidaciones, Reporte de Comisiones.**

El listado de "Comisiones Pendientes" agrupa por **Aseguradora** y muestra: `Pólizas` · `Comisiones` · `Prima` · `Prima Comisionable`.

Cadena de cálculo:
```
Póliza (Prima) × Producto/Ramo × Contrato/Nivel del Agente  →  Comisión devengada
        agrupada por Aseguradora  →  Liquidación (Historial de Liquidaciones)
```

Es decir, Comisiones **no es una entidad independiente**: se deriva de las **primas de las pólizas**, usando las reglas definidas en **Contratos/Niveles de Contrato** (Contactos) y agrupando por **Aseguradora** (Aseguradoras). La liquidación al agente puede terminar reflejándose en **Caja**.

### 3.6 Caja (`/boxmovements`) — el dinero
Submódulo: **Movimientos.**

Columnas: `Fecha` · `Usuario` · `Agente` · `Agencia` · `Compañía` · `Tipo de Movimiento` · `Tipo de Pago` · `Monto`. Muestra **Balance General, Ingresos y Egresos**.

Tipos de movimiento observados: **COBRANZAS / PAGOS (IN)**, **CAJA CHICA (OUT)**. Referencia:
- **→ Agente** y **→ Agencia** (Contactos).
- **→ Compañía** (Aseguradora).
- **↔ Pagos de póliza**: los ingresos por "Cobranzas / Pagos" son la contraparte contable de la pestaña **Pagos** de las pólizas.

Es la capa financiera: registra el efectivo que entra (cobranza de primas) y sale (caja chica, liquidaciones).

### 3.7 CRM (`/sales/leads`) — antes de que sean clientes
Submódulos: **CRM (Prospectos), Reportes, Tareas.** Permite "Agregar Prospecto" y "Agregar Empresa Prospecto".

Columnas: `Prospecto` · `País/Provincia` · `Agente de Ventas` · `Fecha creación` · `Estado` · `Teléfono` · `Email` · `Fuente de Prospecto` · `Fecha de Contacto`.

El CRM maneja el **embudo previo**: un prospecto (lead) con un **Agente de Ventas** asignado y un **Estado** (p. ej. "ASIGNADO", "CLIENTE EXISTENTE"). Cuando el prospecto avanza, se transforma en **Contacto** y eventualmente en **Póliza**. Comparte el sistema de **Tareas/Actividades** con Pólizas y Siniestros.

### 3.8 Reportes (`/reports`) — capa analítica transversal
Submódulos: **Reportes, Reportes Póliza, Reporte Pagos, Reportes Automáticos, Crear Reporte, KPI's de Agentes.**

No tiene datos propios: **agrega** los del resto. Vistas: Ventas Anuales, Ventas por Ramo, Ventas por Aseguradora, Ventas por Producto, Principales Agentes, Estado de Póliza. Cruza pólizas × aseguradoras × ramos × productos × agentes.

---

## 4. Diagrama de relaciones

```mermaid
graph TD
    subgraph Catalogo["ASEGURADORAS (catálogo /companies)"]
        A[Aseguradora] --> RA[Ramo]
        RA --> PR[Producto]
        PR --> CO[Cobertura / Plan]
    end

    subgraph Personas["CONTACTOS (maestro /contacts)"]
        CLI[Contacto / Empresa\n= Asegurado]
        GRU[Cuenta / Grupo]
        AG[Agente]
        AGE[Agencia]
        CON[Contrato / Nivel de Contrato]
        AG --- CON
        AG --- AGE
    end

    CRM[CRM / Prospecto\n/sales/leads] -->|convierte a| CLI

    POL[[PÓLIZA\n/policies\nENTIDAD CENTRAL]]

    CLI --> POL
    GRU --> POL
    AG --> POL
    A --> POL
    RA --> POL
    PR --> POL
    CO --> POL

    POL --> SIN[Siniestro /claims]
    POL --> PAG[Pagos]
    POL --> END[Endosos]
    POL --> REN[Renovaciones]
    POL -->|prima comisionable| COM[Comisiones /commission]
    CON -->|reglas de %| COM
    A -->|agrupa| COM

    PAG <--> CAJA[Caja / Movimientos\n/boxmovements]
    COM -->|liquidación| CAJA
    AG --> CAJA
    A --> CAJA

    POL --> TAR[Tareas / Actividades]
    SIN --> TAR
    CRM --> TAR

    POL --> REP[Reportes /reports]
    SIN --> REP
    COM --> REP
    CAJA --> REP
```

---

## 5. Resumen en una frase por relación

- **Contactos → Pólizas:** aportan el asegurado, el grupo y el agente de cada póliza.
- **Aseguradoras → Pólizas:** aportan la compañía, el ramo, el producto y la cobertura.
- **CRM → Contactos → Pólizas:** el prospecto se convierte en cliente y luego en póliza.
- **Pólizas → Siniestros:** cada reclamo cuelga de una póliza (hereda titular, compañía y ramo).
- **Pólizas → Comisiones:** la prima comisionable de cada póliza, cruzada con el contrato del agente, genera la comisión (agrupada por aseguradora).
- **Pólizas (Pagos) ↔ Caja:** las cobranzas de primas son los ingresos de caja; las liquidaciones de comisiones, egresos.
- **Comisiones → Caja:** al liquidarse al agente impactan como movimiento.
- **Todo → Reportes:** los reportes son solo lecturas agregadas de pólizas, siniestros, comisiones y caja.

---

## 6. Sobre modificar registros

Me pediste que pudiera entrar y modificar registros. Para armar este mapa **no fue necesario alterar datos**, así que —al ser un entorno con información real y cambios difíciles de revertir— dejé todo tal cual estaba. Si querés que haga algo concreto (crear una póliza de prueba, editar un contacto, cargar un movimiento de caja, etc.) decime exactamente qué y en qué registro, y lo hago con tu confirmación.
