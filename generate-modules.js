const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src', 'modules');

const modules = [
    {
        name: 'claims',
        entityName: 'Claim',
        tableName: 'claims',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'claim_number', unique: true })
    claimNumber: string;

    @Column({ name: 'policy_id', type: 'uuid', nullable: true })
    policyId: string;

    @Column({ name: 'client_name' })
    clientName: string;

    @Column({ name: 'insurer_name' })
    insurerName: string;

    @Column({ name: 'incident_date', type: 'timestamp' })
    incidentDate: Date;

    @Column({ name: 'claim_date', type: 'timestamp' })
    claimDate: Date;

    @Column({ name: 'amount_claimed', type: 'numeric', precision: 10, scale: 2 })
    amountClaimed: number;

    @Column({ name: 'amount_approved', type: 'numeric', precision: 10, scale: 2, default: 0 })
    amountApproved: number;

    @Column({ name: 'status' })
    status: string;

    @Column({ name: 'description', type: 'text' })
    description: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'commissions',
        entityName: 'Commission',
        tableName: 'commissions',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'commission_code', unique: true })
    commissionCode: string;

    @Column({ name: 'policy_number' })
    policyNumber: string;

    @Column({ name: 'agent_name' })
    agentName: string;

    @Column({ name: 'insurer_name' })
    insurerName: string;

    @Column({ name: 'premium_amount', type: 'numeric', precision: 10, scale: 2 })
    premiumAmount: number;

    @Column({ name: 'percentage', type: 'numeric', precision: 5, scale: 2 })
    percentage: number;

    @Column({ name: 'commission_amount', type: 'numeric', precision: 10, scale: 2 })
    commissionAmount: number;

    @Column({ name: 'status' })
    status: string;

    @Column({ name: 'due_date', type: 'timestamp' })
    dueDate: Date;

    @Column({ name: 'payment_date', type: 'timestamp', nullable: true })
    paymentDate: Date;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'incentives',
        entityName: 'Incentive',
        tableName: 'incentives',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'title' })
    title: string;

    @Column({ name: 'description', type: 'text' })
    description: string;

    @Column({ name: 'agent_name' })
    agentName: string;

    @Column({ name: 'target_amount', type: 'numeric', precision: 10, scale: 2 })
    targetAmount: number;

    @Column({ name: 'current_amount', type: 'numeric', precision: 10, scale: 2, default: 0 })
    currentAmount: number;

    @Column({ name: 'reward_amount', type: 'numeric', precision: 10, scale: 2 })
    rewardAmount: number;

    @Column({ name: 'start_date', type: 'timestamp' })
    startDate: Date;

    @Column({ name: 'end_date', type: 'timestamp' })
    endDate: Date;

    @Column({ name: 'status' })
    status: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'cash-flow',
        entityName: 'CashFlow',
        tableName: 'cash_flows',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'movement_code', unique: true })
    movementCode: string;

    @Column({ name: 'type' })
    type: string;

    @Column({ name: 'concept' })
    concept: string;

    @Column({ name: 'amount', type: 'numeric', precision: 10, scale: 2 })
    amount: number;

    @Column({ name: 'category' })
    category: string;

    @Column({ name: 'payment_method' })
    paymentMethod: string;

    @Column({ name: 'reference_number', nullable: true })
    referenceNumber: string;

    @Column({ name: 'movement_date', type: 'timestamp' })
    movementDate: Date;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'sales',
        entityName: 'Sale',
        tableName: 'sales',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'sale_code', unique: true })
    saleCode: string;

    @Column({ name: 'client_name' })
    clientName: string;

    @Column({ name: 'agent_name' })
    agentName: string;

    @Column({ name: 'branch_name' })
    branchName: string;

    @Column({ name: 'estimated_value', type: 'numeric', precision: 10, scale: 2 })
    estimatedValue: number;

    @Column({ name: 'stage' })
    stage: string;

    @Column({ name: 'probability', type: 'numeric', precision: 5, scale: 2 })
    probability: number;

    @Column({ name: 'closing_date', type: 'timestamp', nullable: true })
    closingDate: Date;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'quotations',
        entityName: 'Quotation',
        tableName: 'quotations',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'quotation_number', unique: true })
    quotationNumber: string;

    @Column({ name: 'client_name' })
    clientName: string;

    @Column({ name: 'insurer_name' })
    insurerName: string;

    @Column({ name: 'branch_name' })
    branchName: string;

    @Column({ name: 'product_name' })
    productName: string;

    @Column({ name: 'estimated_premium', type: 'numeric', precision: 10, scale: 2 })
    estimatedPremium: number;

    @Column({ name: 'valid_until', type: 'timestamp' })
    validUntil: Date;

    @Column({ name: 'status' })
    status: string;

    @Column({ name: 'notes', type: 'text', nullable: true })
    notes: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    },
    {
        name: 'setting',
        entityName: 'SystemSetting',
        tableName: 'system_settings',
        fields: `
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'key', unique: true })
    key: string;

    @Column({ name: 'value', type: 'text' })
    value: string;

    @Column({ name: 'category' })
    category: string;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
`
    }
];

