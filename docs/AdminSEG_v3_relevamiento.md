# AdminSEG v3: estructura relevada

Relevamiento de **solo lectura** de menús, columnas y campos. Es un sistema en producción:
acá no se guardan credenciales ni datos de personas. Complementa `AdminSEG_mapa_modulos.md`.

> Al abrir "Editar nivel de contrato" la pantalla dispara sola un
> `POST /contacts/agreement-commissions/generate`. No navegar sin bloquear escrituras.

## Dónde mirar
| Sistema | Para qué | Estado |
|---|---|---|
| `admin.woaglobal.com` | AdminSEG v3, base de este relevamiento | Relevado, sólo lectura |
| `globalfinancialgroup.net` (panel de admin) | Otra instalación de referencia para consultar | Sin relevar. Falta confirmar la URL exacta |
| `stage.admin.vgaseguros.net` | Origen de `AdminSEG_mapa_modulos.md` | Relevado |

**Antes de entrar a cualquiera:** tratarlo como producción, bloquear toda escritura, no copiar datos
de personas y no anotar claves acá. Mejor con un usuario de sólo lectura.

## Pólizas
- **Pestañas:** Propietario, Cobertura, Detalles, Prima, Siniestros, Adjuntos, Tareas, Actividades, Log de usuario.
- **Secciones:** beneficiarios, dependientes, coberturas, exclusiones, condición especial, requisitos (fecha, observación, completo), desglose de prima, transferencia, cambios de agente.
- **Prima:** frecuencia, forma de pago, cuotas, moneda y cotización, prima anual, anterior, inicial y objetivo, **prima comisionable** (campo propio, obligatorio).
- **Comisión:** se puede deshabilitar por póliza, con fechas desde/hasta.
- **Agente:** hasta 7 niveles de estructura de ventas.
- **Otros:** motivo de cancelación, fecha de cancelación, póliza madre, titular secundario.

## Submódulos de pólizas
- **Pagos:** póliza, agente, asegurado, compañía, tipo, valor, asunto, período, vencimiento, fecha de pago, cartera, estado.
- **Renovaciones:** filtro por año, mes, ramo, compañía, producto, agente, estado, cartera. Bandeja con un botón **Renovar** por fila (`/policies/policies/renewal/{id}`). **No visitarlo:** es un GET que podría renovar la póliza real.
- **Estados de póliza:** activa, cancelada, vencida, en gracia, caduca, pendiente de activación, de información, de pago, de renovación, evaluación de riesgo.
- **Tipo de negocio:** nuevo, renovación, transferencia interna, transferencia externa, orden de trabajo.
- **Categoría:** individual, grupo de afinidad, corporativo madre, miembros corporativos, modular.
- **Endosos:** descripción, tipo, asunto, tipo de pago, vigencia, período, valor.
- **Cambios de agente:** agente anterior y nuevo, inicio y fin de comisión, años de comisión, aprobación, estado.
- **Pendientes, por estado, vencimiento de tarjetas, Data Feed** (importación: archivo, altas, modificaciones).

## Comisiones
- **Pendientes:** por compañía, con pólizas, comisiones, prima y prima comisionable.
- **Comisiones, historial de liquidaciones.**
- **Override:** contrato entre agente facilitador y receptor, con agente de referencia, origen de prima y nivel.

## Siniestros
- Un siniestro tiene **varios trámites**: tipo, fecha de vigencia, de informe, prometida y de cierre, moneda, tipo de pago, y totales reclamado, deducible, aprobado y no aprobado.
- **Facturas** con número y fecha de pago, y lista de requisitos completos o no.
- Copia de la póliza: suma asegurada, dos deducibles, jefe y equipo de ventas.

## Contactos
- **Grupos:** nombre, titular y cantidad de miembros.
- **Contrato:** agente/agencia, país, compañía, estado, número, pagador, **agente padre**, cartera, vigencia, cancelación.
- **Niveles de contrato:** nombre, compañía y productos.
- **Estructura de ventas:** sale del agente padre del contrato, no de una tabla propia.
- **Ficha:** personal, comercial, pólizas, pagos, tarjeta, tareas, actividades, log, notas, datos de facturación.
- **Cumpleaños, directorio, notas** (asunto, contacto, descripción, usuario, fecha).

