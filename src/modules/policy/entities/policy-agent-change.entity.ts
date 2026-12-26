import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Agent } from '../../agent/entities/agent.entity';
import { Policy } from './policy.entity';

/** Traspaso de una póliza de un agente a otro. */
@Entity('policy_agent_changes')
export class PolicyAgentChange {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'policy_id', type: 'uuid' })
  policyId: string;

  @ManyToOne(() => Policy, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column({ name: 'previous_agent_id', type: 'uuid' })
  previousAgentId: string;

  @ManyToOne(() => Agent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'previous_agent_id' })
  previousAgent: Agent;

  @Column({ name: 'new_agent_id', type: 'uuid' })
  newAgentId: string;

  @ManyToOne(() => Agent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'new_agent_id' })
  newAgent: Agent;

  /** Lo que se cobra desde este día comisiona al agente nuevo; lo anterior, al que estaba. */
  @Column({ name: 'commission_from', type: 'date' })
  commissionFrom: string;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
