import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Sale } from './entities/sale.entity';
import { SaleDto } from './dto/sale.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { SALE_RELATIONS } from './constants/relations.constant';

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

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(Sale);

            const saleCode = createDto.saleCode || `LEAD-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            const entity = repo.create({
                ...createDto,
                saleCode,
                stage: createDto.stage || 'PROSPECT',
                probability: createDto.probability ?? 50,
                estimatedValue: createDto.estimatedValue ?? 0,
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

    async findAll(): Promise<SaleDto[]> {
        const entities = await super.findAll({
            relations: SALE_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as Sale));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<SaleDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: SALE_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as Sale)),
        };
    }

    async findOne(id: string): Promise<SaleDto> {
        const entity = await super.findOne(id, {
            relations: SALE_RELATIONS,
        });
        return this.toDto(entity as unknown as Sale);
    }

    async update(id: string, updateDto: UpdateSaleDto): Promise<SaleDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Sale);
            const entity = await repo.findOne({
                where: { id },
                relations: SALE_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`Lead/Sale with id ${id} not found`);

            Object.assign(entity, updateDto);
            syncRelationIds(entity, updateDto, {
                clientId: 'client',
                agentId: 'agent',
                branchId: 'branch',
                countryId: 'country',
                stateId: 'state',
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

    private toDto(entity: Sale): SaleDto {
        const getPersonName = (client?: any) => {
            if (!client) return null;
            if (client.realPerson) return `${client.realPerson.firstName} ${client.realPerson.lastName}`.trim();
            if (client.legalPerson) return client.legalPerson.companyName;
            return null;
        };

        const clientCalculated = getPersonName(entity.client) || entity.clientName || 'N/A';
        const agentCalculated = entity.agent?.realPerson ? `${entity.agent.realPerson.firstName} ${entity.agent.realPerson.lastName}`.trim() : entity.agentName || 'N/A';
        const branchCalculated = entity.branch?.name || entity.branchName || 'N/A';

        return plainToInstance(SaleDto, {
            ...entity,
            clientName: clientCalculated,
            agentName: agentCalculated,
            branchName: branchCalculated,
            countryId: entity.country?.id ?? entity.countryId ?? null,
            countryName: entity.country?.name ?? null,
            stateId: entity.state?.id ?? entity.stateId ?? null,
            stateName: entity.state?.name ?? null,
        }, { excludeExtraneousValues: true });
    }
}
