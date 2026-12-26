import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Policy } from '../policy/entities/policy.entity';
import { PolicyInstallment } from '../policy/entities/policy-installment.entity';
import { Claim } from '../claims/entities/claim.entity';
import { CashFlow } from '../cash-flow/entities/cash-flow.entity';
import { ClaimStatus } from '../claims/enums/claim-status.enum';

import {
  CLIENT_NAME_SQL,
  DESK_THRESHOLDS,
  POLICY_STATUS_SLUG,
  UNSETTLED_INSTALLMENT_STATUSES,
} from './desk-report.constants';
import {
  DeskActivityEvent,
  DeskAttentionItem,
  DeskClaimBucket,
  DeskExpiringPolicy,
  DeskOverdueInstallment,
} from './dto/desk-report.dto';

/**
 * Lado operativo del Escritorio: lo que hay que hacer y lo que acaba de pasar.
 *
 * Separado del lado de negocio (`DeskBusinessQuery`) porque cambian por
 * motivos distintos: acá manda el flujo de trabajo del productor, allá manda
 * cómo se mide la cartera.
 */
@Injectable()
export class DeskOperationsQuery {
  constructor(
    @InjectRepository(Policy)
    private readonly policyRepo: Repository<Policy>,
    @InjectRepository(PolicyInstallment)
    private readonly installmentRepo: Repository<PolicyInstallment>,
    @InjectRepository(Claim)
    private readonly claimRepo: Repository<Claim>,
    @InjectRepository(CashFlow)
    private readonly cashFlowRepo: Repository<CashFlow>,
  ) {}

  /* ── Prioridad ─────────────────────────────────────────────────────────── */

  /** Las filas de "requiere atención", cada una con su ruta de resolución. */
  async getAttentionItems(): Promise<DeskAttentionItem[]> {
    const [expiring, unconfirmedPayments, pendingRenewals, openClaims] =
      await Promise.all([
        this.countExpiringPolicies(),
        this.countUnconfirmedPayments(),
        this.countPendingRenewals(),
        this.countOpenClaims(),
      ]);

    return [
      {
        key: 'POLICIES_EXPIRING',
        count: expiring,
        urgency: 'warning',
        route: '/dashboard/policies',
        queryParams: {
          expiringInDays: String(DESK_THRESHOLDS.EXPIRING_WINDOW_DAYS),
        },
      },
      {
        key: 'PAYMENTS_UNCONFIRMED',
        count: unconfirmedPayments,
        urgency: 'danger',
        /*
         * Las cuotas no tienen listado propio: viven adentro del formulario de
         * la póliza. Así que el link lleva al listado de Pólizas recortado a
         * las que tienen al menos una cuota impaga ya vencida — que es donde
         * se resuelve el pendiente. El número sigue siendo de cuotas, no de
         * pólizas: una póliza puede aportar varias.
         */
        route: '/dashboard/policies',
        queryParams: { overdueInstallments: '1' },
      },
      {
        key: 'RENEWALS_PENDING',
        count: pendingRenewals,
        urgency: 'normal',
        route: '/dashboard/policies',
        queryParams: {
          renewalInDays: String(DESK_THRESHOLDS.RENEWAL_WINDOW_DAYS),
        },
      },
      {
        key: 'CLAIMS_OPEN',
        count: openClaims,
        urgency: 'muted',
        route: '/dashboard/claims',
        queryParams: { status: ClaimStatus.IN_PROGRESS },
      },
    ];
  }

  /** Pólizas vigentes cuya validez termina dentro de la ventana. */
  private countExpiringPolicies(): Promise<number> {
    return this.policyRepo
      .createQueryBuilder('policy')
      .innerJoin('policy.policyStatus', 'status')
      .where('status.slug = :slug', { slug: POLICY_STATUS_SLUG.ACTIVE })
      .andWhere(
        `policy.validityEnd BETWEEN CURRENT_DATE AND CURRENT_DATE + :days * INTERVAL '1 day'`,
        { days: DESK_THRESHOLDS.EXPIRING_WINDOW_DAYS },
      )
      .getCount();
  }

  /** Cuotas ya vencidas que siguen sin cobrarse. */
  private countUnconfirmedPayments(): Promise<number> {
    return this.installmentRepo
      .createQueryBuilder('installment')
      .where('installment.status IN (:...statuses)', {
        statuses: [...UNSETTLED_INSTALLMENT_STATUSES],
      })
      .andWhere('installment.dueDate <= CURRENT_DATE')
      .getCount();
  }

