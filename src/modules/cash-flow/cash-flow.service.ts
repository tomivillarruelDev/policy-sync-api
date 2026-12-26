import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { CashFlow } from './entities/cash-flow.entity';
import { CashFlowDto } from './dto/cash-flow.dto';
import { CreateCashFlowDto } from './dto/create-cash-flow.dto';
import { UpdateCashFlowDto } from './dto/update-cash-flow.dto';
import { CASH_FLOW_RELATIONS } from './constants/relations.constant';

@Injectable()
export class CashFlowService extends BaseService<CashFlow, CashFlowDto> {
    constructor(
        @InjectRepository(CashFlow)
        private readonly cashFlowRepository: Repository<CashFlow>,
        private readonly dataSource: DataSource,
    ) {
        super(cashFlowRepository);
    }

    async create(createDto: CreateCashFlowDto): Promise<CashFlowDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(CashFlow);

            const movementCode = createDto.movementCode || `MOV-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            const entity = repo.create({
                ...createDto,
                movementCode,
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

    async findAll(): Promise<CashFlowDto[]> {
        const entities = await super.findAll({
            relations: CASH_FLOW_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as CashFlow));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<CashFlowDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: CASH_FLOW_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as CashFlow)),
        };
    }

    async findOne(id: string): Promise<CashFlowDto> {
        const entity = await super.findOne(id, {
            relations: CASH_FLOW_RELATIONS,
        });
        return this.toDto(entity as unknown as CashFlow);
    }

    async update(id: string, updateDto: UpdateCashFlowDto): Promise<CashFlowDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(CashFlow);
            const entity = await repo.findOne({
                where: { id },
                relations: CASH_FLOW_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`CashFlow with id ${id} not found`);

            this.assertEditable(entity, updateDto);
            Object.assign(entity, updateDto);
            syncRelationIds(entity, updateDto, {
                policyId: 'policy',
                agentId: 'agent',
                insurerId: 'insurer',
                agencyId: 'agency',
                settlementId: 'settlement',
            });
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

    async remove(id: string): Promise<void> {
        const entity = await this.cashFlowRepository.findOne({ where: { id } });
        if (entity?.isAutomatic) throw new BadRequestException('MOVEMENT_IS_AUTOMATIC');
        await super.remove(id);
    }

    /** Un movimiento automático se corrige en la póliza o la liquidación que lo generó. */
    private assertEditable(entity: CashFlow, dto: UpdateCashFlowDto): void {
        if (!entity.isAutomatic) return;
        const changes = (key: 'type' | 'policyId' | 'settlementId') =>
            dto[key] !== undefined && (dto[key] || null) !== (entity[key] || null);
        const amountChanges = dto.amount !== undefined && Number(dto.amount) !== Number(entity.amount);

        if (amountChanges || changes('type') || changes('policyId') || changes('settlementId')) {
            throw new BadRequestException('MOVEMENT_IS_AUTOMATIC');
        }
    }

    private toDto(entity: CashFlow): CashFlowDto {
        const agentCalculated = entity.agent?.realPerson ? `${entity.agent.realPerson.firstName} ${entity.agent.realPerson.lastName}`.trim() : entity.agentName || 'N/A';
        const insurerCalculated = entity.insurer?.legalPerson?.organizationName || entity.insurer?.legalPerson?.socialReason || entity.insurerName || 'N/A';
        const policyCalculated = entity.policy?.policyNumber || 'N/A';

        return plainToInstance(CashFlowDto, {
            ...entity,
            agentName: agentCalculated,
            insurerName: insurerCalculated,
            policyNumber: policyCalculated,
            agencyName: entity.agency?.name || entity.agencyName || 'N/A',
            agencyId: entity.agency?.id ?? entity.agencyId ?? null,
            settlementId: entity.settlement?.id ?? entity.settlementId ?? null,
            settlementNumber: entity.settlement?.settlementNumber ?? null,
            createdByName: entity.audit?.createdByName ?? null,
        }, { excludeExtraneousValues: true });
    }
}
