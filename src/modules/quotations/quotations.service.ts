import { RequestContext } from 'src/common/context/request-context';
import { assertOwnClient, ownQuotationIds } from 'src/common/utils/agent-scope.util';
import { getClientName } from 'src/common/utils/client-name.util';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Quotation } from './entities/quotation.entity';
import { QuotationDto } from './dto/quotation.dto';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { QUOTATION_RELATIONS } from './constants/relations.constant';

@Injectable()
export class QuotationsService extends BaseService<Quotation, QuotationDto> {
    constructor(
        @InjectRepository(Quotation)
        private readonly quotationsRepository: Repository<Quotation>,
        private readonly dataSource: DataSource,
    ) {
        super(quotationsRepository);
    }

    protected override scope() {
        const agent = RequestContext.agentScope;
        return agent ? { id: ownQuotationIds() } : undefined;
    }

    async create(createDto: CreateQuotationDto): Promise<QuotationDto> {
        await assertOwnClient(this.dataSource.manager, createDto.clientId);
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(Quotation);

            const quotationNumber = createDto.quotationNumber || `QUO-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            const entity = repo.create({
                ...createDto,
                quotationNumber,
                status: createDto.status || 'DRAFT',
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

    async findAll(): Promise<QuotationDto[]> {
        const entities = await super.findAll({
            relations: QUOTATION_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as Quotation));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<QuotationDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: QUOTATION_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as Quotation)),
        };
    }

    async findOne(id: string): Promise<QuotationDto> {
        const entity = await super.findOne(id, {
            relations: QUOTATION_RELATIONS,
        });
        return this.toDto(entity as unknown as Quotation);
    }

    async update(id: string, updateDto: UpdateQuotationDto): Promise<QuotationDto> {
        await this.assertInScope(id);
        await assertOwnClient(this.dataSource.manager, updateDto.clientId);
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Quotation);
            const entity = await repo.findOne({
                where: { id },
                relations: QUOTATION_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`Quotation with id ${id} not found`);

            Object.assign(entity, updateDto);
            syncRelationIds(entity, updateDto, {
                clientId: 'client',
                insurerId: 'insurer',
                branchId: 'branch',
                productId: 'product',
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

    private toDto(entity: Quotation): QuotationDto {
        const clientCalculated = getClientName(entity.client) || entity.clientName || 'N/A';
        const insurerCalculated = entity.insurer?.legalPerson?.organizationName || entity.insurer?.legalPerson?.socialReason || entity.insurerName || 'N/A';
        const branchCalculated = entity.branch?.name || entity.branchName || 'N/A';
        const productCalculated = entity.product?.name || entity.productName || 'N/A';

        return plainToInstance(QuotationDto, {
            ...entity,
            clientName: clientCalculated,
            insurerName: insurerCalculated,
            branchName: branchCalculated,
            productName: productCalculated,
        }, { excludeExtraneousValues: true });
    }
}