function generateFiles(mod) {
    const modDir = path.join(srcDir, mod.name);
    fs.mkdirSync(modDir, { recursive: true });

    // entities dir
    fs.mkdirSync(path.join(modDir, 'entities'), { recursive: true });
    const entityPath = path.join(modDir, 'entities', \`\${mod.name}.entity.ts\`);
    fs.writeFileSync(entityPath, \`import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('\${mod.tableName}')
export class \${mod.entityName} {
\${mod.fields}
}
\`);

    // dto dir
    fs.mkdirSync(path.join(modDir, 'dto'), { recursive: true });
    
    // Create DTO
    fs.writeFileSync(path.join(modDir, 'dto', \`create-\${mod.name}.dto.ts\`), \`import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class Create\${mod.entityName}Dto {
    @IsOptional()
    @IsString()
    dummyField?: string;
}
\`);

    // Update DTO
    fs.writeFileSync(path.join(modDir, 'dto', \`update-\${mod.name}.dto.ts\`), \`import { PartialType } from '@nestjs/mapped-types';
import { Create\${mod.entityName}Dto } from './create-\${mod.name}.dto';

export class Update\${mod.entityName}Dto extends PartialType(Create\${mod.entityName}Dto) {}
\`);

    // DTO
    fs.writeFileSync(path.join(modDir, 'dto', \`\${mod.name}.dto.ts\`), \`import { Expose } from 'class-transformer';

export class \${mod.entityName}Dto {
    @Expose()
    id: string;
}
\`);

    // Service
    fs.writeFileSync(path.join(modDir, \`\${mod.name}.service.ts\`), \`import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

import { \${mod.entityName} } from './entities/\${mod.name}.entity';
import { \${mod.entityName}Dto } from './dto/\${mod.name}.dto';
import { Create\${mod.entityName}Dto } from './dto/create-\${mod.name}.dto';
import { Update\${mod.entityName}Dto } from './dto/update-\${mod.name}.dto';

@Injectable()
export class \${mod.entityName}sService extends BaseService<\${mod.entityName}, \${mod.entityName}Dto> {
    constructor(
        @InjectRepository(\${mod.entityName})
        private readonly repository: Repository<\${mod.entityName}>,
        private readonly dataSource: DataSource,
    ) {
        super(repository);
    }

    async create(createDto: Create\${mod.entityName}Dto): Promise<\${mod.entityName}Dto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(\${mod.entityName});
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<\${mod.entityName}Dto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as \${mod.entityName}));
    }

    async findOne(id: string): Promise<\${mod.entityName}Dto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as \${mod.entityName});
    }

    async update(id: string, updateDto: Update\${mod.entityName}Dto): Promise<\${mod.entityName}Dto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(\${mod.entityName});
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(\`\${mod.entityName} with id \${id} not found\`);
            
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

    private toDto(entity: \${mod.entityName}): \${mod.entityName}Dto {
        return plainToInstance(\${mod.entityName}Dto, entity, { excludeExtraneousValues: true });
    }
}
\`);

    // Controller
    fs.writeFileSync(path.join(modDir, \`\${mod.name}.controller.ts\`), \`import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { \${mod.entityName}sService } from './\${mod.name}.service';
import { Create\${mod.entityName}Dto } from './dto/create-\${mod.name}.dto';
import { Update\${mod.entityName}Dto } from './dto/update-\${mod.name}.dto';

@Controller('\${mod.name}')
export class \${mod.entityName}sController {
    constructor(private readonly service: \${mod.entityName}sService) {}

    @Post()
    create(@Body() createDto: Create\${mod.entityName}Dto) {
        return this.service.create(createDto);
    }

    @Get()
    findAll() {
        return this.service.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.service.findOne(id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateDto: Update\${mod.entityName}Dto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
\`);

    // Module
    fs.writeFileSync(path.join(modDir, \`\${mod.name}.module.ts\`), \`import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { \${mod.entityName}sService } from './\${mod.name}.service';
import { \${mod.entityName}sController } from './\${mod.name}.controller';
import { \${mod.entityName} } from './entities/\${mod.name}.entity';

@Module({
    imports: [TypeOrmModule.forFeature([\${mod.entityName}])],
    controllers: [\${mod.entityName}sController],
    providers: [\${mod.entityName}sService],
    exports: [\${mod.entityName}sService],
})
export class \${mod.entityName}sModule {}
\`);
}

modules.forEach(generateFiles);

// Reports module (Controller + Service only)
const reportsDir = path.join(srcDir, 'reports');
fs.mkdirSync(reportsDir, { recursive: true });

fs.writeFileSync(path.join(reportsDir, 'reports.service.ts'), \`import { Injectable } from '@nestjs/common';

@Injectable()
export class ReportsService {
    getDashboardStats() { return { status: 'ok' }; }
    getFinancial() { return { status: 'ok' }; }
    getClaimsSummary() { return { status: 'ok' }; }
    getSalesPerformance() { return { status: 'ok' }; }
}
\`);

fs.writeFileSync(path.join(reportsDir, 'reports.controller.ts'), \`import { Controller, Get } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('api/reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) {}

    @Get('dashboard')
    getDashboard() {
        return this.reportsService.getDashboardStats();
    }

    @Get('financial')
    getFinancial() {
        return this.reportsService.getFinancial();
    }

    @Get('claims-summary')
    getClaimsSummary() {
        return this.reportsService.getClaimsSummary();
    }

    @Get('sales-performance')
    getSalesPerformance() {
        return this.reportsService.getSalesPerformance();
    }
}
\`);

fs.writeFileSync(path.join(reportsDir, 'reports.module.ts'), \`import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';

@Module({
    controllers: [ReportsController],
    providers: [ReportsService],
})
export class ReportsModule {}
\`);

console.log("Modules generated successfully!");
