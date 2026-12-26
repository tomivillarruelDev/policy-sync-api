import { RequestContext } from 'src/common/context/request-context';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, QueryRunner, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { CashFlow } from '../cash-flow/entities/cash-flow.entity';
import { Policy } from '../policy/entities/policy.entity';
import { Commission } from './entities/commission.entity';
import { CommissionDto } from './dto/commission.dto';
import { CreateCommissionDto } from './dto/create-commission.dto';
import { UpdateCommissionDto } from './dto/update-commission.dto';
import { CommissionSettlement } from './entities/commission-settlement.entity';
import { CommissionSettlementDto } from './dto/commission-settlement.dto';
import { CreateCommissionSettlementDto } from './dto/create-commission-settlement.dto';
import { UpdateCommissionSettlementDto } from './dto/update-commission-settlement.dto';
import { COMMISSION_RELATIONS, COMMISSION_SETTLEMENT_RELATIONS } from './constants/relations.constant';

@Injectable()
export class CommissionsService extends BaseService<Commission, CommissionDto> {
    constructor(
        @InjectRepository(Commission)
        private readonly commissionsRepository: Repository<Commission>,
        @InjectRepository(CommissionSettlement)
        private readonly settlementsRepository: Repository<CommissionSettlement>,
        private readonly dataSource: DataSource,
    ) {
        super(commissionsRepository);
    }

    protected override scope() {
        const agent = RequestContext.agentScope;
        return agent ? { agentId: agent } : undefined;
    }

    /** Darla por pagada es liquidar, y eso es sólo de administradores. */
    private assertCanSettle({ status, settlementId }: UpdateCommissionDto): void {
        const isSettling = !!settlementId || ['PAID', 'SETTLED'].includes(status ?? '');
        const roles = RequestContext.user?.roles;
        if (isSettling && roles && !roles.includes('admin')) throw new ForbiddenException('FORBIDDEN_ACTION');
    }