## Tareas y actividades
- **Tarea:** título, descripción, prioridad, tipo, estado, creada por, asignada a, inicio, vencimiento, frecuencia, enviar mail, completada. Calendario y reportes.
- **Actividad:** persona, asunto, descripción, estado, usuario, fecha. En pólizas, siniestros, ventas y atención al cliente.

## Otros
- **CRM:** prospecto persona o empresa. **Atención al cliente:** renovaciones, actividades, siniestros.
- **Reportes automáticos:** título, fecha desde, frecuencia. **Creador de reportes.**
- **Opciones:** usuarios, roles, permisos, jerarquía, agencia principal, actividad de usuarios, catálogos.

## Sin confirmar
- Qué hereda exactamente una póliza al renovarse. En nuestro sistema: todo menos los endosos, con las cuotas sin cobrar.
- Alta de prospecto: el formulario no cargó.
- Si la comisión se devenga al emitir la póliza o al cobrar cada pago.

---

# Plan de trabajo

Leer esto para saber por dónde seguir. Marcar cada ítem recién cuando tenga test y esté subido.

## Reglas
- La póliza es el eje: lo que se pueda derivar de ella no se carga a mano.
- Todo movimiento automático guarda de dónde salió (cuota, liquidación) y se puede revertir.
- Lo ya liquidado no cambia: primero se anula la liquidación.
- Cada cambio va con test: `npm run test:e2e` (server) y `npm run e2e` (client). Usan `POLICY_SYNC_TEST`.

## Fase 1: circuito del dinero (hecha)
- [x] Prima comisionable en la póliza (si está vacía, vale la prima neta).
- [x] Cuota pagada → ingreso en Caja.
- [x] Cuota pagada → comisión, con el % de la póliza si se cargó uno (acuerdo puntual) y, si no, el del contrato del agente (producto > ramo > general).
- [x] Liquidación → egreso en Caja.
- [x] Moneda en Caja y Comisiones: no se liquidan pesos y dólares juntos.
- [x] Anular pago o liquidación → se revierte.
- [x] Opción en Configuración: devengar al cobrar (por defecto) o al emitir.

## Fase 2: ciclo de la póliza
- [x] Botón "Renovar": copia la póliza, enlaza la anterior y la marca renovada.
- [x] Empresas como asegurado (tipo Persona o Empresa en el alta de cliente; después no cambia).
- [x] Prospecto → cliente (persona o empresa): se carga sin cliente y se convierte desde Ventas.
- [x] Pantallas propias de Pagos (cobrar y anular), Renovaciones y Pendientes.
- [x] Pantalla Por estado, y estados que faltan (en gracia, caduca, pendiente de pago). Se asignan a mano: no cambian solos.
- [x] Siniestros con varios trámites, deducibles, facturas y requisitos. Los importes van en la moneda de la póliza y el total del siniestro es la suma de los trámites.
- [x] Motivo y fecha de cancelación: anula las cuotas impagas que vencen después. Suspensión de comisión por fechas.

## Fase 3: estructura de ventas
- [x] Agente padre en el contrato y jerarquía de hasta 7 niveles, por aseguradora. Pantalla en Contactos → Estructura de ventas.
- [x] Override: comisión del superior sobre lo que vende su equipo. **Se suma** a la del vendedor; el % va en el contrato del que vende.
- [x] Cambio de agente con historial y fecha desde la que comisiona el nuevo. Sin aprobación previa, que AdminSEG sí tiene.

## Fase 4: trabajo diario
- [ ] Tareas (responsable, prioridad, vencimiento, calendario) en pólizas, siniestros y CRM.
- [ ] Actividades, notas y archivos adjuntos (necesita Cloudinary u otro almacenamiento).
- [ ] Cumpleaños y directorio.

## Fase 5: administración
- [x] Roles y permisos: Administrador, Administrativo y Agente, con pantalla de Usuarios. La tabla de permisos está en `server/src/auth/access.ts`; lo que un agente no tiene listado, no lo puede usar. El registro público queda pendiente de aprobación.
- [ ] Registro de actividad de usuarios, y que cada uno cambie su propia contraseña.
- [ ] Que un superior vea las pólizas de su equipo (hoy cada agente ve sólo las suyas).
- [ ] Importador de archivos.
- [ ] Reportes automáticos y creador de reportes (necesita envío de mails).
- [ ] Vencimiento de tarjetas: guardar sólo últimos 4 dígitos y vencimiento, nunca el número completo.