  /**
   * Pólizas cuya renovación entra en ventana y que todavía no generaron una
   * póliza sucesora (nadie las apunta con `previous_policy_id`).
   */
  private countPendingRenewals(): Promise<number> {
    return this.policyRepo
      .createQueryBuilder('policy')
      .innerJoin('policy.policyStatus', 'status')
      .where('status.slug = :slug', { slug: POLICY_STATUS_SLUG.ACTIVE })
      .andWhere(
        `policy.renewalDate <= CURRENT_DATE + :days * INTERVAL '1 day'`,
        { days: DESK_THRESHOLDS.RENEWAL_WINDOW_DAYS },
      )
      .andWhere(
        `NOT EXISTS (
           SELECT 1 FROM policies successor
           WHERE successor.previous_policy_id = policy.id
         )`,
      )
      .getCount();
  }

  /**
   * Siniestros en gestión.
   *
   * Usa `ClaimStatus.IN_PROGRESS`. El vocabulario viejo
   * (PENDING / IN_REVIEW / APPROVED / REJECTED) ya no existe en la base.
   */
  private countOpenClaims(): Promise<number> {
    return this.claimRepo.count({ where: { status: ClaimStatus.IN_PROGRESS } });
  }

  /* ── Listados operativos ───────────────────────────────────────────────── */

  /** Próximos vencimientos, del más urgente al menos. */
  async getExpiringPolicies(): Promise<DeskExpiringPolicy[]> {
    const rows = await this.policyRepo
      .createQueryBuilder('policy')
      .innerJoin('policy.policyStatus', 'status')
      .innerJoin('policy.client', 'client')
      .leftJoin('client.realPerson', 'client_person')
      .leftJoin('client.legalPerson', 'client_org')
      .innerJoin('policy.insurer', 'insurer')
      .innerJoin('insurer.legalPerson', 'insurer_org')
      .select('policy.policyNumber', 'policyNumber')
      .addSelect(CLIENT_NAME_SQL, 'clientName')
      .addSelect('insurer_org.organizationName', 'insurerName')
      .addSelect('policy.validityEnd', 'validityEnd')
      .addSelect('policy.validityEnd - CURRENT_DATE', 'daysLeft')
      .where('status.slug = :slug', { slug: POLICY_STATUS_SLUG.ACTIVE })
      .andWhere(
        `policy.validityEnd BETWEEN CURRENT_DATE AND CURRENT_DATE + :days * INTERVAL '1 day'`,
        { days: DESK_THRESHOLDS.EXPIRING_LIST_DAYS },
      )
      .orderBy('policy.validityEnd', 'ASC')
      .limit(DESK_THRESHOLDS.LIST_SIZE)
      .getRawMany<{
        policyNumber: string;
        clientName: string;
        insurerName: string;
        validityEnd: Date;
        daysLeft: string;
      }>();

    return rows.map(row => ({
      policyNumber: row.policyNumber,
      clientName: row.clientName,
      insurerName: row.insurerName,
      validityEnd: this.toIsoDate(row.validityEnd),
      daysLeft: parseInt(row.daysLeft ?? '0', 10),
    }));
  }

  /** Cuotas vencidas sin cobrar, de la más vieja a la más nueva. */
  async getOverdueInstallments(): Promise<DeskOverdueInstallment[]> {
    const rows = await this.installmentRepo
      .createQueryBuilder('installment')
      .innerJoin('installment.policy', 'policy')
      .innerJoin('policy.client', 'client')
      .leftJoin('client.realPerson', 'client_person')
      .leftJoin('client.legalPerson', 'client_org')
      .select('policy.policyNumber', 'policyNumber')
      .addSelect(CLIENT_NAME_SQL, 'clientName')
      .addSelect('installment.installmentNumber', 'installmentNumber')
      .addSelect('installment.dueDate', 'dueDate')
      .addSelect('installment.amount', 'amount')
      .addSelect('policy.currency', 'currency')
      .addSelect('CURRENT_DATE - installment.dueDate', 'daysOverdue')
      .where('installment.status IN (:...statuses)', {
        statuses: [...UNSETTLED_INSTALLMENT_STATUSES],
      })
      .andWhere('installment.dueDate <= CURRENT_DATE')
      .orderBy('installment.dueDate', 'ASC')
      .limit(DESK_THRESHOLDS.LIST_SIZE)
      .getRawMany<{
        policyNumber: string;
        clientName: string;
        installmentNumber: number;
        dueDate: Date;
        amount: string;
        currency: string;
        daysOverdue: string;
      }>();

    return rows.map(row => ({
      policyNumber: row.policyNumber,
      clientName: row.clientName,
      installmentNumber: Number(row.installmentNumber),
      dueDate: this.toIsoDate(row.dueDate),
      amount: parseFloat(row.amount ?? '0'),
      currency: row.currency,
      daysOverdue: parseInt(row.daysOverdue ?? '0', 10),
    }));
  }

  /* ── Actividad ─────────────────────────────────────────────────────────── */

