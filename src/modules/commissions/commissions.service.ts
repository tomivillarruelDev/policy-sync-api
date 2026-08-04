import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Commission } from './entities/commission.entity';
import { CommissionDto } from './dto/commission.dto';
import { CreateCommissionDto } from './dto/create-commission.dto';
import { UpdateCommissionDto } from './dto/update-commission.dto';
import { COMMISSION_RELATIONS } from './constants/relations.constant';

@Injectable()
export class CommissionsService extends BaseService<Commission, CommissionDto> {
    constructor(
        @InjectRepository(Commission)
        private readonly commissionsRepository: Repository<Commission>,
        private readonly dataSource: DataSource,
    ) {
        super(commissionsRepository);
    }

    async create(createDto: CreateCommissionDto): Promise<CommissionDto> {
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

            Object.assign(entity, updateDto);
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
            insurerName: insurerCalculated,
            policyNumber: policyCalculated,
        }, { excludeExtraneousValues: true });
    }
}
