import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager, In, IsNull, Not } from 'typeorm';

import { CashFlow } from '../cash-flow/entities/cash-flow.entity';
import { Commission } from '../commissions/entities/commission.entity';
import { Contract } from '../contract/entities/contract.entity';
import { SystemSetting } from '../setting/entities/setting.entity';
import { MAX_HIERARCHY_LEVELS } from '../contract/contract.service';
import { PolicyAgentChange } from './entities/policy-agent-change.entity';
import { PolicyInstallment } from './entities/policy-installment.entity';
import { Policy } from './entities/policy.entity';

const PAID = 'PAID';
const SETTLED = 'SETTLED';

/** Estados en los que la póliza todavía no está emitida, o ya no corre. */
export const NOT_ISSUED = ['QUOTED', 'PENDING', 'PENDING_PAYMENT', 'LAPSED', 'CANCELLED'];

/** Cuota tal como estaba antes de guardar la póliza. */
export type InstallmentSnapshot = Map<string, { status: string }>;

const round = (value: number) => Math.round(value * 100) / 100;
/** YYYY-MM-DD. Las columnas `date` llegan como texto aunque el tipo diga Date. */
const toDay = (date: Date | string) =>
  (typeof date === 'string' ? date : new Date(date).toISOString()).slice(0, 10);
const code = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

/**
 * Lleva los pagos de la póliza a Caja y a Comisiones.
 *
 *   cuota pagada -> ingreso en Caja + comisión del agente y de sus superiores
 *   pago anulado -> se dan de baja los dos
 *
 * Corre dentro de la transacción que guarda la póliza: o queda todo, o nada.
 * Sólo reacciona a cuotas que *pasan* a estar pagadas, así que editar una póliza
 * anterior a este circuito no vuelve a registrar cobros ya cargados a mano.
 */
@Injectable()
export class PolicyBillingService {
  async snapshot(manager: EntityManager, policyId: string): Promise<InstallmentSnapshot> {
    const rows = await manager.find(PolicyInstallment, { where: { policy: { id: policyId } } });
    return new Map(rows.map(({ id, status }) => [id, { status }]));
  }

  async sync(manager: EntityManager, policyId: string, before: InstallmentSnapshot): Promise<void> {
    const policy = await manager.findOneOrFail(Policy, {
      where: { id: policyId },
      relations: ['agent', 'agent.agency', 'insurer', 'plan', 'plan.product', 'plan.product.branch', 'policyStatus'],
      loadEagerRelations: false,
    });
    const installments = await manager.find(PolicyInstallment, {
      where: { policy: { id: policyId } },
      order: { installmentNumber: 'ASC' },
    });
    const paid = installments.filter(i => i.status === PAID);
    const paidIds = new Set(paid.map(i => i.id));

    const unpaidIds = [...new Set([...before.keys(), ...installments.map(i => i.id)])].filter(id => !paidIds.has(id));
    await this.revertPayments(manager, unpaidIds);

    const accruesOnIssue = await this.accruesOnIssue(manager);
    // Una comisión sin cuota es por la póliza entera: no se le suman las de cada cobro.
    const hasPolicyCommission = await manager.exists(Commission, {
      where: { policyId, installmentId: IsNull(), status: Not('CANCELLED') },
    });

    for (const installment of paid) {
      const isNewPayment = before.get(installment.id)?.status !== PAID;
      await this.registerIncome(manager, policy, installment, isNewPayment);
      if (!hasPolicyCommission) {
        await this.accrueOnCollection(manager, policy, installment, isNewPayment && !accruesOnIssue);
      }
    }

    if (accruesOnIssue && !hasPolicyCommission) await this.accrueOnIssue(manager, policy);
  }

  // ── Caja ──

  private async registerIncome(
    manager: EntityManager, policy: Policy, installment: PolicyInstallment, isNewPayment: boolean,
  ): Promise<void> {
    const existing = await manager.findOne(CashFlow, { where: { installmentId: installment.id } });
    if (!existing && !isNewPayment) return;

    if (!installment.paymentDate) {
      installment.paymentDate = new Date();
      await manager.update(PolicyInstallment, installment.id, { paymentDate: installment.paymentDate });
    }

    const values = {
      amount: Number(installment.amount),
      currency: policy.currency,
      movementDate: installment.paymentDate,
    };
    if (existing) {
      await manager.update(CashFlow, existing.id, values);
      return;
    }

    await manager.save(manager.create(CashFlow, {
      ...values,
      movementCode: code('MOV'),
      type: 'INCOME',
      category: 'COBRANZAS',
      concept: `Cobranza Cuota #${installment.installmentNumber} Póliza ${policy.policyNumber}`,
      paymentMethod: policy.paymentMethod || 'CASH',
      policyId: policy.id,
      agentId: policy.agent?.id,
      agencyId: policy.agent?.agency?.id,
      insurerId: policy.insurer?.id,
      installmentId: installment.id,
      isAutomatic: true,
    }));
  }

  private async revertPayments(manager: EntityManager, installmentIds: string[]): Promise<void> {
    if (!installmentIds.length) return;

    const commissions = await manager.find(Commission, { where: { installmentId: In(installmentIds) } });
    if (commissions.some(c => c.status === SETTLED)) {
      throw new BadRequestException('COMMISSION_ALREADY_SETTLED');
    }

    await manager.softDelete(CashFlow, { installmentId: In(installmentIds) });
    await manager.softDelete(Commission, { installmentId: In(installmentIds) });
  }

  // ── Comisiones ──

