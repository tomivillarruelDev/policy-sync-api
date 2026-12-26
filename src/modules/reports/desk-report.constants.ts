/**
 * Umbrales y vocabularios del Escritorio.
 *
 * Viven acá y no incrustados en las queries para que el negocio pueda
 * moverlos sin tocar la lógica de consulta.
 */
export const DESK_THRESHOLDS = {
  /** Ventana de "pólizas por vencer", en días. */
  EXPIRING_WINDOW_DAYS: 7,
  /** Ventana del listado de vencimientos próximos, en días. */
  EXPIRING_LIST_DAYS: 30,
  /** Ventana de "renovaciones sin gestionar", en días hacia adelante. */
  RENEWAL_WINDOW_DAYS: 30,
  /** Período de comparación de los rankings, en días. */
  RANKING_PERIOD_DAYS: 90,
  /** Meses de la serie de emisión. */
  TREND_MONTHS: 12,
  /** Filas por ranking. */
  RANKING_SIZE: 5,
  /** Filas por listado operativo (vencimientos, cuotas). */
  LIST_SIZE: 6,
  /** Eventos del feed de actividad. */
  ACTIVITY_SIZE: 8,
} as const;

/**
 * Slugs de `policy_status` verificados contra la base viva.
 *
 * El enum `PolicyStatus` de TypeScript sólo declara
 * QUOTED/PENDING/ACTIVE/CANCELLED/EXPIRED, pero la tabla `policy_status`
 * también tiene RENEWED y NON_RENEWED. Manda el dato, no el enum.
 */
export const POLICY_STATUS_SLUG = {
  ACTIVE: 'ACTIVE',
} as const;

/**
 * Estados de cuota verificados contra la base viva: PAID, PENDING, OVERDUE,
 * CANCELLED. La entidad `PolicyInstallment` sólo declara el default 'PENDING'.
 */
export const UNSETTLED_INSTALLMENT_STATUSES = ['PENDING', 'OVERDUE'] as const;

/**
 * SQL reutilizable para resolver el nombre de un cliente.
 *
 * Un `Client` es una persona física o una jurídica, nunca ambas, y el nombre
 * vive en la tabla correspondiente. Se repite en varias consultas, así que se
 * centraliza para que no se desincronicen entre sí.
 */
export const CLIENT_NAME_SQL =
  "COALESCE(client_person.first_name || ' ' || client_person.last_name, client_org.organization_name)";
