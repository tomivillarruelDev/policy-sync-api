import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { CashFlow } from './entities/cash-flow.entity';
import { CashFlowDto } from './dto/cash-flow.dto';
import { CreateCashFlowDto } from './dto/create-cash-flow.dto';
import { UpdateCashFlowDto } from './dto/update-cash-flow.dto';

@Injectable()
export class CashFlowsService extends BaseService<CashFlow, CashFlowDto> {
    constructor(
        @InjectRepository(CashFlow)
        private readonly cashFlowsRepository: Repository<CashFlow>,
        private readonly dataSource: DataSource,
    ) {
        super(cashFlowsRepository);
    }

    async create(createDto: CreateCashFlowDto): Promise<CashFlowDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(CashFlow);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as CashFlow);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<CashFlowDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as CashFlow));
    }

    async findOne(id: string): Promise<CashFlowDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as CashFlow);
    }

    async update(id: string, updateDto: UpdateCashFlowDto): Promise<CashFlowDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(CashFlow);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`CashFlow with id ${id} not found`);
            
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

    private toDto(entity: CashFlow): CashFlowDto {
        return plainToInstance(CashFlowDto, entity, { excludeExtraneousValues: true });
    }
}
