import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Policy } from '../policy/entities/policy.entity';
import { Commission } from '../commissions/entities/commission.entity';
import { Sale } from '../sales/entities/sale.entity';

import { DESK_THRESHOLDS } from './desk-report.constants';
import {
  AmountsByCurrency,
  DeskCommissionBucket,
  DeskPipelineStage,
  DeskRankItem,
  DeskTrendPoint,
} from './dto/desk-report.dto';

/** Forma cruda de una fila de ranking, antes de colapsar las monedas. */
interface RawRankRow {
  name: string;
  currency: string;
  policies: string;
  amount: string;
  previousPolicies: string;
}

/**
 * Lado de negocio del Escritorio: cómo viene la cartera.
 *
 * Todos los rankings ordenan por **cantidad de pólizas** y devuelven los
 * montos desglosados por moneda. Es deliberado: la cartera mezcla ARS y USD,
 * y un `SUM(total_premium)` sobre ambas da un número dominado por la magnitud
 * del peso que se lee como si fuera una sola moneda.
 */
@Injectable()
export class DeskBusinessQuery {
  constructor(
    @InjectRepository(Policy)
    private readonly policyRepo: Repository<Policy>,
    @InjectRepository(Commission)
    private readonly commissionRepo: Repository<Commission>,
    @InjectRepository(Sale)
    private readonly saleRepo: Repository<Sale>,
  ) {}

  /* ── Rankings ──────────────────────────────────────────────────────────── */

  getTopInsurers(): Promise<DeskRankItem[]> {
    return this.rankBy('insurer_org.organizationName');
  }

  /**
   * Ramos.
   *
   * `branches.name` viene como "Automotores (Sancor Cooperativa de Seguros)":
   * el ramo está replicado por aseguradora. Se corta antes del paréntesis para
   * agrupar el ramo real, si no aparecerían cinco "Automotores" distintos.
   */
  getTopBranches(): Promise<DeskRankItem[]> {
    return this.rankBy(`SPLIT_PART(branch.name, ' (', 1)`);
  }

  getTopAgents(): Promise<DeskRankItem[]> {
    return this.rankBy(
      `agent_person.first_name || ' ' || agent_person.last_name`,
    );
  }

  /**
   * Ranking genérico por una expresión de agrupación.
   *
   * Las tres dimensiones (aseguradora, ramo, agente) hacen exactamente la
   * misma pregunta sobre la misma tabla; sólo cambia el `GROUP BY`.
   */
  private async rankBy(nameExpression: string): Promise<DeskRankItem[]> {
    const { RANKING_PERIOD_DAYS: period, RANKING_SIZE: size } = DESK_THRESHOLDS;

    const rows = await this.policyRepo
      .createQueryBuilder('policy')
      .innerJoin('policy.insurer', 'insurer')
      .innerJoin('insurer.legalPerson', 'insurer_org')
      .innerJoin('policy.plan', 'plan')
      .innerJoin('plan.product', 'product')
      .innerJoin('product.branch', 'branch')
      .innerJoin('policy.agent', 'agent')
      .innerJoin('agent.realPerson', 'agent_person')
      .select(nameExpression, 'name')
      .addSelect('policy.currency', 'currency')
      .addSelect(
        `COUNT(*) FILTER (WHERE policy.issuedDate > CURRENT_DATE - :period * INTERVAL '1 day')`,
        'policies',
      )
      .addSelect(
        `COALESCE(SUM(policy.totalPremium) FILTER (
           WHERE policy.issuedDate > CURRENT_DATE - :period * INTERVAL '1 day'
         ), 0)`,
        'amount',
      )
      .addSelect(
        `COUNT(*) FILTER (
           WHERE policy.issuedDate BETWEEN CURRENT_DATE - 2 * :period * INTERVAL '1 day'
                                       AND CURRENT_DATE - :period * INTERVAL '1 day'
         )`,
        'previousPolicies',
      )
      .setParameter('period', period)
      .groupBy(nameExpression)
      .addGroupBy('policy.currency')
      .getRawMany<RawRankRow>();

    return this.collapseCurrencies(rows).slice(0, size);
  }

