import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Policy } from 'src/modules/policy/entities/policy.entity';

@Entity('cash_flows')
export class CashFlow {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'movement_code', unique: true })
    movementCode: string;

    @Column({ name: 'type' }) // IN, OUT
    type: string;

    @Column({ name: 'concept' })
    concept: string;

    @Column({ name: 'amount', type: 'numeric', precision: 10, scale: 2 })
    amount: number;

    @Column({ name: 'category' }) // COBRANZAS, PAGOS, CAJA CHICA, LIQUIDACION
    category: string;

    @Column({ name: 'payment_method' })
    paymentMethod: string;

    @Column({ name: 'reference_number', nullable: true })
    referenceNumber: string;

    @Column({ name: 'movement_date', type: 'timestamp' })
    movementDate: Date;

    @Column({ name: 'agent_id', type: 'uuid', nullable: true })
    agentId: string;

    @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'agent_id' })
    agent: Agent;

    @Column({ name: 'insurer_id', type: 'uuid', nullable: true })
    insurerId: string;

    @ManyToOne(() => Insurer, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'insurer_id' })
    insurer: Insurer;

    @Column({ name: 'policy_id', type: 'uuid', nullable: true })
    policyId: string;

    @ManyToOne(() => Policy, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'policy_id' })
    policy: Policy;

    @Column({ name: 'agent_name', nullable: true })
    agentName: string;

    @Column({ name: 'insurer_name', nullable: true })
    insurerName: string;

    @Column({ name: 'agency_name', nullable: true })
    agencyName: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
