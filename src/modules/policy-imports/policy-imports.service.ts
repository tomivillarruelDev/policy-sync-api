import { BadRequestException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Workbook } from 'exceljs';
import { DataSource, Repository } from 'typeorm';
import { Agent } from '../agent/entities/agent.entity';
import { ClientsService } from '../clients/clients.service';
import { Gender } from '../person/entities/gender.entity';
import { Plan } from '../plan/entities/plan.entity';
import { PolicyCategory } from '../policy/catalogs/policy-category/policy-category.entity';
import { PolicyStatus } from '../policy/catalogs/policy-status/policy-status.entity';
import { Policy } from '../policy/entities/policy.entity';
import { PolicyService } from '../policy/policy.service';
import { IMPORT_FIELDS, ImportField, Mapping, RowError, suggestMapping, toDate, toGender, toNumber, toText } from './import-fields';
import { Cell, readImportFile } from './import-file';
import { ImportOptionsDto, RunImportDto } from './policy-import.dto';
import { Outcome, PolicyImport, RowResult } from './policy-import.entity';

type RowData = ReturnType<PolicyImportsService['readRow']>;

interface Context {
  options: ImportOptionsDto;
  insurerId: string;
  categoryId: string;
  activeId: string;
  expiredId: string;
  genders: Map<string, string>;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** 31/01 + 1 mes es 28/02, no 03/03. */
function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

@Injectable()
export class PolicyImportsService {
  constructor(
    @InjectRepository(PolicyImport) private readonly imports: Repository<PolicyImport>,
    private readonly dataSource: DataSource,
    private readonly policies: PolicyService,
    private readonly clients: ClientsService,
  ) {}

  async findAll() {
    const imports = await this.imports.find({ order: { audit: { createdAt: 'DESC' } }, take: 100 });
    return imports.map(({ id, fileName, created, updated, unchanged, failed, audit }) => ({
      id, fileName, created, updated, unchanged, failed, createdAt: audit.createdAt, createdByName: audit.createdByName,
    }));
  }

  async findResults(id: string): Promise<RowResult[]> {
    const found = await this.imports.findOneBy({ id });
    if (!found) throw new NotFoundException(`Import with id ${id} not found`);
    return found.results;
  }

