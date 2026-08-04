import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { Claim } from './entities/claim.entity';
import { ClaimDto } from './dto/claim.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';

@Injectable()
export class ClaimsService extends BaseService<Claim, ClaimDto> {
    constructor(
        @InjectRepository(Claim)
        private readonly claimsRepository: Repository<Claim>,
        private readonly dataSource: DataSource,
    ) {
        super(claimsRepository);
    }

    async create(createDto: CreateClaimDto): Promise<ClaimDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Claim);
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as Claim);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<ClaimDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as Claim));
    }

    async findOne(id: string): Promise<ClaimDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as Claim);
    }

    async update(id: string, updateDto: UpdateClaimDto): Promise<ClaimDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Claim);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Claim with id ${id} not found`);
            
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

    private toDto(entity: Claim): ClaimDto {
        return plainToInstance(ClaimDto, entity, { excludeExtraneousValues: true });
    }
}
