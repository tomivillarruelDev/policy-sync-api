import { Injectable } from '@nestjs/common';

import { DESK_THRESHOLDS } from './desk-report.constants';
import { DeskOperationsQuery } from './desk-operations.query';
import { DeskBusinessQuery } from './desk-business.query';
import { DeskReportResponse } from './dto/desk-report.dto';

/**
 * Alimenta el Escritorio (`/dashboard/control-panel`).
 *
 * Se separa de `ReportsService` a propósito: ese sirve al módulo de Reportes y
 * responde "¿cómo va el negocio?" en profundidad. Este arma la vista de
 * arranque — prioridad, operación, negocio y contexto en una sola pasada.
 *
 * No hace consultas: compone las de `DeskOperationsQuery` y `DeskBusinessQuery`
 * y las dispara en paralelo.
 */
@Injectable()
export class DeskReportService {
  constructor(
    private readonly operations: DeskOperationsQuery,
    private readonly business: DeskBusinessQuery,
  ) {}

  async getDeskReport(): Promise<DeskReportResponse> {
    const [
      attention,
      expiringPolicies,
      overdueInstallments,
      recentActivity,
      claims,
      topInsurers,
      topBranches,
      topAgents,
      salesTrend,
      commissions,
      pipeline,
    ] = await Promise.all([
      this.operations.getAttentionItems(),
      this.operations.getExpiringPolicies(),
      this.operations.getOverdueInstallments(),
      this.operations.getRecentActivity(),
      this.operations.getClaimsByStatus(),
      this.business.getTopInsurers(),
      this.business.getTopBranches(),
      this.business.getTopAgents(),
      this.business.getSalesTrend(),
      this.business.getCommissions(),
      this.business.getPipeline(),
    ]);

    return {
      status: 'ok',
      generatedAt: new Date().toISOString(),

      attention,

      expiringPolicies,
      overdueInstallments,
      recentActivity,

      topInsurers,
      topBranches,
      topAgents,
      salesTrend,
      commissions,
      pipeline,
      claims,

      windows: {
        expiringDays: DESK_THRESHOLDS.EXPIRING_WINDOW_DAYS,
        expiringListDays: DESK_THRESHOLDS.EXPIRING_LIST_DAYS,
        renewalDays: DESK_THRESHOLDS.RENEWAL_WINDOW_DAYS,
        rankingDays: DESK_THRESHOLDS.RANKING_PERIOD_DAYS,
        trendMonths: DESK_THRESHOLDS.TREND_MONTHS,
      },
    };
  }
}
