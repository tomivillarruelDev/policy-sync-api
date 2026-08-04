import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { Quotation } from './entities/quotation.entity';
import { QuotationDto } from './dto/quotation.dto';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';

@Injectable()
export class QuotationsService extends BaseService<Quotation, QuotationDto> {
    constructor(
        @InjectRepository(Quotation)
        private readonly quotationsRepository: Repository<Quotation>,
        private readonly dataSource: DataSource,
    ) {
        super(quotationsRepository);
    }

    async create(createDto: CreateQuotationDto): Promise<QuotationDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Quotation);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as Quotation);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<QuotationDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as Quotation));
    }

    async findOne(id: string): Promise<QuotationDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as Quotation);
    }

    async update(id: string, updateDto: UpdateQuotationDto): Promise<QuotationDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Quotation);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Quotation with id ${id} not found`);
            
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

    private toDto(entity: Quotation): QuotationDto {
        return plainToInstance(QuotationDto, entity, { excludeExtraneousValues: true });
    }
}
