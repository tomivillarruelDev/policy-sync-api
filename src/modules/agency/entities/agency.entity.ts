import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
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
