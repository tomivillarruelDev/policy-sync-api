/**
 * Estados de un siniestro.
 *
 * AdminSEG_mapa_modulos.md (seccion 3.4) los relevo como
 * "EN PROCESO, COMPLETADO, LIQUIDADO", pero eso es lo que se **muestra**.
 * Lo que se **guarda** son estos codigos neutros: el dato no queda atado a un
 * idioma y el texto sale de i18n (IN_PROGRESS, COMPLETED, SETTLED), que en
 * castellano rinde exactamente En Proceso / Completado / Liquidado.
 *
 * Equivalencia aplicada sobre el vocabulario anterior:
 *   PENDING, IN_REVIEW   -> IN_PROGRESS  (el reclamo se esta gestionando)
 *   APPROVED, REJECTED   -> COMPLETED    (hay resolucion, falta el pago)
 *   PAID                 -> SETTLED      (se pago al asegurado)
 */
export enum ClaimStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  SETTLED = 'SETTLED',
}

/** Equivalencia legacy -> estado actual. La usa la migracion y tambien el
 *  service, para que un cliente viejo que mande el valor antiguo no rompa. */
export const CLAIM_STATUS_LEGACY_MAP: Record<string, ClaimStatus> = {
  PENDING: ClaimStatus.IN_PROGRESS,
  IN_REVIEW: ClaimStatus.IN_PROGRESS,
  'EN PROCESO': ClaimStatus.IN_PROGRESS,
  APPROVED: ClaimStatus.COMPLETED,
  REJECTED: ClaimStatus.COMPLETED,
  COMPLETADO: ClaimStatus.COMPLETED,
  PAID: ClaimStatus.SETTLED,
  LIQUIDADO: ClaimStatus.SETTLED,
};

/** Normaliza cualquier estado entrante al vocabulario actual. */
export function normalizeClaimStatus(status?: string | null): ClaimStatus | undefined {
  if (!status) return undefined;
  const upper = status.trim().toUpperCase();
  if (Object.values(ClaimStatus).includes(upper as ClaimStatus)) return upper as ClaimStatus;
  return CLAIM_STATUS_LEGACY_MAP[upper];
}