  /**
   * Feed de eventos recientes.
   *
   * Mezcla tres fuentes por **fecha de negocio** y se queda con las más
   * nuevas. No usa `created_at` a propósito: los timestamps de auditoría son
   * todos del día de la carga inicial, así que ordenar por ellos daría una
   * lista arbitraria con la misma fecha repetida.
   */
  async getRecentActivity(): Promise<DeskActivityEvent[]> {
    const [policies, claims, movements] = await Promise.all([
      this.getIssuedPolicyEvents(),
      this.getClaimEvents(),
      this.getCashMovementEvents(),
    ]);

    return [...policies, ...claims, ...movements]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, DESK_THRESHOLDS.ACTIVITY_SIZE);
  }

  private async getIssuedPolicyEvents(): Promise<DeskActivityEvent[]> {
    const rows = await this.policyRepo
      .createQueryBuilder('policy')
      .innerJoin('policy.client', 'client')
      .leftJoin('client.realPerson', 'client_person')
      .leftJoin('client.legalPerson', 'client_org')
      .select('policy.policyNumber', 'reference')
      .addSelect(CLIENT_NAME_SQL, 'subject')
      .addSelect('policy.issuedDate', 'date')
      .addSelect('policy.totalPremium', 'amount')
      .addSelect('policy.currency', 'currency')
      .where('policy.issuedDate IS NOT NULL')
      .andWhere('policy.issuedDate <= CURRENT_DATE')
      .orderBy('policy.issuedDate', 'DESC')
      .limit(DESK_THRESHOLDS.ACTIVITY_SIZE)
      .getRawMany<{
        reference: string;
        subject: string;
        date: Date;
        amount: string;
        currency: string;
      }>();

    return rows.map(row => ({
      type: 'POLICY_ISSUED' as const,
      date: this.toIsoDate(row.date),
      reference: row.reference,
      subject: row.subject,
      amount: parseFloat(row.amount ?? '0'),
      currency: row.currency,
      route: '/dashboard/policies',
      queryParams: { policyNumber: row.reference },
    }));
  }

  private async getClaimEvents(): Promise<DeskActivityEvent[]> {
    const rows = await this.claimRepo
      .createQueryBuilder('claim')
      .select('claim.claimNumber', 'reference')
      .addSelect('claim.clientName', 'subject')
      .addSelect('claim.claimDate', 'date')
      .addSelect('claim.amountClaimed', 'amount')
      .where('claim.claimDate IS NOT NULL')
      .andWhere('claim.claimDate <= CURRENT_DATE')
      .orderBy('claim.claimDate', 'DESC')
      .limit(DESK_THRESHOLDS.ACTIVITY_SIZE)
      .getRawMany<{
        reference: string;
        subject: string;
        date: Date;
        amount: string;
      }>();

    return rows.map(row => ({
      type: 'CLAIM_FILED' as const,
      date: this.toIsoDate(row.date),
      reference: row.reference,
      subject: row.subject ?? '',
      // `claims` no guarda moneda propia; sin ella el monto no es interpretable.
      amount: null,
      currency: null,
      route: '/dashboard/claims',
      queryParams: { claimNumber: row.reference },
    }));
  }

  private async getCashMovementEvents(): Promise<DeskActivityEvent[]> {
    const rows = await this.cashFlowRepo
      .createQueryBuilder('movement')
      .select('movement.movementCode', 'reference')
      .addSelect('movement.concept', 'subject')
      .addSelect('movement.movementDate', 'date')
      .addSelect('movement.amount', 'amount')
      .where('movement.movementDate IS NOT NULL')
      .andWhere('movement.movementDate <= CURRENT_DATE')
      .orderBy('movement.movementDate', 'DESC')
      .limit(DESK_THRESHOLDS.ACTIVITY_SIZE)
      .getRawMany<{
        reference: string;
        subject: string;
        date: Date;
        amount: string;
      }>();

    return rows.map(row => ({
      type: 'CASH_MOVEMENT' as const,
      date: this.toIsoDate(row.date),
      reference: row.reference,
      subject: row.subject ?? '',
      // `cash_flows` tampoco tiene columna de moneda.
      amount: null,
      currency: null,
      route: '/dashboard/cash-flow',
      queryParams: { movementCode: row.reference },
    }));
  }

  /* ── Siniestros por estado ─────────────────────────────────────────────── */

  async getClaimsByStatus(): Promise<DeskClaimBucket[]> {
    const rows = await this.claimRepo
      .createQueryBuilder('claim')
      .select('claim.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('claim.status')
      .orderBy('COUNT(*)', 'DESC')
      .getRawMany<{ status: string; count: string }>();

    return rows.map(row => ({
      status: row.status,
      count: parseInt(row.count ?? '0', 10),
    }));
  }

  /** Postgres devuelve `date` como Date o string según el driver. */
  private toIsoDate(value: Date | string): string {
    return value instanceof Date
      ? value.toISOString().slice(0, 10)
      : String(value).slice(0, 10);
  }
}
