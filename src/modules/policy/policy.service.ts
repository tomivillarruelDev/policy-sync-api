import { VISIBLE_POLICIES_SQL, visiblePolicyIds } from 'src/common/utils/agent-scope.util';
import { RequestContext } from 'src/common/context/request-context';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, EntityManager, In, MoreThan, Not, ObjectLiteral, QueryRunner, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';
import { BaseService } from '../../common/base/base.service';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
import { Policy } from './entities/policy.entity';
import { PolicyStatus } from './catalogs/policy-status/policy-status.entity';
import { PolicyInstallment } from './entities/policy-installment.entity';
import { PolicyInsuredVehicle } from './entities/policy-insured-vehicle.entity';
import { PolicyInsuredProperty } from './entities/policy-insured-property.entity';
import { PolicyDependent } from './entities/policy-dependent.entity';
import { PolicyBeneficiary } from './entities/policy-beneficiary.entity';
import { PolicyAdditionalCoverage } from './entities/policy-additional-coverage.entity';
import { PolicyEndorsement } from './entities/policy-endorsement.entity';
import { NOT_ISSUED, PolicyBillingService } from './policy-billing.service';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';
import { ChangeAgentDto } from './dto/change-agent.dto';
import { PolicyAgentChange } from './entities/policy-agent-change.entity';
import { CancelPolicyDto } from './dto/cancel-policy.dto';
import { PolicyDto } from './dto/policy.dto';
import { POLICY_CHILD_RELATIONS, POLICY_FIND_OPTIONS } from '../person/common/constants/relations.constant';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { generateAutoCode } from 'src/common/utils/code-generator.util';

/** Hoy, YYYY-MM-DD, en la hora del servidor. */
const localDay = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

@Injectable()
export class PolicyService extends BaseService<Policy, PolicyDto> {
  constructor(
    @InjectRepository(Policy)
    private readonly policyRepository: Repository<Policy>,
    private readonly dataSource: DataSource,
    private readonly billing: PolicyBillingService,
  ) {
    super(policyRepository);
  }

  protected override scope() {
    const agent = RequestContext.agentScope;
    return agent ? { id: visiblePolicyIds() } : undefined;
  }

  async create(createDto: CreatePolicyDto): Promise<PolicyDto> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const policyRepo = qr.manager.getRepository(Policy);

      // Validar unicidad del número de póliza
      const policyNumber = generateAutoCode('POL');
      const exists = await policyRepo.findOne({
        where: { policyNumber },
      });
      if (exists) {
        throw new BadRequestException(`Policy number ${policyNumber} already exists`);
      }

      // Separar campos escalares de relaciones e hijas
      const {
        vehicles, properties, dependents, beneficiaries,
        additionalCoverages, installments, endorsements,
        policyStatusId, policyCategoryId, clientId,
        agentId, insurerId, planId, previousPolicyId,
        groupId, referrerId, referrerName,
        policyNumber: _ignoredNumber,
        ...policyData
      } = createDto;

      // Crear y guardar póliza principal
      const policy = policyRepo.create({
        ...policyData,
        policyNumber
      });
      this.assignRelationIds(policy, createDto);
      const saved = await policyRepo.save(policy);

      if (previousPolicyId) await this.markAsRenewed(qr.manager, previousPolicyId, saved);

      // Guardar entidades hijas
      const r = this.getChildRepos(qr);
      if (vehicles?.length) await this.saveChildren(r.vehicle, vehicles, d => this.mapVehicle(d, saved.id));
      if (properties?.length) await this.saveChildren(r.property, properties, d => this.mapProperty(d, saved.id));
      if (dependents?.length) await this.saveChildren(r.dependent, dependents, d => this.mapDependent(d, saved.id));
      if (beneficiaries?.length) await this.saveChildren(r.beneficiary, beneficiaries, d => this.mapBeneficiary(d, saved.id));
      if (additionalCoverages?.length) await this.saveChildren(r.coverage, additionalCoverages, d => this.mapCoverage(d, saved.id));
      if (installments?.length) await this.saveChildren(r.installment, installments, d => this.mapInstallment(d, saved.id));
      if (endorsements?.length) await this.saveChildren(r.endorsement, endorsements, d => this.mapEndorsement(d, saved.id));

