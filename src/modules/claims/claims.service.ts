import { visiblePolicyIds } from 'src/common/utils/agent-scope.util';
import { RequestContext } from 'src/common/context/request-context';
import { getClientName } from 'src/common/utils/client-name.util';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, EntityTarget, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { syncRelationIds } from 'src/common/utils/relation-sync.util';
import { ClaimStatus, normalizeClaimStatus } from './enums/claim-status.enum';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Claim } from './entities/claim.entity';
import { ClaimProcedure } from './entities/claim-procedure.entity';
import { ClaimInvoice } from './entities/claim-invoice.entity';
import { ClaimRequirement } from './entities/claim-requirement.entity';
import { ClaimDetailsDto } from './dto/claim-details.dto';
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

    protected override scope() {
        const agent = RequestContext.agentScope;
        return agent ? { policyId: visiblePolicyIds() } : undefined;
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
            await this.syncTotals(qr.manager, id);
            await qr.commitTransaction();
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
        return this.findOne(id);
    }

    // ── Trámites, facturas y requisitos ──

    async findDetails(id: string) {
        await this.assertInScope(id);
        const claim = await this.claimsRepository.findOne({ where: { id }, relations: ['policy'], loadEagerRelations: false });
        if (!claim) throw new NotFoundException(`Claim with id ${id} not found`);

        const { manager } = this.claimsRepository;
        const [procedures, invoices, requirements] = await Promise.all([
            this.findChildren(manager, ClaimProcedure, id),
            this.findChildren(manager, ClaimInvoice, id),
            this.findChildren(manager, ClaimRequirement, id),
        ]);
        const plain = ({ audit: _audit, position: _position, ...row }: any) => row;

        return {
            currency: claim.policy?.currency ?? null,
            sumInsured: claim.policy?.sumInsured != null ? Number(claim.policy.sumInsured) : null,
            procedures: procedures.map(plain).map(p => ({
                ...p,
                amountClaimed: Number(p.amountClaimed),
                deductible: Number(p.deductible),
                amountApproved: Number(p.amountApproved),
            })),
            invoices: invoices.map(plain).map(i => ({ ...i, amount: Number(i.amount) })),
            requirements: requirements.map(plain),
        };
    }

    async saveDetails(id: string, dto: ClaimDetailsDto) {
        // Aprobado y deducible salen de lo reclamado: no pueden superarlo.
        if (dto.procedures.some(p => Math.round((p.amountApproved + p.deductible - p.amountClaimed) * 100) > 0)) {
            throw new BadRequestException('CLAIM_AMOUNTS_EXCEEDED');
        }

        await this.dataSource.transaction(async manager => {
            const claim = await manager.findOne(Claim, {
                where: { id },
                loadEagerRelations: false,
                lock: { mode: 'pessimistic_write' },
            });
            if (!claim) throw new NotFoundException(`Claim with id ${id} not found`);

            await this.replaceChildren(manager, ClaimProcedure, id, dto.procedures);
            await this.replaceChildren(manager, ClaimInvoice, id, dto.invoices);
            await this.replaceChildren(manager, ClaimRequirement, id, dto.requirements);
            await this.syncTotals(manager, id);
        });
        return this.findDetails(id);
    }

    private findChildren(manager: EntityManager, target: EntityTarget<any>, claimId: string): Promise<any[]> {
        return manager.find(target, {
            where: { claim: { id: claimId } },
            order: { position: 'ASC', id: 'ASC' },
        });
    }

    private async replaceChildren(
        manager: EntityManager, target: EntityTarget<any>, claimId: string, items: Array<{ id?: string }>,
    ): Promise<void> {
        const ownIds = (await this.findChildren(manager, target, claimId)).map(row => row.id);
        const removed = ownIds.filter(id => !items.some(item => item.id === id));
        if (removed.length) await manager.delete(target, removed);

        for (const [position, { id, ...item }] of items.entries()) {
            // Un id que no es de este siniestro se ignora: entra como fila nueva.
            const ownId = ownIds.includes(id) ? { id } : {};
            await manager.save(target, { ...item, ...ownId, position, claim: { id: claimId } });
        }
    }

    /** Con trámites cargados, los importes del siniestro son su suma. */
    private async syncTotals(manager: EntityManager, id: string): Promise<void> {
        const procedures = await this.findChildren(manager, ClaimProcedure, id);
        if (!procedures.length) return;
        const total = (key: string) => procedures.reduce((sum, p) => sum + Math.round(Number(p[key]) * 100), 0) / 100;
        await manager.update(Claim, id, { amountClaimed: total('amountClaimed'), amountApproved: total('amountApproved') });
    }

    private toDto(entity: Claim): ClaimDto {
        const clientCalculated = getClientName(entity.client) || entity.clientName || 'N/A';
        const reclamanteCalculated = getClientName(entity.reclamante) || entity.reclamanteName || clientCalculated;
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