  /** Une las filas por moneda en una sola entrada por nombre. */
  private collapseCurrencies(rows: RawRankRow[]): DeskRankItem[] {
    const byName = new Map<
      string,
      DeskRankItem & { previousPolicies: number }
    >();

    for (const row of rows) {
      const policies = parseInt(row.policies ?? '0', 10);
      const amount = parseFloat(row.amount ?? '0');

      const entry = byName.get(row.name) ?? {
        name: row.name,
        policies: 0,
        amountsByCurrency: {},
        trend: null,
        previousPolicies: 0,
      };

      entry.policies += policies;
      entry.previousPolicies += parseInt(row.previousPolicies ?? '0', 10);
      if (amount > 0) {
        entry.amountsByCurrency[row.currency] =
          (entry.amountsByCurrency[row.currency] ?? 0) + amount;
      }

      byName.set(row.name, entry);
    }

    return [...byName.values()]
      .filter(entry => entry.policies > 0)
      .map(({ previousPolicies, ...entry }) => ({
        ...entry,
        trend: percentageChange(previousPolicies, entry.policies),
      }))
      .sort((a, b) => b.policies - a.policies);
  }

  /* ── Serie de emisión ──────────────────────────────────────────────────── */

  /** Pólizas emitidas por mes, con los montos desglosados por moneda. */
  async getSalesTrend(): Promise<DeskTrendPoint[]> {
    const months = DESK_THRESHOLDS.TREND_MONTHS;

    const rows = await this.policyRepo
      .createQueryBuilder('policy')
      .select(`TO_CHAR(DATE_TRUNC('month', policy.issuedDate), 'YYYY-MM')`, 'month')
      .addSelect('policy.currency', 'currency')
      .addSelect('COUNT(*)', 'policies')
      .addSelect('COALESCE(SUM(policy.totalPremium), 0)', 'amount')
      .where('policy.issuedDate IS NOT NULL')
      .andWhere('policy.issuedDate <= CURRENT_DATE')
      .andWhere(
        `policy.issuedDate > CURRENT_DATE - :months * INTERVAL '1 month'`,
        { months },
      )
      .groupBy('month')
      .addGroupBy('policy.currency')
      .orderBy('month', 'ASC')
      .getRawMany<{
        month: string;
        currency: string;
        policies: string;
        amount: string;
      }>();

    const byMonth = new Map<string, DeskTrendPoint>();

    for (const row of rows) {
      const point = byMonth.get(row.month) ?? {
        month: row.month,
        policies: 0,
        amountsByCurrency: {} as AmountsByCurrency,
      };

      point.policies += parseInt(row.policies ?? '0', 10);
      point.amountsByCurrency[row.currency] =
        (point.amountsByCurrency[row.currency] ?? 0) +
        parseFloat(row.amount ?? '0');

      byMonth.set(row.month, point);
    }

    return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
  }

  /* ── Comisiones ────────────────────────────────────────────────────────── */

  /**
   * Comisiones por estado.
   *
   * `commissions` no tiene columna de moneda, así que la toma de la póliza que
   * la origina. Las comisiones sin póliza asociada quedan fuera: sin moneda el
   * monto no es interpretable.
   */
  async getCommissions(): Promise<DeskCommissionBucket[]> {
    const rows = await this.commissionRepo
      .createQueryBuilder('commission')
      .innerJoin('commission.policy', 'policy')
      .select('commission.status', 'status')
      .addSelect('policy.currency', 'currency')
      .addSelect('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(commission.commissionAmount), 0)', 'amount')
      .groupBy('commission.status')
      .addGroupBy('policy.currency')
      .getRawMany<{
        status: string;
        currency: string;
        count: string;
        amount: string;
      }>();

    const byStatus = new Map<string, DeskCommissionBucket>();

    for (const row of rows) {
      const bucket = byStatus.get(row.status) ?? {
        status: row.status,
        count: 0,
        amountsByCurrency: {} as AmountsByCurrency,
      };

      bucket.count += parseInt(row.count ?? '0', 10);
      bucket.amountsByCurrency[row.currency] =
        (bucket.amountsByCurrency[row.currency] ?? 0) +
        parseFloat(row.amount ?? '0');

      byStatus.set(row.status, bucket);
    }

    return [...byStatus.values()].sort((a, b) => b.count - a.count);
  }

  /* ── Embudo comercial ──────────────────────────────────────────────────── */

  async getPipeline(): Promise<DeskPipelineStage[]> {
    const rows = await this.saleRepo
      .createQueryBuilder('sale')
      .select('sale.stage', 'stage')
      .addSelect('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(sale.estimatedValue), 0)', 'estimatedValue')
      .groupBy('sale.stage')
      .orderBy('COUNT(*)', 'DESC')
      .getRawMany<{ stage: string; count: string; estimatedValue: string }>();

    return rows.map(row => ({
      stage: row.stage,
      count: parseInt(row.count ?? '0', 10),
      estimatedValue: parseFloat(row.estimatedValue ?? '0'),
    }));
  }
}

/**
 * Variación porcentual redondeada a un decimal.
 * Devuelve `null` sin base de comparación: un "+100%" contra cero es ruido.
 */
function percentageChange(previous: number, current: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
