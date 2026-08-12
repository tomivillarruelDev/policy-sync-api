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

        const totalRevenue = parseFloat(sumResult?.totalPremium || '0');

        const salesByInsurerRaw = await this.policyRepo
            .createQueryBuilder('policy')
            .leftJoin('policy.insurer', 'insurer')
            .leftJoin('insurer.legalPerson', 'legalPerson')
            .select('legalPerson.organizationName', 'name')
            .addSelect('SUM(policy.totalPremium)', 'amount')
            .groupBy('legalPerson.organizationName')
            .getRawMany();

        const salesByBranchRaw = await this.policyRepo
            .createQueryBuilder('policy')
            .leftJoin('policy.plan', 'plan')
            .leftJoin('plan.product', 'product')
            .leftJoin('product.branch', 'branch')
            .select('branch.name', 'name')
            .addSelect('SUM(policy.totalPremium)', 'amount')
            .groupBy('branch.name')
            .getRawMany();

        const salesByAgentRaw = await this.policyRepo
            .createQueryBuilder('policy')
            .leftJoin('policy.agent', 'agent')
            .leftJoin('agent.realPerson', 'realPerson')
            .select('realPerson.firstName', 'firstName')
            .addSelect('realPerson.lastName', 'lastName')
            .addSelect('SUM(policy.totalPremium)', 'amount')
            .groupBy('realPerson.firstName')
            .addGroupBy('realPerson.lastName')
            .orderBy('SUM(policy.totalPremium)', 'DESC')
            .limit(10)
            .getRawMany();

        const monthlyTrendsRaw = await this.policyRepo
            .createQueryBuilder('policy')
            .select("EXTRACT(MONTH FROM policy.issuedDate)", 'month')
            .addSelect("EXTRACT(YEAR FROM policy.issuedDate)", 'year')
            .addSelect('SUM(policy.totalPremium)', 'revenue')
            .where('policy.issuedDate IS NOT NULL')
            .groupBy("EXTRACT(YEAR FROM policy.issuedDate)")
            .addGroupBy("EXTRACT(MONTH FROM policy.issuedDate)")
            .orderBy("year", "ASC")
            .addOrderBy("month", "ASC")
            .getRawMany();

        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const trends = monthlyTrendsRaw.map(item => ({
            month: monthNames[parseInt(item.month) - 1] || item.month,
            revenue: parseFloat(item.revenue || '0')
        }));

        const activeUsersRaw = await this.agentRepo
            .createQueryBuilder('agent')
            .leftJoinAndSelect('agent.realPerson', 'realPerson')
            .leftJoinAndSelect('realPerson.person', 'person')
            .leftJoinAndSelect('person.emails', 'emails')
            .where('agent.isActive = :isActive', { isActive: true })
            .getMany();

        const activeUsers = activeUsersRaw.map(agent => ({
            name: `${agent.realPerson?.firstName || ''} ${agent.realPerson?.lastName || ''}`.trim(),
            email: agent.realPerson?.person?.emails?.[0]?.account || '',
            status: agent.isActive ? 'Active' : 'Inactive',
        }));

        const notifiedClaims = await this.claimRepo.count({ where: { status: 'PENDING' } });
        const peritajeClaims = await this.claimRepo.count({ where: { status: 'IN_REVIEW' } });
        const dictamenClaims = await this.claimRepo.count({ where: { status: 'APPROVED' } });
        const rejectedClaims = await this.claimRepo.count({ where: { status: 'REJECTED' } });

        return {
            status: 'ok',
            summary: {
                totalRevenue,
                activePolicies,
                totalAgents,
                growth: 15,
            },
            trends,
            salesByInsurer: salesByInsurerRaw.map(item => ({
                name: item.name,
                amount: parseFloat(item.amount || '0')
            })),
            salesByBranch: salesByBranchRaw.map(item => ({
                name: item.name,
                amount: parseFloat(item.amount || '0')
            })),
            distribution: [
                { type: 'Vehículos', percentage: 40, color: '#004aad' },
                { type: 'Salud', percentage: 30, color: '#0284c7' },
                { type: 'Vida', percentage: 20, color: '#6366f1' },
                { type: 'Patrimonial', percentage: 10, color: '#38bdf8' },
            ],
            performance: salesByAgentRaw.map(item => ({
                name: `${item.firstName} ${item.lastName}`.trim(),
                sales: parseFloat(item.amount || '0')
            })),
            claims: {
                notified: notifiedClaims,
                peritaje: peritajeClaims,
                dictamen: dictamenClaims,
                rejected: rejectedClaims,
            },
            activeUsers,
            totalPolicies,
            totalClaims,
            totalInsurers,
            totalLeads,
            totalPremiumAmount: totalRevenue,
            totalSumInsuredAmount: parseFloat(sumResult?.totalSumInsured || '0'),
        };
    }

    async getFinancial() {
        const cashInResult = await this.cashFlowRepo
            .createQueryBuilder('c')
            .where('c.type IN (:...types)', { types: ['IN', 'INCOME'] })
            .select('SUM(c.amount)', 'total')
            .getRawOne();

        const cashOutResult = await this.cashFlowRepo
            .createQueryBuilder('c')
            .where('c.type IN (:...types)', { types: ['OUT', 'EXPENSE'] })
            .select('SUM(c.amount)', 'total')
            .getRawOne();

        const commissionsPaidResult = await this.commissionRepo
            .createQueryBuilder('com')
            .where('com.status IN (:...statuses)', { statuses: ['PAID', 'LIQUIDADO'] })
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
        const pendingClaims = await this.claimRepo.count({ where: { status: 'PENDING' } });
        const completedClaims = await this.claimRepo.count({ where: { status: 'APPROVED' } });
        const liquidatedClaims = await this.claimRepo.count({ where: { status: 'PAID' } });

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
        const wonLeads = await this.saleRepo.count({ where: { stage: 'CLOSED_WON' } });
        const inProgressLeads = await this.saleRepo.createQueryBuilder('s')
            .where('s.stage IN (:...stages)', { stages: ['PROSPECT', 'CONTACTED', 'PROPOSAL_SENT'] })
            .getCount();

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
