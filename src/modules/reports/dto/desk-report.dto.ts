/**
 * Contrato de respuesta de `GET /api/reports/desk`.
 *
 * El Escritorio responde "¿qué hago ahora?" y "¿cómo viene la operación?".
 * Ningún texto de interfaz viaja acá: sólo claves e identificadores, y el
 * cliente resuelve las etiquetas por i18n.
 *
 * Regla transversal: **la cartera es multimoneda** (ARS y USD conviven). Todo
 * monto viaja desglosado por código de moneda y todo ranking ordena por una
 * medida libre de moneda — sumar ARS con USD produce un número que parece
 * plausible y no significa nada.
 */

/** Nivel de urgencia. Determina color y orden de lectura en el cliente. */
export type DeskUrgency = 'danger' | 'warning' | 'normal' | 'muted';

/** Montos por código de moneda. Ej: `{ ARS: 18868740, USD: 27619.46 }`. */
export type AmountsByCurrency = Record<string, number>;

/* ── Prioridad ───────────────────────────────────────────────────────────── */

/** Una fila de "requiere atención". */
export interface DeskAttentionItem {
  key:
    | 'POLICIES_EXPIRING'
    | 'PAYMENTS_UNCONFIRMED'
    | 'RENEWALS_PENDING'
    | 'CLAIMS_OPEN';
  count: number;
  urgency: DeskUrgency;
  /** Ruta del módulo que resuelve la tarea. */
  route: string;
  /** Query params que dejan el listado ya filtrado. */
  queryParams: Record<string, string>;
}

/* ── Operación ───────────────────────────────────────────────────────────── */

/** Una póliza próxima a vencer. */
export interface DeskExpiringPolicy {
  policyNumber: string;
  clientName: string;
  insurerName: string;
  validityEnd: string;
  /** Días hasta el vencimiento. Negativo si ya venció. */
  daysLeft: number;
}

/** Una cuota vencida sin cobrar. */
export interface DeskOverdueInstallment {
  policyNumber: string;
  clientName: string;
  installmentNumber: number;
  dueDate: string;
  amount: number;
  currency: string;
  /** Días desde el vencimiento. */
  daysOverdue: number;
}

/** Tipo de evento del feed de actividad. */
export type DeskActivityType = 'POLICY_ISSUED' | 'CLAIM_FILED' | 'CASH_MOVEMENT';

/**
 * Un evento reciente.
 *
 * Se arma sobre **fechas de negocio** (emisión, denuncia, movimiento), no
 * sobre `created_at`: los timestamps de auditoría son todos del día de la
 * carga inicial y `created_by_name` está vacío, así que un feed por auditoría
 * sería una pared de entradas idénticas.
 */
export interface DeskActivityEvent {
  type: DeskActivityType;
  date: string;
  /** Identificador del registro: número de póliza, de siniestro, de movimiento. */
  reference: string;
  /** Contraparte: cliente, denunciante, aseguradora. */
  subject: string;
  amount: number | null;
  currency: string | null;
  route: string;
  /**
   * Filtro que aisla **este** registro en el listado de destino.
   *
   * El feed nombra un registro concreto, así que el link tiene que abrirlo y
   * no el módulo entero. Las claves son las de los filtros que el listado ya
   * declara (`policyNumber`, `claimNumber`, `movementCode`).
   */
  queryParams: Record<string, string>;
}

/* ── Negocio ─────────────────────────────────────────────────────────────── */

/** Una fila de ranking (aseguradora, ramo o agente). */
export interface DeskRankItem {
  name: string;
  policies: number;
  amountsByCurrency: AmountsByCurrency;
  /**
   * Variación porcentual de la **cantidad** contra el período anterior: es la
   * única medida comparable sin tipo de cambio. `null` si no hay base.
   */
  trend: number | null;
}

/** Un punto de la serie mensual de emisión. */
export interface DeskTrendPoint {
  /** Mes en formato `YYYY-MM`. */
  month: string;
  policies: number;
  amountsByCurrency: AmountsByCurrency;
}

/** Comisiones agrupadas por estado. */
export interface DeskCommissionBucket {
  status: string;
  count: number;
  amountsByCurrency: AmountsByCurrency;
}

/** Una etapa del embudo comercial. */
export interface DeskPipelineStage {
  stage: string;
  count: number;
  estimatedValue: number;
}

/** Siniestros por estado. */
export interface DeskClaimBucket {
  status: string;
  count: number;
}

/* ── Respuesta ───────────────────────────────────────────────────────────── */

export interface DeskReportResponse {
  status: 'ok';
  /** Fecha de corte, ISO. El cliente la formatea según su locale. */
  generatedAt: string;

  attention: DeskAttentionItem[];

  expiringPolicies: DeskExpiringPolicy[];
  overdueInstallments: DeskOverdueInstallment[];
  recentActivity: DeskActivityEvent[];

  topInsurers: DeskRankItem[];
  topBranches: DeskRankItem[];
  topAgents: DeskRankItem[];
  salesTrend: DeskTrendPoint[];
  commissions: DeskCommissionBucket[];
  pipeline: DeskPipelineStage[];
  claims: DeskClaimBucket[];

  /** Ventanas usadas, para que el cliente muestre el contexto real. */
  windows: {
    expiringDays: number;
    /**
     * Ventana del **listado** "vencen pronto", más ancha que la de la alerta:
     * la fila de prioridad avisa a 7 días y la lista muestra 30. Son dos
     * números distintos y el link de cada bloque tiene que usar el suyo.
     */
    expiringListDays: number;
    renewalDays: number;
    rankingDays: number;
    trendMonths: number;
  };
}
