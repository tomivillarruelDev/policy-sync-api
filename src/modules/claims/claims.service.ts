import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { ClaimStatus, normalizeClaimStatus } from './enums/claim-status.enum';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Claim } from './entities/claim.entity';
import { ClaimDto } from './dto/claim.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { CLAIM_RELATIONS } from './constants/relations.constant';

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

        let savedId: string;
        try {
            const repo = qr.manager.getRepository(Claim);
            
            const claimNumber = createDto.claimNumber || `CLM-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            let policyNumber = createDto.policyNumber;
            if (createDto.policyId && !policyNumber) {
                const foundPolicy = await qr.manager.getRepository('Policy').findOne({ where: { id: createDto.policyId } }) as any;
                if (foundPolicy) {
                    policyNumber = foundPolicy.policyNumber;
                }
            }

            const entity = repo.create({
                ...createDto,
                claimNumber,
                policyNumber,
                status: normalizeClaimStatus(createDto.status) || ClaimStatus.IN_PROGRESS,
                amountApproved: createDto.amountApproved || 0,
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

    async findAll(): Promise<ClaimDto[]> {
        const entities = await super.findAll({
            relations: CLAIM_RELATIONS,
        });
        return entities.map(item => this.toDto(item as unknown as Claim));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<ClaimDto>> {
        const result = await super.findAllPaginated(paginationDto, {
            relations: CLAIM_RELATIONS,
        });
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as Claim)),
        };
    }

    async findOne(id: string): Promise<ClaimDto> {
        const entity = await super.findOne(id, {
            relations: CLAIM_RELATIONS,
        });
        return this.toDto(entity as unknown as Claim);
    }

    async update(id: string, updateDto: UpdateClaimDto): Promise<ClaimDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(Claim);
            const entity = await repo.findOne({
                where: { id },
                relations: CLAIM_RELATIONS,
            });

            if (!entity) throw new NotFoundException(`Claim with id ${id} not found`);

            Object.assign(entity, updateDto);
            if (updateDto.status !== undefined) {
                entity.status = normalizeClaimStatus(updateDto.status) ?? entity.status;
            }
            syncRelationIds(entity, updateDto, {
                policyId: 'policy',
                clientId: 'client',
                reclamanteId: 'reclamante',
                insurerId: 'insurer',
                branchId: 'branch',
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

    private toDto(entity: Claim): ClaimDto {
        const getPersonName = (client?: any) => {
            if (!client) return null;
            if (client.realPerson) return `${client.realPerson.firstName} ${client.realPerson.lastName}`.trim();
            if (client.legalPerson) return client.legalPerson.organizationName || client.legalPerson.socialReason;
            return null;
        };

        const clientCalculated = getPersonName(entity.client) || entity.clientName || 'N/A';
        const reclamanteCalculated = getPersonName(entity.reclamante) || entity.reclamanteName || clientCalculated;
        const insurerCalculated = entity.insurer?.legalPerson?.organizationName || entity.insurer?.legalPerson?.socialReason || entity.insurerName || 'N/A';
        const branchCalculated = entity.branch?.name || entity.branchName || 'N/A';
        const policyCalculated = entity.policy?.policyNumber || entity.policyNumber || 'N/A';

        return plainToInstance(ClaimDto, {
            ...entity,
            clientName: clientCalculated,
            reclamanteName: reclamanteCalculated,
            insurerName: insurerCalculated,
            branchName: branchCalculated,
            policyNumber: policyCalculated,
            createdByName: entity.audit?.createdByName ?? null,
        }, { excludeExtraneousValues: true });
    }
}
