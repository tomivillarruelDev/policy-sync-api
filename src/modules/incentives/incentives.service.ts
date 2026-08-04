import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { Incentive } from './entities/incentive.entity';
import { IncentiveDto } from './dto/incentive.dto';
import { CreateIncentiveDto } from './dto/create-incentive.dto';
import { UpdateIncentiveDto } from './dto/update-incentive.dto';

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

        try {
            const repo = qr.manager.getRepository(Incentive);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as Incentive);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<IncentiveDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as Incentive));
    }

    async findOne(id: string): Promise<IncentiveDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as Incentive);
    }

    async update(id: string, updateDto: UpdateIncentiveDto): Promise<IncentiveDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Incentive);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Incentive with id ${id} not found`);
            
            Object.assign(entity, updateDto);
            await repo.save(entity);
            await qr.commitTransaction();
            return this.findOne(id);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    private toDto(entity: Incentive): IncentiveDto {
        return plainToInstance(IncentiveDto, entity, { excludeExtraneousValues: true });
    }
}
