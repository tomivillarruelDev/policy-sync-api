const fs = require('fs');
const path = require('path');

const srcDir = '/home/tomas/www/policy/server/src/modules';

const files = {
  // Agency Module
  'agency/entities/agency.entity.ts': `import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from '../../agent/entities/agent.entity';
import { Contract } from '../../contract/entities/contract.entity';

@Entity('agencies')
export class Agency {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true })
  code: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'license_number', nullable: true, type: 'varchar' })
  licenseNumber: string | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => Agent, agent => agent.agency)
  agents: Agent[];

  @OneToMany(() => Contract, contract => contract.agency)
  contracts: Contract[];

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
`,
  'agency/dto/create-agency.dto.ts': `export class CreateAgencyDto {
  code: string;
  name: string;
  licenseNumber?: string;
  isActive?: boolean;
}
`,
  'agency/dto/update-agency.dto.ts': `import { PartialType } from '@nestjs/mapped-types';
import { CreateAgencyDto } from './create-agency.dto';

export class UpdateAgencyDto extends PartialType(CreateAgencyDto) {}
`,
  'agency/agency.service.ts': `import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agency } from './entities/agency.entity';
import { CreateAgencyDto } from './dto/create-agency.dto';
import { UpdateAgencyDto } from './dto/update-agency.dto';

@Injectable()
export class AgencyService {
  constructor(
    @InjectRepository(Agency)
    private readonly agencyRepository: Repository<Agency>,
  ) {}

  create(createAgencyDto: CreateAgencyDto) {
    const agency = this.agencyRepository.create(createAgencyDto);
    return this.agencyRepository.save(agency);
  }

  findAll() {
    return this.agencyRepository.find();
  }

  findOne(id: string) {
    return this.agencyRepository.findOne({ where: { id } });
  }

  async update(id: string, updateAgencyDto: UpdateAgencyDto) {
    await this.agencyRepository.update(id, updateAgencyDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.agencyRepository.delete(id);
  }
}
`,
  'agency/agency.controller.ts': `import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { AgencyService } from './agency.service';
import { CreateAgencyDto } from './dto/create-agency.dto';
import { UpdateAgencyDto } from './dto/update-agency.dto';

@Controller('agencies')
export class AgencyController {
  constructor(private readonly agencyService: AgencyService) {}

  @Post()
  create(@Body() createAgencyDto: CreateAgencyDto) {
    return this.agencyService.create(createAgencyDto);
  }

  @Get()
  findAll() {
    return this.agencyService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.agencyService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAgencyDto: UpdateAgencyDto) {
    return this.agencyService.update(id, updateAgencyDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.agencyService.remove(id);
  }
}
`,
  'agency/agency.module.ts': `import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgencyService } from './agency.service';
import { AgencyController } from './agency.controller';
import { Agency } from './entities/agency.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Agency])],
  controllers: [AgencyController],
  providers: [AgencyService],
  exports: [TypeOrmModule, AgencyService],
})
export class AgencyModule {}
`,

  // AccountGroup Module
  'account-group/entities/account-group.entity.ts': `import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('account_groups')
export class AccountGroup {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true })
  code: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'description', nullable: true, type: 'text' })
  description: string | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
`,
  'account-group/dto/create-account-group.dto.ts': `export class CreateAccountGroupDto {
  code: string;
  name: string;
  description?: string;
  isActive?: boolean;
}
`,
  'account-group/dto/update-account-group.dto.ts': `import { PartialType } from '@nestjs/mapped-types';
import { CreateAccountGroupDto } from './create-account-group.dto';

export class UpdateAccountGroupDto extends PartialType(CreateAccountGroupDto) {}
`,
  'account-group/account-group.service.ts': `import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountGroup } from './entities/account-group.entity';
import { CreateAccountGroupDto } from './dto/create-account-group.dto';
import { UpdateAccountGroupDto } from './dto/update-account-group.dto';

@Injectable()
export class AccountGroupService {
  constructor(
    @InjectRepository(AccountGroup)
    private readonly accountGroupRepository: Repository<AccountGroup>,
  ) {}

  create(createAccountGroupDto: CreateAccountGroupDto) {
    const accountGroup = this.accountGroupRepository.create(createAccountGroupDto);
    return this.accountGroupRepository.save(accountGroup);
  }

  findAll() {
    return this.accountGroupRepository.find();
  }

  findOne(id: string) {
    return this.accountGroupRepository.findOne({ where: { id } });
  }

  async update(id: string, updateAccountGroupDto: UpdateAccountGroupDto) {
    await this.accountGroupRepository.update(id, updateAccountGroupDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.accountGroupRepository.delete(id);
  }
}
`,
  'account-group/account-group.controller.ts': `import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { AccountGroupService } from './account-group.service';
import { CreateAccountGroupDto } from './dto/create-account-group.dto';
import { UpdateAccountGroupDto } from './dto/update-account-group.dto';

@Controller('account-groups')
export class AccountGroupController {
  constructor(private readonly accountGroupService: AccountGroupService) {}

  @Post()
  create(@Body() createAccountGroupDto: CreateAccountGroupDto) {
    return this.accountGroupService.create(createAccountGroupDto);
  }

  @Get()
  findAll() {
    return this.accountGroupService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.accountGroupService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAccountGroupDto: UpdateAccountGroupDto) {
    return this.accountGroupService.update(id, updateAccountGroupDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.accountGroupService.remove(id);
  }
}
`,
  'account-group/account-group.module.ts': `import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountGroupService } from './account-group.service';
import { AccountGroupController } from './account-group.controller';
import { AccountGroup } from './entities/account-group.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AccountGroup])],
  controllers: [AccountGroupController],
  providers: [AccountGroupService],
  exports: [TypeOrmModule, AccountGroupService],
})
export class AccountGroupModule {}
`,

  // Contract Module
  'contract/entities/contract-level.entity.ts': `import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Contract } from './contract.entity';

@Entity('contract_levels')
export class ContractLevel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'contract_id', type: 'uuid' })
  contractId: string;

  @ManyToOne(() => Contract, contract => contract.levels, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contract_id' })
  contract: Contract;

  @Column({ name: 'level_name' })
  levelName: string;

  @Column({ name: 'commission_percentage', type: 'numeric', precision: 5, scale: 2 })
  commissionPercentage: number;

  @Column({ name: 'branch_id', type: 'uuid', nullable: true })
  branchId: string | null;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
`,
  'contract/entities/contract.entity.ts': `import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from '../../agent/entities/agent.entity';
import { Agency } from '../../agency/entities/agency.entity';
import { ContractLevel } from './contract-level.entity';

@Entity('agent_contracts')
export class Contract {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'contract_number', unique: true })
  contractNumber: string;

  @Column({ name: 'agent_id', type: 'uuid' })
  agentId: string;

  @ManyToOne(() => Agent, agent => agent.contracts)
  @JoinColumn({ name: 'agent_id' })
  agent: Agent;

  @Column({ name: 'agency_id', type: 'uuid', nullable: true })
  agencyId: string | null;

  @ManyToOne(() => Agency, agency => agency.contracts, { nullable: true })
  @JoinColumn({ name: 'agency_id' })
  agency: Agency | null;

  @Column({ name: 'insurer_id', type: 'uuid', nullable: true })
  insurerId: string | null;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => ContractLevel, level => level.contract, { cascade: true })
  levels: ContractLevel[];

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
`,
  'contract/dto/create-contract.dto.ts': `export class CreateContractDto {
  contractNumber: string;
  agentId: string;
  agencyId?: string;
  insurerId?: string;
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}
`,
  'contract/dto/update-contract.dto.ts': `import { PartialType } from '@nestjs/mapped-types';
import { CreateContractDto } from './create-contract.dto';

export class UpdateContractDto extends PartialType(CreateContractDto) {}
`,
  'contract/contract.service.ts': `import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contract } from './entities/contract.entity';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';

@Injectable()
export class ContractService {
  constructor(
    @InjectRepository(Contract)
    private readonly contractRepository: Repository<Contract>,
  ) {}

  create(createContractDto: CreateContractDto) {
    const contract = this.contractRepository.create(createContractDto);
    return this.contractRepository.save(contract);
  }

  findAll() {
    return this.contractRepository.find({ relations: ['levels'] });
  }

  findOne(id: string) {
    return this.contractRepository.findOne({ where: { id }, relations: ['levels'] });
  }

  async update(id: string, updateContractDto: UpdateContractDto) {
    await this.contractRepository.update(id, updateContractDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.contractRepository.delete(id);
  }
}
`,
  'contract/contract.controller.ts': `import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ContractService } from './contract.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';

@Controller('contracts')
export class ContractController {
  constructor(private readonly contractService: ContractService) {}

  @Post()
  create(@Body() createContractDto: CreateContractDto) {
    return this.contractService.create(createContractDto);
  }

  @Get()
  findAll() {
    return this.contractService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.contractService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateContractDto: UpdateContractDto) {
    return this.contractService.update(id, updateContractDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.contractService.remove(id);
  }
}
`,
  'contract/contract.module.ts': `import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractService } from './contract.service';
import { ContractController } from './contract.controller';
import { Contract } from './entities/contract.entity';
import { ContractLevel } from './entities/contract-level.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Contract, ContractLevel])],
  controllers: [ContractController],
  providers: [ContractService],
  exports: [TypeOrmModule, ContractService],
})
export class ContractModule {}
`,
};

Object.entries(files).forEach(([filepath, content]) => {
  const fullPath = path.join(srcDir, filepath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content);
  console.log('Created:', fullPath);
});
