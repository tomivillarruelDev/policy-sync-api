import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from '../../agent/entities/agent.entity';
import { Agency } from '../../agency/entities/agency.entity';
import { Insurer } from '../../insurer/entities/insurer.entity';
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

  @ManyToOne(() => Insurer, { nullable: true })
  @JoinColumn({ name: 'insurer_id' })
  insurer: Insurer | null;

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