    async create(createDto: CreateCommissionDto): Promise<CommissionDto> {
        this.assertCanSettle(createDto);
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(Commission);

            const commissionCode = createDto.commissionCode || `COM-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
            const calculatedCommissionAmount = createDto.commissionAmount ?? Math.round((createDto.premiumAmount * (createDto.percentage / 100)) * 100) / 100;

            const entity = repo.create({
                ...createDto,
                commissionCode,
                commissionAmount: calculatedCommissionAmount,
                status: createDto.status || 'PENDING',
            });

            const saved = await repo.save(entity);
            await qr.commitTransaction();
            savedId = saved.id;
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
        return this.findOne(savedId);
    }

    async findAll(): Promise<CommissionDto[]> {
        const entities = await super.findAll({
            relations: COMMISSION_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as Commission));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<CommissionDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: COMMISSION_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as Commission)),
        };
    }

    async findOne(id: string): Promise<CommissionDto> {
        const entity = await super.findOne(id, {
            relations: COMMISSION_RELATIONS,
        });
        return this.toDto(entity as unknown as Commission);
    }

    async update(id: string, updateDto: UpdateCommissionDto): Promise<CommissionDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Commission);
            const entity = await repo.findOne({
                where: { id },
                relations: COMMISSION_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`Commission with id ${id} not found`);

            // Reenviar el estado que ya tenía no es liquidarla.
            if (updateDto.status !== entity.status || (updateDto.settlementId ?? null) !== (entity.settlementId ?? null)) {
                this.assertCanSettle(updateDto);
            }
            Object.assign(entity, updateDto);
            syncRelationIds(entity, updateDto, {
                policyId: 'policy',
                agentId: 'agent',
                insurerId: 'insurer',
                contractId: 'contract',
                settlementId: 'settlement',
            });
            if (updateDto.premiumAmount !== undefined || updateDto.percentage !== undefined) {
                const prem = updateDto.premiumAmount ?? entity.premiumAmount;
                const perc = updateDto.percentage ?? entity.percentage;
                entity.commissionAmount = Math.round((prem * (perc / 100)) * 100) / 100;
            }

            await repo.save(entity);
            await qr.commitTransaction();
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
        return this.findOne(id);
    }

    private toDto(entity: Commission): CommissionDto {
        const agentCalculated = entity.agent?.realPerson ? `${entity.agent.realPerson.firstName} ${entity.agent.realPerson.lastName}`.trim() : entity.agentName || 'N/A';
        const insurerCalculated = entity.insurer?.legalPerson?.organizationName || entity.insurer?.legalPerson?.socialReason || entity.insurerName || 'N/A';
        const policyCalculated = entity.policy?.policyNumber || entity.policyNumber || 'N/A';

        return plainToInstance(CommissionDto, {
            ...entity,
            agentName: agentCalculated,
            sourceAgentName: entity.sourceAgent?.realPerson
                ? `${entity.sourceAgent.realPerson.firstName} ${entity.sourceAgent.realPerson.lastName}`.trim()
                : null,
            insurerName: insurerCalculated,
            policyNumber: policyCalculated,
            currency: entity.currency ?? entity.policy?.currency ?? null,
            contractId: entity.contract?.id ?? entity.contractId ?? null,
            contractNumber: entity.contract?.contractNumber ?? null,
            settlementId: entity.settlement?.id ?? entity.settlementId ?? null,
            settlementNumber: entity.settlement?.settlementNumber ?? null,
        }, { excludeExtraneousValues: true });
    }

    // Settlements

    /**
     * Trae las comisiones a liquidar, bloqueadas hasta el fin de la transacción
     * para que dos liquidaciones simultáneas no paguen la misma dos veces.
     */
    private async lockPendingCommissions(
        qr: QueryRunner,
        ids: string[],
        { insurerId, agentId }: CreateCommissionSettlementDto,
    ): Promise<Commission[]> {
        const commissions = await qr.manager.getRepository(Commission).find({
            where: { id: In(ids) },
            lock: { mode: 'pessimistic_write' },
        });

        const valid = commissions.length === new Set(ids).size && commissions.every(c =>
            c.status === 'PENDING' &&
            (!insurerId || c.insurerId === insurerId) &&
            (!agentId || c.agentId === agentId),
        );
        if (!valid) throw new BadRequestException('COMMISSIONS_NOT_AVAILABLE');

        return commissions;
    }

    /** Pesos y dólares no se suman: cada liquidación es de una sola moneda. */
    private async singleCurrency(qr: QueryRunner, commissions: Commission[]): Promise<string | null> {
        const policyIds = commissions.filter(c => !c.currency && c.policyId).map(c => c.policyId);
        const policies = policyIds.length
            ? await qr.manager.find(Policy, { where: { id: In(policyIds) }, loadEagerRelations: false })
            : [];
        const byPolicy = new Map(policies.map(p => [p.id, p.currency]));

        const currencies = new Set(commissions.map(c => c.currency ?? byPolicy.get(c.policyId) ?? null));
        if (currencies.size > 1) throw new BadRequestException('MIXED_CURRENCIES');
        return [...currencies][0] ?? null;
    }

    private async registerExpense(qr: QueryRunner, settlement: CommissionSettlement): Promise<void> {
        const repo = qr.manager.getRepository(CashFlow);
        await repo.save(repo.create({
            movementCode: `MOV-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
            type: 'EXPENSE',
            category: 'LIQUIDACION',
            concept: `Liquidación de comisiones ${settlement.settlementNumber}`,
            amount: settlement.totalAmount,
            currency: settlement.currency,
            paymentMethod: 'BANK_TRANSFER',
            referenceNumber: settlement.settlementNumber,
            movementDate: settlement.settlementDate,
            agentId: settlement.agentId,
            insurerId: settlement.insurerId,
            settlementId: settlement.id,
            isAutomatic: true,
        }));
    }

    async createSettlement(createDto: CreateCommissionSettlementDto): Promise<CommissionSettlementDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(CommissionSettlement);
            const settlementNumber = createDto.settlementNumber || `SET-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            const { commissionIds, ...settlementData } = createDto;
            const settlementDate = createDto.settlementDate ?? new Date();
            const commissions = commissionIds
                ? await this.lockPendingCommissions(qr, commissionIds, createDto)
                : [];

            const currency = await this.singleCurrency(qr, commissions);
            const cents = commissions.reduce((sum, c) => sum + Math.round(Number(c.commissionAmount) * 100), 0);
            const entity = repo.create({
                ...settlementData,
                currency,
                settlementNumber,
                settlementDate,
                totalAmount: commissionIds ? cents / 100 : createDto.totalAmount ?? 0,
            });

            const saved = await repo.save(entity);

            if (commissions.length) {
                await qr.manager.getRepository(Commission).update(commissions.map(c => c.id), {
                    settlementId: saved.id,
                    status: 'SETTLED',
                    paymentDate: settlementDate,
                });
            }
            await this.registerExpense(qr, saved);
            await qr.commitTransaction();
            savedId = saved.id;
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
        return this.findOneSettlement(savedId);
    }

    async findAllSettlements(paginationDto: PaginationDto): Promise<PaginatedResult<CommissionSettlementDto> | CommissionSettlementDto[]> {
        if (paginationDto.page || paginationDto.limit) {
            const limit = paginationDto.limit || 10;
            const page = paginationDto.page || 1;
            const skip = (page - 1) * limit;
            
            const [data, total] = await this.settlementsRepository.findAndCount({
                relations: COMMISSION_SETTLEMENT_RELATIONS,
                order: { audit: { createdAt: 'DESC' }, id: 'ASC' },
                skip,
                take: limit,
            });
            
            return {
                data: data.map(item => this.toSettlementDto(item)),
                meta: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit),
                    hasPreviousPage: page > 1,
                    hasNextPage: page < Math.ceil(total / limit),
                },
            };
        }
        
        const entities = await this.settlementsRepository.find({
            relations: COMMISSION_SETTLEMENT_RELATIONS,
            order: { audit: { createdAt: 'DESC' }, id: 'ASC' },
        });
        return entities.map(item => this.toSettlementDto(item));
    }

    async findOneSettlement(id: string): Promise<CommissionSettlementDto> {
        const entity = await this.settlementsRepository.findOne({
            where: { id },
            relations: COMMISSION_SETTLEMENT_RELATIONS,
        });
        if (!entity) throw new NotFoundException(`CommissionSettlement with id ${id} not found`);
        return this.toSettlementDto(entity);
    }

    async updateSettlement(id: string, updateDto: UpdateCommissionSettlementDto): Promise<CommissionSettlementDto> {
        const entity = await this.settlementsRepository.findOne({ where: { id } });
        if (!entity) throw new NotFoundException(`CommissionSettlement with id ${id} not found`);

        Object.assign(entity, updateDto);
        syncRelationIds(entity, updateDto, {
            insurerId: 'insurer',
            agentId: 'agent',
        });
        try {
            await this.settlementsRepository.save(entity);
            await this.dataSource.getRepository(CashFlow).update(
                { settlementId: id, isAutomatic: true },
                { amount: entity.totalAmount, movementDate: entity.settlementDate },
            );
        } catch (error) {
            handleDBErrors(error);
        }
        return this.findOneSettlement(id);
    }
    
    async removeSettlement(id: string): Promise<void> {
        const entity = await this.settlementsRepository.findOne({ where: { id } });
        if (!entity) throw new NotFoundException(`CommissionSettlement with id ${id} not found`);
        // Las comisiones vuelven a estar pendientes y el egreso se da de baja.
        await this.dataSource.transaction(async manager => {
            await manager.update(Commission, { settlementId: id }, {
                settlementId: null as any,
                status: 'PENDING',
                paymentDate: null as any,
            });
            await manager.softDelete(CashFlow, { settlementId: id, isAutomatic: true });
            await manager.remove(entity);
        });
    }

    private toSettlementDto(entity: CommissionSettlement): CommissionSettlementDto {
        const person = entity.agent?.realPerson;
        return plainToInstance(CommissionSettlementDto, {
            ...entity,
            insurerName: entity.insurer?.legalPerson?.organizationName ?? entity.insurer?.code ?? null,
            agentName: person ? `${person.firstName} ${person.lastName}`.trim() : null,
        }, { excludeExtraneousValues: true });
    }
}
