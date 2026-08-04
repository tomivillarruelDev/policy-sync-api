import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Policy } from '../policy/entities/policy.entity';
import { Claim } from '../claims/entities/claim.entity';
import { Commission } from '../commissions/entities/commission.entity';
import { CashFlow } from '../cash-flow/entities/cash-flow.entity';
import { Agent } from '../agent/entities/agent.entity';
import { Insurer } from '../insurer/entities/insurer.entity';
import { Sale } from '../sales/entities/sale.entity';

@Injectable()
export class ReportsService {
    constructor(
        @InjectRepository(Policy)
        private readonly policyRepo: Repository<Policy>,
        @InjectRepository(Claim)
        private readonly claimRepo: Repository<Claim>,
        @InjectRepository(Commission)
        private readonly commissionRepo: Repository<Commission>,
        @InjectRepository(CashFlow)
        private readonly cashFlowRepo: Repository<CashFlow>,
        @InjectRepository(Agent)
        private readonly agentRepo: Repository<Agent>,
        @InjectRepository(Insurer)
        private readonly insurerRepo: Repository<Insurer>,
        @InjectRepository(Sale)
        private readonly saleRepo: Repository<Sale>,
    ) {}

    async getDashboardStats() {
        const totalPolicies = await this.policyRepo.count();
        const totalClaims = await this.claimRepo.count();
        const totalAgents = await this.agentRepo.count();
        const totalInsurers = await this.insurerRepo.count();
        const totalLeads = await this.saleRepo.count();

        const activePolicies = await this.policyRepo.count({
            where: { policyStatus: { slug: 'ACTIVE' } },
            relations: ['policyStatus'],
        });

        const sumResult = await this.policyRepo
            .createQueryBuilder('p')
            .select('SUM(p.totalPremium)', 'totalPremium')
            .addSelect('SUM(p.sumInsured)', 'totalSumInsured')
            .getRawOne();

        return {
            status: 'ok',
            totalPolicies,
            activePolicies,
            totalClaims,
            totalAgents,
            totalInsurers,
            totalLeads,
            totalPremiumAmount: parseFloat(sumResult?.totalPremium || '0'),
            totalSumInsuredAmount: parseFloat(sumResult?.totalSumInsured || '0'),
        };
    }

    async getFinancial() {
        const cashInResult = await this.cashFlowRepo
            .createQueryBuilder('c')
            .where('c.type = :type', { type: 'IN' })
            .select('SUM(c.amount)', 'total')
            .getRawOne();

        const cashOutResult = await this.cashFlowRepo
            .createQueryBuilder('c')
            .where('c.type = :type', { type: 'OUT' })
            .select('SUM(c.amount)', 'total')
            .getRawOne();

        const commissionsPaidResult = await this.commissionRepo
            .createQueryBuilder('com')
            .where('com.status = :status', { status: 'LIQUIDADO' })
            .select('SUM(com.commissionAmount)', 'total')
            .getRawOne();

        const commissionsPendingResult = await this.commissionRepo
            .createQueryBuilder('com')
            .where('com.status = :status', { status: 'PENDING' })
            .select('SUM(com.commissionAmount)', 'total')
            .getRawOne();

        const totalIn = parseFloat(cashInResult?.total || '0');
        const totalOut = parseFloat(cashOutResult?.total || '0');

        return {
            status: 'ok',
            totalIncome: totalIn,
            totalExpenses: totalOut,
            netBalance: totalIn - totalOut,
            commissionsPaid: parseFloat(commissionsPaidResult?.total || '0'),
            commissionsPending: parseFloat(commissionsPendingResult?.total || '0'),
        };
    }

    async getClaimsSummary() {
        const totalClaims = await this.claimRepo.count();
        const pendingClaims = await this.claimRepo.count({ where: { status: 'EN PROCESO' } });
        const completedClaims = await this.claimRepo.count({ where: { status: 'COMPLETADO' } });
        const liquidatedClaims = await this.claimRepo.count({ where: { status: 'LIQUIDADO' } });

        const amountsResult = await this.claimRepo
            .createQueryBuilder('c')
            .select('SUM(c.amountClaimed)', 'totalClaimed')
            .addSelect('SUM(c.amountApproved)', 'totalApproved')
            .getRawOne();

        return {
            status: 'ok',
            totalClaims,
            pendingClaims,
            completedClaims,
            liquidatedClaims,
            totalAmountClaimed: parseFloat(amountsResult?.totalClaimed || '0'),
            totalAmountApproved: parseFloat(amountsResult?.totalApproved || '0'),
        };
    }

    async getSalesPerformance() {
        const totalLeads = await this.saleRepo.count();
        const wonLeads = await this.saleRepo.count({ where: { stage: 'CLIENTE EXISTENTE' } });
        const inProgressLeads = await this.saleRepo.count({ where: { stage: 'ASIGNADO' } });

        const salesValueResult = await this.saleRepo
            .createQueryBuilder('s')
            .select('SUM(s.estimatedValue)', 'totalValue')
            .getRawOne();

        return {
            status: 'ok',
            totalLeads,
            wonLeads,
            inProgressLeads,
            conversionRate: totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0,
            pipelineValue: parseFloat(salesValueResult?.totalValue || '0'),
        };
    }
}