  private async accrueOnCollection(
    manager: EntityManager, policy: Policy, installment: PolicyInstallment, canCreate: boolean,
  ): Promise<void> {
    const existing = await manager.find(Commission, { where: { installmentId: installment.id } });
    if (!existing.length && !canCreate) return;

    // La cuota incluye impuestos: comisiona sólo su parte de la prima comisionable.
    const total = Number(policy.totalPremium);
    const share = total > 0 ? Number(installment.amount) / total : 1;
    const premiumAmount = round(this.commissionablePremium(policy) * share);

    if (existing.length) {
      for (const commission of existing) {
        if (Number(commission.premiumAmount) === premiumAmount) continue;
        if (commission.status === SETTLED) throw new BadRequestException('COMMISSION_ALREADY_SETTLED');
        await manager.update(Commission, commission.id, {
          premiumAmount,
          commissionAmount: round((premiumAmount * Number(commission.percentage)) / 100),
        });
      }
      return;
    }

    await this.createCommissions(manager, policy, premiumAmount, installment.paymentDate, installment.id);
  }

  private async accrueOnIssue(manager: EntityManager, policy: Policy): Promise<void> {
    if (NOT_ISSUED.includes(policy.policyStatus?.slug)) return;
    // Si ya devengó por cobros, cambiar la opción no la vuelve a comisionar.
    if (await manager.exists(Commission, { where: { policyId: policy.id } })) return;

    await this.createCommissions(
      manager, policy, this.commissionablePremium(policy), policy.issuedDate ?? policy.validityStart,
    );
  }

  /** La del vendedor y, aparte, la de cada superior de su estructura. */
  private async createCommissions(
    manager: EntityManager, policy: Policy, premiumAmount: number, date: Date, installmentId?: string,
  ): Promise<void> {
    const sellerId = await this.sellerOn(manager, policy, date);
    if (!sellerId || this.isSuspended(policy, date)) return;

    const save = async (percentage: number, commission: Partial<Commission>) => {
      if (!percentage) return;
      await manager.save(manager.create(Commission, {
        commissionCode: code('COM'),
        policyId: policy.id,
        policyNumber: policy.policyNumber,
        insurerId: policy.insurer?.id,
        installmentId,
        currency: policy.currency,
        premiumAmount,
        percentage,
        commissionAmount: round((premiumAmount * percentage) / 100),
        status: 'PENDING',
        dueDate: date,
        ...commission,
      }));
    };

    let contract = await this.findContract(manager, policy, sellerId, date);
    await save(this.sellerRate(policy, contract), { kind: 'DIRECT', agentId: sellerId, contractId: contract?.id });

    const paid = new Set([sellerId]);
    while (contract?.parentAgentId && !paid.has(contract.parentAgentId) && paid.size < MAX_HIERARCHY_LEVELS) {
      const superiorId = contract.parentAgentId;
      paid.add(superiorId);
      await save(Number(contract.overridePercentage) || 0, {
        kind: 'OVERRIDE', agentId: superiorId, sourceAgentId: sellerId, contractId: contract.id,
      });
      contract = await this.findContract(manager, policy, superiorId, date);
    }
  }

  /** Agente al que le corresponde lo cobrado ese día, según los cambios de agente. */
  private async sellerOn(manager: EntityManager, policy: Policy, date: Date): Promise<string | undefined> {
    const changes = await manager.find(PolicyAgentChange, {
      where: { policyId: policy.id },
      order: { commissionFrom: 'ASC', audit: { createdAt: 'ASC' } },
    });
    const day = toDay(date);
    return changes.find(change => day < change.commissionFrom)?.previousAgentId ?? policy.agent?.id;
  }

  /** Contrato del agente con la aseguradora de la póliza, vigente ese día. */
  private async findContract(
    manager: EntityManager, policy: Policy, agentId: string, date: Date,
  ): Promise<Contract | undefined> {
    if (!policy.insurer) return undefined;
    const contracts = await manager.find(Contract, {
      where: { agentId, insurerId: policy.insurer.id, isActive: true },
      relations: ['levels'],
      loadEagerRelations: false,
      order: { startDate: 'DESC', levels: { audit: { createdAt: 'ASC' } } },
    });
    const day = toDay(date);
    return contracts.find(c => (!c.startDate || c.startDate <= day) && (!c.endDate || c.endDate >= day));
  }

  /**
   * Porcentaje del vendedor: el de la póliza si se cargó uno, que es un acuerdo
   * puntual; si no, el de su contrato.
   */
  private sellerRate(policy: Policy, contract?: Contract): number {
    const productId = policy.plan?.product?.id;
    const branchId = policy.plan?.product?.branch?.id;
    const levels = contract?.levels ?? [];
    // De lo más específico a lo más general.
    const level =
      levels.find(l => l.productId && l.productId === productId) ??
      levels.find(l => !l.productId && l.branchId && l.branchId === branchId) ??
      levels.find(l => !l.productId && !l.branchId);
    return Number(policy.commissionPercentage) || Number(level?.commissionPercentage) || 0;
  }

  /** La comisión está suspendida en esa fecha, extremos incluidos. */
  private isSuspended({ commissionSuspendedFrom: from, commissionSuspendedTo: to }: Policy, date: Date): boolean {
    if (!from && !to) return false;
    const day = toDay(date);
    return (!from || day >= from) && (!to || day <= to);
  }

  private commissionablePremium(policy: Policy): number {
    return Number(policy.commissionablePremium ?? policy.netPremium);
  }

  private async accruesOnIssue(manager: EntityManager): Promise<boolean> {
    const setting = await manager.findOne(SystemSetting, { where: { key: 'COMMISSION_ACCRUAL' } });
    return setting?.value === 'ON_ISSUE';
  }
}