      await this.syncCancellation(qr.manager, saved.id);
      await this.billing.sync(qr.manager, saved.id, new Map());

      await qr.commitTransaction();
      return this.findOne(saved.id);
    } catch (error) {
      await qr.rollbackTransaction();
      handleDBErrors(error);
    } finally {
      await qr.release();
    }
  }


  async findAll(): Promise<PolicyDto[]> {
    return this.toDtos(await this.policyRepository.find({ ...POLICY_FIND_OPTIONS, where: this.scope(), order: { audit: { createdAt: 'DESC' }, id: 'ASC' } }));
  }

  async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<PolicyDto>> {
    const result = await super.findAllPaginated(paginationDto, POLICY_FIND_OPTIONS);
    return {
      ...result,
      data: await this.toDtos(result.data as unknown as Policy[]),
    };
  }

  async findLatest(limit: number = 10): Promise<PolicyDto[]> {
    const entities = await this.policyRepository.find({
      ...POLICY_FIND_OPTIONS,
      where: this.scope(),
      order: {
        audit: {
          createdAt: 'DESC',
        },
      },
      take: limit,
    });
    return this.toDtos(entities);
  }

  async findOne(id: string): Promise<PolicyDto> {
    const entity = await super.findOne(id, POLICY_FIND_OPTIONS);
    const [dto] = await this.toDtos([entity as unknown as Policy]);
    return dto;
  }

  private async toDtos(policies: Policy[]): Promise<PolicyDto[]> {
    await this.loadChildren(policies);
    return policies.map(policy => this.toDto(policy));
  }

  /** Carga las listas de cada póliza, una consulta por lista. */
  private async loadChildren(policies: Policy[]): Promise<void> {
    // Postgres admite hasta 65535 parámetros por consulta.
    const batchSize = 5000;
    const { relations, connection } = this.policyRepository.metadata;

    for (let start = 0; start < policies.length; start += batchSize) {
      const batch = new Map(policies.slice(start, start + batchSize).map(policy => [policy.id, policy]));

      await Promise.all(
        Object.entries(POLICY_CHILD_RELATIONS).map(async ([list, childRelations]) => {
          const relation = relations.find(r => r.propertyName === list)!;
          const children: any[] = await connection.getRepository(relation.type).find({
            where: { policy: { id: In([...batch.keys()]) } },
            relations: ['policy', ...childRelations],
            loadEagerRelations: false,
            // El formulario edita el primer vehículo o inmueble: el orden no puede variar.
            order: { audit: { createdAt: 'ASC' }, id: 'ASC' },
          });

          for (const policy of batch.values()) policy[list] = [];
          for (const { policy, ...child } of children) batch.get(policy.id)![list].push(child);
        }),
      );
    }

    for (const policy of policies) {
      policy.installments.sort((a, b) => a.installmentNumber - b.installmentNumber);
    }
  }

  async update(id: string, updateDto: UpdatePolicyDto): Promise<PolicyDto> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const policyRepo = qr.manager.getRepository(Policy);
      const policy = await policyRepo.findOne({
        where: { id },
        // Las relaciones que cambian las asigna `assignRelationIds`.
        loadEagerRelations: false,
        // Dos guardados simultáneos no pueden registrar el mismo cobro dos veces.
        lock: { mode: 'pessimistic_write' },
      });

      if (!policy) {
        throw new NotFoundException(`Policy with id ${id} not found`);
      }

      // Separar campos escalares de relaciones e hijas
      const {
        vehicles, properties, dependents, beneficiaries,
        additionalCoverages, installments, endorsements,
        policyStatusId, policyCategoryId, clientId,
        agentId, insurerId, planId, previousPolicyId,
        groupId, referrerId, referrerName,
        policyNumber: _ignoredNumber,
        ...updateData
      } = updateDto;

      const agentBefore = await this.findSeller(qr.manager, id);

      // Actualizar campos escalares
      Object.assign(policy, this.stripUndefined(updateData));
      this.assignRelationIds(policy, updateDto);
      await policyRepo.save(policy);

      if (updateDto.agentId) await this.recordAgentChange(qr.manager, id, agentBefore, updateDto.agentId);

      const installmentsBefore = await this.billing.snapshot(qr.manager, id);

      // Reemplazar entidades hijas
      const r = this.getChildRepos(qr);
      await this.replaceChildren(r.vehicle, id, vehicles, d => this.mapVehicle(d, id));
      await this.replaceChildren(r.property, id, properties, d => this.mapProperty(d, id));
      await this.replaceChildren(r.dependent, id, dependents, d => this.mapDependent(d, id));
      await this.replaceChildren(r.beneficiary, id, beneficiaries, d => this.mapBeneficiary(d, id));
      await this.replaceChildren(r.coverage, id, additionalCoverages, d => this.mapCoverage(d, id));
      await this.replaceChildren(r.installment, id, installments, d => this.mapInstallment(d, id));
      await this.replaceChildren(r.endorsement, id, endorsements, d => this.mapEndorsement(d, id));

      await this.syncCancellation(qr.manager, id);
      await this.billing.sync(qr.manager, id, installmentsBefore);

      await qr.commitTransaction();
      return this.findOne(id);
    } catch (error) {
      await qr.rollbackTransaction();
      handleDBErrors(error);
    } finally {
      await qr.release();
    }
  }


  /**
   * Listado liviano para poblar selects de póliza (siniestros, comisiones,
   * caja, renovaciones).
   *
   * `findAllPaginated` trae la póliza entera con todas sus relaciones: unos
   * 2 MB y varios segundos para mil registros. Los formularios patcheaban su
   * valor antes de que llegaran las opciones, así que el select quedaba vacío
   * y la póliza parecía no estar asociada. Acá se traen sólo id, número y
   * nombre del cliente.
   */
  async getDropdownOptions() {
    const agent = RequestContext.agentScope;
    const policies = await this.policyRepository.createQueryBuilder('policy')
      .leftJoin('policy.client', 'client')
      .leftJoin('client.realPerson', 'realPerson')
      .leftJoin('client.legalPerson', 'legalPerson')
      .select([
        'policy.id',
        'policy.policyNumber',
        'client.id',
        'realPerson.id',
        'realPerson.firstName',
        'realPerson.lastName',
        'legalPerson.id',
        'legalPerson.organizationName',
      ])
      .where(agent ? `policy.id IN (${VISIBLE_POLICIES_SQL})` : 'TRUE', { scopeAgent: agent })
      .orderBy('policy.policyNumber', 'ASC')
      .getMany();

    return policies.map(policy => {
      const client: any = (policy as any).client;
      const realPerson = client?.realPerson;
      const clientName = realPerson
        ? `${realPerson.firstName || ''} ${realPerson.lastName || ''}`.trim()
        : client?.legalPerson?.organizationName || '';

      return {
        id: policy.id,
        policyNumber: policy.policyNumber,
        clientName: clientName || null,
      };
    });
  }

  async remove(id: string): Promise<void> {
    const policy = await this.policyRepository.findOne({
      where: { id },
      relations: ['previousPolicy'],
      loadEagerRelations: false,
    });
    if (!policy) {
      throw new NotFoundException(`Policy with id ${id} not found`);
    }

    await this.dataSource.transaction(async manager => {
      await manager.softDelete(Policy, id);
      // Sin la renovación, la anterior deja de estar renovada.
      const previous = policy.previousPolicy;
      if (previous) {
        const isOver = new Date(previous.validityEnd).getTime() < Date.now();
        await this.changeStatus(manager, previous.id, 'RENEWED', isOver ? 'EXPIRED' : 'ACTIVE');
      }
    });
  }

  // ── Renovaciones ──

  /** Vigentes o vencidas hace poco que todavía no tienen una póliza que las renueve. */
  async findRenewals(): Promise<PolicyDto[]> {
    const day = 86_400_000;
    const policies = await this.policyRepository.find({
      ...POLICY_FIND_OPTIONS,
      where: {
        policyStatus: { slug: In(['ACTIVE', 'IN_GRACE', 'EXPIRED']) },
        validityEnd: Between(new Date(Date.now() - 90 * day), new Date(Date.now() + 365 * day)),
      },
      order: { validityEnd: 'ASC' },
    });
    const successors = await this.policyRepository.find({
      where: { previousPolicy: { id: In(policies.map(p => p.id)) } },
      relations: ['previousPolicy'],
      loadEagerRelations: false,
    });
    const renewed = new Set(successors.map(p => p.previousPolicy.id));

    return this.toDtos(policies.filter(p => !renewed.has(p.id)));
  }

  private async markAsRenewed(manager: EntityManager, previousId: string, successor: Policy): Promise<void> {
    // Bloqueada: dos altas a la vez no pueden renovar la misma póliza.
    const previous = await manager.findOne(Policy, {
      where: { id: previousId },
      loadEagerRelations: false,
      lock: { mode: 'pessimistic_write' },
    });
    if (!previous) throw new NotFoundException(`Policy with id ${previousId} not found`);

    const alreadyRenewed = await manager.exists(Policy, {
      where: { previousPolicy: { id: previousId }, id: Not(successor.id) },
      loadEagerRelations: false,
    });
    if (alreadyRenewed) throw new BadRequestException('POLICY_ALREADY_RENEWED');

    // Una renovación cotizada todavía no reemplaza a la anterior.
    const status = await manager.findOneBy(PolicyStatus, { id: successor.policyStatus.id });
    if (['QUOTED', 'CANCELLED'].includes(status?.slug ?? '')) return;
    await this.changeStatus(manager, previousId, null, 'RENEWED');
  }

  private async changeStatus(manager: EntityManager, id: string, from: string | null, to: string): Promise<void> {
    const statuses = await manager.findBy(PolicyStatus, { slug: In([from, to].filter(Boolean)) });
    const idOf = (slug: string) => statuses.find(s => s.slug === slug)?.id;
    const target = idOf(to);
    if (!target) return;
    await manager.update(
      Policy,
      { id, ...(from ? { policyStatus: { id: idOf(from) } } : {}) },
      { policyStatus: { id: target } },
    );
  }

  // ── Cambio de agente ──

  async findAgentChanges(policyId: string) {
    const changes = await this.dataSource.getRepository(PolicyAgentChange).find({
      where: { policyId },
      relations: ['previousAgent', 'newAgent'],
      order: { commissionFrom: 'DESC', audit: { createdAt: 'DESC' } },
    });
    const name = ({ realPerson }: PolicyAgentChange['newAgent']) => `${realPerson.firstName} ${realPerson.lastName}`.trim();
    return changes.map(({ previousAgent, newAgent, audit, policy: _policy, ...change }) => ({
      ...change,
      previousAgentName: name(previousAgent),
      newAgentName: name(newAgent),
      createdByName: audit.createdByName ?? null,
    }));
  }

  async changeAgent(id: string, { agentId, commissionFrom, notes }: ChangeAgentDto): Promise<PolicyDto> {
    await this.dataSource.transaction(async manager => {
      const policy = await manager.findOne(Policy, {
        where: { id },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!policy) throw new NotFoundException(`Policy with id ${id} not found`);

      const before = await this.findSeller(manager, id);
      if (before.agentId === agentId) throw new BadRequestException('SAME_AGENT');
      await manager.update(Policy, id, { agent: { id: agentId } });
      await this.recordAgentChange(manager, id, before, agentId, commissionFrom.slice(0, 10), notes);
    });
    return this.findOne(id);
  }

  private async findSeller(manager: EntityManager, id: string): Promise<{ agentId?: string; isIssued: boolean }> {
    const policy = await manager.findOneOrFail(Policy, {
      where: { id },
      relations: ['agent', 'policyStatus'],
      loadEagerRelations: false,
    });
    return { agentId: policy.agent?.id, isIssued: !NOT_ISSUED.includes(policy.policyStatus?.slug) };
  }

  /** Sin fecha (cambio desde el formulario) rige desde hoy. Antes de emitir no hay nada que repartir. */
  private async recordAgentChange(
    manager: EntityManager,
    policyId: string,
    before: { agentId?: string; isIssued: boolean },
    newAgentId: string,
    commissionFrom?: string,
    notes?: string,
  ): Promise<void> {
    if (!before.agentId || !before.isIssued || before.agentId === newAgentId) return;

    const last = await manager.findOne(PolicyAgentChange, { where: { policyId }, order: { commissionFrom: 'DESC' } });
    if (commissionFrom && last && commissionFrom < last.commissionFrom) {
      throw new BadRequestException('AGENT_CHANGE_BEFORE_LAST');
    }
    const today = localDay();
    await manager.save(manager.create(PolicyAgentChange, {
      policyId,
      previousAgentId: before.agentId,
      newAgentId,
      commissionFrom: commissionFrom ?? (last && last.commissionFrom > today ? last.commissionFrom : today),
      notes: notes || null,
    }));
  }

  // ── Cancelación ──

  async cancel(id: string, { date, reason, notes }: CancelPolicyDto): Promise<PolicyDto> {
    const day = date.slice(0, 10);
    // El cambio de estado es inmediato: no hay cancelaciones programadas.
    if (day > localDay()) throw new BadRequestException('CANCELLATION_DATE_IN_FUTURE');

    await this.dataSource.transaction(async manager => {
      const policy = await manager.findOne(Policy, {
        where: { id },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!policy) throw new NotFoundException(`Policy with id ${id} not found`);

      const cancelled = await manager.findOneByOrFail(PolicyStatus, { slug: 'CANCELLED' });
      const isCancelled = await manager.exists(Policy, {
        where: { id, policyStatus: { id: cancelled.id } },
        loadEagerRelations: false,
      });
      if (isCancelled) throw new BadRequestException('POLICY_ALREADY_CANCELLED');

      await manager.update(Policy, id, {
        policyStatus: { id: cancelled.id },
        cancellationReason: reason,
        cancellationNotes: notes || null,
      });
      await this.syncCancellation(manager, id, day);
    });
    return this.findOne(id);
  }

  /**
   * Al pasar a anulada, da de baja las cuotas impagas que vencen después de la
   * fecha: lo anterior se sigue debiendo. También cubre el cambio de estado
   * hecho desde el formulario. Si deja de estar anulada, limpia los datos.
   */
  private async syncCancellation(manager: EntityManager, id: string, date = localDay()): Promise<void> {
    const policy = await manager.findOneOrFail(Policy, {
      where: { id },
      relations: ['policyStatus'],
      loadEagerRelations: false,
    });

    if (policy.policyStatus?.slug !== 'CANCELLED') {
      if (policy.cancellationDate) {
        await manager.update(Policy, id, { cancellationDate: null, cancellationReason: null, cancellationNotes: null });
      }
      return;
    }
    if (policy.cancellationDate) return;

    await manager.update(Policy, id, { cancellationDate: date });
    await manager.update(
      PolicyInstallment,
      { policy: { id }, status: In(['PENDING', 'OVERDUE']), dueDate: MoreThan(date as any) },
      { status: 'CANCELLED' },
    );
  }

  // ── Pagos ──

  /** Todas las cuotas, con los datos de su póliza que muestra el listado de Pagos. */
  async findInstallments() {
    const agent = RequestContext.agentScope;
    const rows = await this.dataSource.getRepository(PolicyInstallment)
      .createQueryBuilder('installment')
      .innerJoin('installment.policy', 'policy')
      .innerJoin('policy.client', 'client')
      .leftJoin('client.realPerson', 'client_person')
      .leftJoin('client.legalPerson', 'client_org')
      .leftJoin('policy.agent', 'agent')
      .leftJoin('agent.realPerson', 'agent_person')
      .leftJoin('policy.insurer', 'insurer')
      .leftJoin('insurer.legalPerson', 'insurer_org')
      .select('installment.id', 'id')
      .addSelect('policy.id', 'policyId')
      .addSelect('policy.policyNumber', 'policyNumber')
      .addSelect("COALESCE(client_person.first_name || ' ' || client_person.last_name, client_org.organization_name)", 'clientName')
      .addSelect("agent_person.first_name || ' ' || agent_person.last_name", 'agentName')
      .addSelect('insurer_org.organizationName', 'insurerName')
      .addSelect('installment.installmentNumber', 'installmentNumber')
      .addSelect('installment.amount', 'amount')
      .addSelect('policy.currency', 'currency')
      .addSelect("to_char(installment.dueDate, 'YYYY-MM-DD')", 'dueDate')
      .addSelect("to_char(installment.paymentDate, 'YYYY-MM-DD')", 'paymentDate')
      // Pendiente y con la fecha pasada es vencida, aunque nadie la haya marcado.
      .addSelect(`CASE WHEN installment.status = 'PENDING' AND installment.dueDate < CURRENT_DATE
        THEN 'OVERDUE' ELSE installment.status END`, 'status')
      .where(agent ? `policy.id IN (${VISIBLE_POLICIES_SQL})` : 'TRUE', { scopeAgent: agent })
      // Primero lo que falta cobrar, de lo más viejo a lo más nuevo.
      .orderBy(`CASE WHEN installment.status IN ('PAID', 'CANCELLED') THEN 1 ELSE 0 END`, 'ASC')
      .addOrderBy('installment.dueDate', 'ASC')
      .addOrderBy('installment.id', 'ASC')
      .getRawMany();

    return rows.map(row => ({ ...row, amount: Number(row.amount) }));
  }

  async setInstallmentPaid(policyId: string, installmentId: string, paid: boolean): Promise<void> {
    await this.dataSource.transaction(async manager => {
      await manager.findOne(Policy, {
        where: { id: policyId },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      const installment = await manager.findOne(PolicyInstallment, {
        where: { id: installmentId, policy: { id: policyId } },
      });
      if (!installment) throw new NotFoundException(`Installment with id ${installmentId} not found`);
      if (installment.status === 'CANCELLED') throw new BadRequestException('INSTALLMENT_CANCELLED');
      if ((installment.status === 'PAID') === paid) return;

      const before = await this.billing.snapshot(manager, policyId);
      await manager.update(PolicyInstallment, installmentId, {
        status: paid ? 'PAID' : 'PENDING',
        paymentDate: paid ? new Date() : (null as any),
      });
      await this.billing.sync(manager, policyId, before);
    });
  }

  // Transformar entidad a DTO con IDs aplanados (Strict ID Pattern)
  private toDto(entity: Policy): PolicyDto {
    const dto = plainToInstance(PolicyDto, {
      ...entity,

      // Flat Catalog IDs + Names
      policyStatusId: entity.policyStatus?.id,
      policyStatusName: entity.policyStatus?.name,
      policyStatusNameEs: entity.policyStatus?.nameEs,
      policyStatusSlug: entity.policyStatus?.slug,
      policyCategoryId: entity.policyCategory?.id,
      policyCategoryName: entity.policyCategory?.name,

      // Flat Actor IDs
      clientId: entity.client?.id,
      agentId: entity.agent?.id,
      insurerId: entity.insurer?.id,
      planId: entity.plan?.id,
      productId: entity.plan?.product?.id,
      branchId: entity.plan?.product?.branch?.id,
      previousPolicyId: entity.previousPolicy?.id,
      groupId: entity.group?.id,
      groupName: entity.group?.name,
      plate: entity.insuredVehicles?.[0]?.plate ?? null,
      referrerId: entity.referrer?.id,
      referrerName: entity.referrerName,

      // Flat Display Names
      // El asegurado puede ser persona física o jurídica.
      clientName: entity.client?.realPerson
        ? `${entity.client.realPerson.firstName || ''} ${entity.client.realPerson.lastName || ''}`.trim() || undefined
        : entity.client?.legalPerson?.organizationName
        || entity.client?.legalPerson?.socialReason
        || undefined,
      agentName: entity.agent?.realPerson
        ? `${entity.agent.realPerson.firstName || ''} ${entity.agent.realPerson.lastName || ''}`.trim() || undefined
        : undefined,
      insurerName: entity.insurer?.legalPerson?.organizationName,
      branchName: entity.plan?.product?.branch?.name,
      productName: entity.plan?.product?.name,
      planName: entity.plan?.name,
    }, { excludeExtraneousValues: true });

    // Paso 2: Asignar arrays de riesgo FUERA de plainToInstance
    // para evitar que excludeExtraneousValues descarte sus propiedades
    dto.insuredVehicles = (entity.insuredVehicles || []).map(v => ({
      id: v.id,
      brand: v.brand,
      model: v.model,
      vehicleVersion: v.vehicleVersion,
      year: v.year,
      plate: v.plate,
      chassis: v.chassis,
      engine: v.engine,
      insuredValue: v.insuredValue,
      address: v.address,
      countryId: v.country?.id || null,
      usageTypeId: v.usageType?.id || null,
      vehicleTypeId: v.vehicleType?.id || null,
    })) as any;

    dto.insuredProperties = (entity.insuredProperties || []).map(p => ({
      id: p.id,
      street: p.street,
      streetNumber: p.streetNumber,
      zipCode: p.zipCode,
      apartment: p.apartment,
      floor: p.floor,
      isPermanentResidence: p.isPermanentResidence,
      totalSquareMeters: p.totalSquareMeters,
      builtSquareMeters: p.builtSquareMeters,
      hasAlarm: p.hasAlarm,
      hasReinforcedDoor: p.hasReinforcedDoor,
      windowBars: p.windowBars,
      buildingFireSum: p.buildingFireSum,
      contentFireSum: p.contentFireSum,
      theftSum: p.theftSum,
      cityId: p.city?.id || null,
      stateId: p.city?.state?.id || null,
      countryId: p.city?.state?.country?.id || null,
      propertyTypeId: p.propertyType?.id || null,
      roofMaterialId: p.roofMaterial?.id || null,
    })) as any;

    dto.dependents = (entity.dependents || []).map(d => ({
      id: d.id,
      deductible: d.deductible,
      status: d.status,
      notes: d.notes,
      realPersonId: d.realPerson?.id || null,
      realPersonName: d.realPerson?.firstName
        ? `${d.realPerson.firstName} ${d.realPerson.lastName || ''}`
        : null,
      relationTypeId: d.relationType?.id || null,
    })) as any;

    dto.beneficiaries = (entity.beneficiaries || []).map(b => ({
      id: b.id,
      percentage: b.percentage,
      realPersonId: b.realPerson?.id || null,
      realPersonName: b.realPerson?.firstName
        ? `${b.realPerson.firstName} ${b.realPerson.lastName || ''}`
        : null,
      relationTypeId: b.relationType?.id || null,
    })) as any;

    dto.additionalCoverages = (entity.additionalCoverages || []).map(c => ({
      id: c.id,
      riderId: c.rider?.id ?? c.riderId ?? null,
      coverageName: c.coverageName,
      percentage: c.percentage,
      insuredValue: c.insuredValue,
    })) as any;

    dto.installments = (entity.installments || []).map(i => ({
      id: i.id,
      installmentNumber: i.installmentNumber,
      dueDate: i.dueDate,
      amount: i.amount,
      status: i.status,
      paymentDate: i.paymentDate,
    })) as any;

    dto.endorsements = (entity.endorsements || []).map(e => ({
      id: e.id,
      endorsementNumber: e.endorsementNumber,
      endorsementType: e.endorsementType,
      description: e.description,
      effectiveDate: e.effectiveDate,
      premiumImpact: e.premiumImpact,
    })) as any;

    return dto;
  }

  // ══════════════════════════════════════════════════════════════
  // ── Private Helpers: Transaction & Child Entities
  // ══════════════════════════════════════════════════════════════

  /** Referencia FK shorthand: `{ id }` o `null` */
  private idRef(id: string | null | undefined): any {
    return id ? { id } : null;
  }

  /** Elimina claves `undefined` de un objeto para Object.assign seguro */
  private stripUndefined(obj: Record<string, any>): Record<string, any> {
    for (const key of Object.keys(obj)) {
      if (obj[key] === undefined) delete obj[key];
    }
    return obj;
  }

  /** Asigna relaciones FK por ID a una entidad Policy */
  /**
   * Aplica las claves foráneas del DTO sobre las relaciones de la póliza.
   *
   * Decide por presencia de la clave y no por si el valor es truthy: con
   * `if (agentId)` un PATCH con `agentId: null` no hacía nada y la API
   * respondía 200 sin desasociar. Mismo criterio que `syncRelationIds`.
   */
  private assignRelationIds(policy: Policy, dto: Partial<CreatePolicyDto>): void {
    const relaciones: Array<[keyof CreatePolicyDto, keyof Policy]> = [
      ['policyStatusId', 'policyStatus'],
      ['policyCategoryId', 'policyCategory'],
      ['clientId', 'client'],
      ['agentId', 'agent'],
      ['insurerId', 'insurer'],
      ['planId', 'plan'],
      ['previousPolicyId', 'previousPolicy'],
      ['groupId', 'group'],
      ['referrerId', 'referrer'],
    ];

    for (const [idKey, relKey] of relaciones) {
      if (!(idKey in dto)) continue;
      const id = dto[idKey] as string | undefined | null;
      (policy as any)[relKey] = id ? this.idRef(id) : null;
    }

    // `referrerName` es un escalar, no una relación: se desestructura junto a
    // las FKs para no reasignarlo por Object.assign, así que hay que copiarlo
    // acá o el nombre del referidor nunca se guardaba.
    if ('referrerName' in dto) {
      policy.referrerName = (dto.referrerName ?? null) as string;
    }
  }

  /** Obtiene repositorios de entidades hijas desde un QueryRunner */
  private getChildRepos(qr: QueryRunner) {
    return {
      vehicle: qr.manager.getRepository(PolicyInsuredVehicle),
      property: qr.manager.getRepository(PolicyInsuredProperty),
      dependent: qr.manager.getRepository(PolicyDependent),
      beneficiary: qr.manager.getRepository(PolicyBeneficiary),
      coverage: qr.manager.getRepository(PolicyAdditionalCoverage),
      installment: qr.manager.getRepository(PolicyInstallment),
      endorsement: qr.manager.getRepository(PolicyEndorsement),
    };
  }

  /** Guarda un array de entidades hijas (usado en create) */
  private async saveChildren<T extends ObjectLiteral>(
    repo: Repository<T>,
    items: any[],
    mapFn: (item: any) => any,
  ): Promise<void> {
    for (const { id: _ignoredId, ...item } of items) {
      await repo.save(repo.create(mapFn(item)));
    }
  }

  /**
   * Reemplaza entidades hijas (usado en update): actualiza las que vienen con
   * el id de una fila de esta póliza, inserta las nuevas y borra el resto.
   */
  private async replaceChildren<T extends ObjectLiteral>(
    repo: Repository<T>,
    policyId: string,
    items: any[] | undefined,
    mapFn: (item: any) => any,
  ): Promise<void> {
    if (items === undefined) return;
    const rows = await repo.find({ where: { policy: { id: policyId } } as any });
    const ownIds = new Set(rows.map((row: any) => row.id));
    const keptIds = new Set(items.map(item => item.id).filter(id => ownIds.has(id)));

    const removedIds = [...ownIds].filter(id => !keptIds.has(id));
    if (removedIds.length) await repo.delete(removedIds);

    for (const { id, ...item } of items) {
      const child = mapFn(item);
      await repo.save(repo.create(keptIds.has(id) ? { ...child, id } : child));
    }
  }

  // ── Child Entity Mappers ──

  private mapVehicle(data: any, policyId: string) {
    const { usageTypeId, vehicleTypeId, countryId, ...fields } = data;
    return {
      ...fields,
      policy: this.idRef(policyId),
      usageType: this.idRef(usageTypeId),
      vehicleType: this.idRef(vehicleTypeId),
      country: this.idRef(countryId),
    };
  }

  private mapProperty(data: any, policyId: string) {
    const { cityId, propertyTypeId, roofMaterialId, stateId, countryId, state, country, ...fields } = data;
    return {
      ...fields,
      policy: this.idRef(policyId),
      city: this.idRef(cityId),
      propertyType: this.idRef(propertyTypeId),
      roofMaterial: this.idRef(roofMaterialId),
    };
  }

  private mapDependent(data: any, policyId: string) {
    const { realPersonId, relationTypeId, ...fields } = data;
    return {
      ...fields,
      policy: this.idRef(policyId),
      realPerson: this.idRef(realPersonId),
      relationType: this.idRef(relationTypeId),
    };
  }

  private mapBeneficiary(data: any, policyId: string) {
    const { realPersonId, relationTypeId, ...fields } = data;
    return {
      ...fields,
      policy: this.idRef(policyId),
      realPerson: this.idRef(realPersonId),
      relationType: this.idRef(relationTypeId),
    };
  }

  private mapCoverage(data: any, policyId: string) {
    const { riderId, ...resto } = data ?? {};
    return {
      ...resto,
      policy: this.idRef(policyId),
      rider: riderId ? this.idRef(riderId) : null,
    };
  }

  private mapInstallment(data: any, policyId: string) {
    return { ...data, policy: this.idRef(policyId) };
  }

  private mapEndorsement(data: any, policyId: string) {
    return { ...data, policy: this.idRef(policyId) };
  }
}
