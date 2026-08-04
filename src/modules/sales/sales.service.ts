import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { Sale } from './entities/sale.entity';
import { SaleDto } from './dto/sale.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';

@Injectable()
export class SalesService extends BaseService<Sale, SaleDto> {
    constructor(
        @InjectRepository(Sale)
        private readonly salesRepository: Repository<Sale>,
        private readonly dataSource: DataSource,
    ) {
        super(salesRepository);
    }

    async create(createDto: CreateSaleDto): Promise<SaleDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Sale);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as Sale);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<SaleDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as Sale));
    }

    async findOne(id: string): Promise<SaleDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as Sale);
    }

    async update(id: string, updateDto: UpdateSaleDto): Promise<SaleDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Sale);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Sale with id ${id} not found`);
            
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

    private toDto(entity: Sale): SaleDto {
        return plainToInstance(SaleDto, entity, { excludeExtraneousValues: true });
    }
}
