import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { Commission } from './entities/commission.entity';
import { CommissionDto } from './dto/commission.dto';
import { CreateCommissionDto } from './dto/create-commission.dto';
import { UpdateCommissionDto } from './dto/update-commission.dto';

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

        try {
            const repo = qr.manager.getRepository(Commission);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as Commission);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<CommissionDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as Commission));
    }

    async findOne(id: string): Promise<CommissionDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as Commission);
    }

    async update(id: string, updateDto: UpdateCommissionDto): Promise<CommissionDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Commission);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Commission with id ${id} not found`);
            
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

    private toDto(entity: Commission): CommissionDto {
        return plainToInstance(CommissionDto, entity, { excludeExtraneousValues: true });
    }
}