  /** Archivo de ejemplo con los títulos que se reconocen solos. */
  async template(): Promise<Buffer> {
    const workbook = new Workbook();
    const sheet = workbook.addWorksheet('Pólizas');
    sheet.addRow(['Póliza', 'Nombre', 'Apellido', 'DNI', 'Email', 'Teléfono', 'Fecha de nacimiento', 'Género', 'Vigencia desde', 'Vigencia hasta',
      'Prima neta', 'Impuestos', 'Prima total', 'Suma asegurada', 'Cuotas', 'Patente', 'Marca', 'Modelo', 'Año']);
    sheet.addRow(['ABC-001', 'Ana', 'Ejemplo', '30111222', 'ana@example.com', '1144445555', new Date('1985-04-20'), 'F', new Date('2026-01-01'),
      new Date('2027-01-01'), 1000, 210, 1210, 500000, 12, 'AA123BB', 'Ford', 'Ka', 2020]);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach(column => (column.width = 20));
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async preview(fileName: string, content: Buffer) {
    const { headers, rows } = await readImportFile(fileName, content);
    const previous = await this.imports.createQueryBuilder('import')
      .where('import.headers = :headers::jsonb', { headers: JSON.stringify(headers) })
      .orderBy('import.created_at', 'DESC')
      .getOne();
    return {
      headers,
      total: rows.length,
      sample: rows.slice(0, 5).map(({ cells }) => headers.map((_, index) => cells[index] ?? null)),
      mapping: previous?.mapping ?? suggestMapping(headers),
      options: previous?.options ?? null,
    };
  }

  /** Cada fila se guarda por separado: una con error no frena a las demás. */
  async run(fileName: string, content: Buffer, { mapping, options, dryRun }: RunImportDto) {
    const { headers, rows } = await readImportFile(fileName, content);
    this.assertMapping(mapping, headers.length);
    const context = await this.loadContext(options);

    const results: RowResult[] = [];
    const seen = new Set<string>();
    for (const { line, cells } of rows) {
      const cell = (field: ImportField): Cell | undefined => (mapping[field] === undefined ? undefined : cells[mapping[field]]);
      const result = {
        line,
        policyNumber: toText(cell('policyNumber')),
        name: toText(cell('fullName')) ?? ([toText(cell('firstName')), toText(cell('lastName'))].filter(Boolean).join(' ') || null),
      };
      try {
        const data = this.readRow(cell, options);
        if (seen.has(data.policyNumber)) throw new RowError('REPEATED_IN_FILE');
        seen.add(data.policyNumber);
        results.push({ ...result, outcome: await this.saveRow(data, context, dryRun) });
      } catch (error) {
        results.push({ ...result, outcome: 'FAILED', message: this.describe(error) });
      }
    }

    const count = (outcome: Outcome) => results.filter(r => r.outcome === outcome).length;
    const summary = { created: count('CREATED'), updated: count('UPDATED'), unchanged: count('UNCHANGED'), failed: count('FAILED') };
    if (dryRun) return { ...summary, results };

    const { id } = await this.imports.save(this.imports.create({ fileName, ...summary, results, headers, mapping, options }));
    return { id, ...summary, results };
  }

  private assertMapping(mapping: Mapping, columns: number): void {
    for (const [field, column] of Object.entries(mapping)) {
      if (!(field in IMPORT_FIELDS) || !Number.isInteger(column) || column < 0 || column >= columns) {
        throw new BadRequestException('INVALID_IMPORT_OPTIONS');
      }
    }
    const has = (field: ImportField) => mapping[field] !== undefined;
    const isComplete = has('policyNumber') && has('identification') && has('validityStart')
      && (has('fullName') || has('firstName')) && (has('netPremium') || has('totalPremium'));
    if (!isComplete) throw new BadRequestException('IMPORT_MAPPING_INCOMPLETE');
  }

  private async loadContext(options: ImportOptionsDto): Promise<Context> {
    const { manager } = this.dataSource;
    const plan = await manager.findOne(Plan, {
      where: { id: options.planId },
      relations: ['product', 'product.branch', 'product.branch.insurer'],
      loadEagerRelations: false,
    });
    const insurerId = plan?.product?.branch?.insurer?.id;
    if (!insurerId || !(await manager.existsBy(Agent, { id: options.agentId }))) throw new BadRequestException('INVALID_IMPORT_OPTIONS');

    const [category, active, expired, genders] = await Promise.all([
      manager.findOneByOrFail(PolicyCategory, { slug: options.groupId ? 'GROUP' : 'INDIVIDUAL' }),
      manager.findOneByOrFail(PolicyStatus, { slug: 'ACTIVE' }),
      manager.findOneByOrFail(PolicyStatus, { slug: 'EXPIRED' }),
      manager.find(Gender),
    ]);
    return { options, insurerId, categoryId: category.id, activeId: active.id, expiredId: expired.id, genders: new Map(genders.map(g => [g.slug, g.id])) };
  }

  private readRow(cell: (field: ImportField) => Cell | undefined, { dateFormat, installments }: ImportOptionsDto) {
    const required = <T>(value: T | null, field: ImportField): T => {
      if (value === null) throw new RowError(`MISSING_VALUE:${field}`);
      return value;
    };
    const amount = (field: ImportField) => {
      const value = toNumber(cell(field), field);
      if (value !== null && value < 0) throw new RowError(`INVALID_NUMBER:${field}`);
      return value === null ? null : round(value);
    };

    const validityStart = required(toDate(cell('validityStart'), 'validityStart', dateFormat), 'validityStart');
    const validityEnd = toDate(cell('validityEnd'), 'validityEnd', dateFormat) ?? addMonths(validityStart, 12);
    if (validityEnd <= validityStart) throw new RowError('END_BEFORE_START');

    const tax = amount('taxAmount');
    const net = amount('netPremium');
    const total = amount('totalPremium') ?? (net === null ? null : round(net + (tax ?? 0)));
    const totalPremium = required(total, 'totalPremium');
    const netPremium = net ?? round(totalPremium - (tax ?? 0));
    if (netPremium < 0 || netPremium > totalPremium) throw new RowError('INVALID_PREMIUM');

    const quotas = toNumber(cell('installments'), 'installments') ?? installments ?? 0;
    if (!Number.isInteger(quotas) || quotas < 0 || quotas > 24) throw new RowError('INVALID_NUMBER:installments');

    const fullName = toText(cell('fullName'));
    const firstName = toText(cell('firstName'));
    if (!fullName && !firstName) throw new RowError('MISSING_VALUE:fullName');

    return {
      policyNumber: required(toText(cell('policyNumber')), 'policyNumber'),
      // Puntos y espacios no son parte del número: 30.111.222 y 30111222 son la misma persona.
      identification: required(toText(cell('identification'))?.replace(/[.\s]/g, '') || null, 'identification'),
      name: firstName ? { firstName, lastName: toText(cell('lastName')) ?? '' } : this.splitName(fullName!),
      fullName: fullName ?? [firstName, toText(cell('lastName'))].filter(Boolean).join(' '),
      email: toText(cell('email')),
      phone: toText(cell('phone')),
      birthDate: toDate(cell('birthDate'), 'birthDate', dateFormat),
      gender: toGender(cell('gender')),
      validityStart, validityEnd, netPremium, totalPremium,
      taxAmount: tax ?? round(totalPremium - netPremium),
      sumInsured: amount('sumInsured'),
      installments: quotas,
      vehicle: {
        plate: toText(cell('plate')), brand: toText(cell('brand')), model: toText(cell('model')), year: toNumber(cell('year'), 'year'),
      },
    };
  }

  /** "Pérez, Ana" o "Ana Pérez". */
  private splitName(name: string): { firstName: string; lastName: string } {
    if (name.includes(',')) {
      const [lastName, firstName] = name.split(',').map(part => part.trim());
      return { firstName, lastName };
    }
    const [firstName, ...rest] = name.split(/\s+/);
    return { firstName, lastName: rest.join(' ') };
  }

  private async saveRow(data: RowData, context: Context, dryRun: boolean): Promise<Outcome> {
    const { insurerId } = context;
    const existing = await this.dataSource.manager.findOne(Policy, {
      where: { insurerPolicyNumber: data.policyNumber, insurer: { id: insurerId } },
      loadEagerRelations: false,
    });

    if (existing) {
      const changes = this.changesOf(existing, data);
      if (!Object.keys(changes).length) return 'UNCHANGED';
      if (!dryRun) await this.policies.update(existing.id, changes);
      return 'UPDATED';
    }
    if (dryRun) return 'CREATED';

    const clientId = (await this.findClient(data, context)) ?? (await this.createClient(data, context));
    await this.createPolicy(clientId, data, context);
    return 'CREATED';
  }

  /** Sólo vigencia e importes: el resto pudo corregirse a mano en el sistema. */
  private changesOf(policy: Policy, data: RowData) {
    const changes: Record<string, string | number> = {};
    for (const key of ['validityStart', 'validityEnd'] as const) {
      if (String(policy[key]) !== data[key]) changes[key] = data[key];
    }
    for (const key of ['netPremium', 'taxAmount', 'totalPremium', 'sumInsured'] as const) {
      const value = data[key];
      if (value !== null && Number(policy[key]) !== value) changes[key] = value;
    }
    return changes;
  }

  private async findClient({ identification }: RowData, { options }: Context): Promise<string | undefined> {
    const [client] = await this.dataSource.query(`
      SELECT c.id FROM clients c
      LEFT JOIN real_people r ON r.id = c.real_person_id
      LEFT JOIN legal_people l ON l.id = c.legal_person_id
      JOIN identification i ON i.person_id = COALESCE(r.person_id, l.person_id)
      WHERE i.type_id = $1 AND regexp_replace(i.value, '[.\\s]', '', 'g') = $2 AND c.deleted_at IS NULL
      LIMIT 1`, [options.identificationTypeId, identification]);
    return client?.id;
  }

  private async createClient(data: RowData, { options, genders }: Context): Promise<string> {
    const client = await this.clients.create({
      personType: options.personType,
      ...(options.personType === 'LEGAL' ? { organizationName: data.fullName } : {
        ...data.name, birthDate: data.birthDate ?? undefined, genderId: genders.get(data.gender ?? ''),
      }),
      emails: data.email ? [{ account: data.email }] : [],
      phoneNumbers: data.phone ? [{ number: data.phone }] : [],
      identifications: [{ typeId: options.identificationTypeId, value: data.identification }],
      addresses: [],
    } as any);
    return client.id;
  }

  private async createPolicy(clientId: string, data: RowData, { options, insurerId, categoryId, activeId, expiredId }: Context): Promise<void> {
    const isOver = data.validityEnd < new Date().toISOString().slice(0, 10);
    const { plate, brand, model, year } = data.vehicle;
    const quota = data.installments ? Math.floor((data.totalPremium * 100) / data.installments) / 100 : 0;

    await this.policies.create({
      insurerPolicyNumber: data.policyNumber,
      policyStatusId: isOver ? expiredId : activeId,
      policyCategoryId: categoryId,
      clientId,
      insurerId,
      agentId: options.agentId,
      planId: options.planId,
      groupId: options.groupId ?? undefined,
      currency: options.currency,
      issuedDate: data.validityStart,
      validityStart: data.validityStart,
      validityEnd: data.validityEnd,
      renewalDate: data.validityEnd,
      netPremium: data.netPremium,
      taxAmount: data.taxAmount,
      totalPremium: data.totalPremium,
      sumInsured: data.sumInsured ?? undefined,
      numberOfInstallments: data.installments || 1,
      vehicles: plate || brand ? [{ plate, brand, model, year }] : [],
      installments: Array.from({ length: data.installments }, (_, index) => ({
        installmentNumber: index + 1,
        dueDate: addMonths(data.validityStart, index),
        // La última absorbe los centavos del redondeo.
        amount: index === data.installments - 1 ? round(data.totalPremium - quota * index) : quota,
        status: 'PENDING',
      })),
    } as any);
  }

  private describe(error: any): string {
    if (error instanceof RowError) return error.message;
    if (error instanceof HttpException) {
      const { message } = error.getResponse() as any;
      return Array.isArray(message) ? message[0] : message ?? error.message;
    }
    console.error('[IMPORT]', error);
    return 'UNEXPECTED_ERROR';
  }
}
