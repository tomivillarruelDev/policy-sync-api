import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Incentive } from './entities/incentive.entity';
import { IncentiveDto } from './dto/incentive.dto';
import { CreateIncentiveDto } from './dto/create-incentive.dto';
import { UpdateIncentiveDto } from './dto/update-incentive.dto';
import { INCENTIVE_RELATIONS } from './constants/relations.constant';

@Injectable()
export class IncentivesService extends BaseService<Incentive, IncentiveDto> {
    constructor(
        @InjectRepository(Incentive)
        private readonly incentivesRepository: Repository<Incentive>,
        private readonly dataSource: DataSource,
    ) {
        super(incentivesRepository);
    }

    async create(createDto: CreateIncentiveDto): Promise<IncentiveDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(Incentive);

            const entity = repo.create({
                ...createDto,
                currentAmount: createDto.currentAmount ?? 0,
                status: createDto.status || 'ACTIVE',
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

    async findAll(): Promise<IncentiveDto[]> {
        const entities = await super.findAll({
            relations: INCENTIVE_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as Incentive));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<IncentiveDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: INCENTIVE_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as Incentive)),
        };
    }

    async findOne(id: string): Promise<IncentiveDto> {
        const entity = await super.findOne(id, {
            relations: INCENTIVE_RELATIONS,
        });
        return this.toDto(entity as unknown as Incentive);
    }

    async update(id: string, updateDto: UpdateIncentiveDto): Promise<IncentiveDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Incentive);
            const entity = await repo.findOne({
                where: { id },
                relations: INCENTIVE_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`Incentive with id ${id} not found`);

            Object.assign(entity, updateDto);
            // La relación `agent` viene cargada por INCENTIVE_RELATIONS y al
            // guardar le gana a la columna agent_id: sin esto, cambiar el
            // agente respondía 200 y no guardaba nada.
            syncRelationIds(entity, updateDto, { agentId: 'agent' });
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

    private toDto(entity: Incentive): IncentiveDto {
        const agentCalculated = entity.agent?.realPerson ? `${entity.agent.realPerson.firstName} ${entity.agent.realPerson.lastName}`.trim() : entity.agentName || 'N/A';

        return plainToInstance(IncentiveDto, {
            ...entity,
            agentName: agentCalculated,
        }, { excludeExtraneousValues: true });
    }
}
