import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Commission } from './commission.entity';

@Entity('commission_settlements')
export class CommissionSettlement {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'settlement_number', unique: true })
    settlementNumber: string;

    @Column({ name: 'settlement_date', type: 'timestamp' })
    settlementDate: Date;

    @Column({ name: 'insurer_id', type: 'uuid', nullable: true })
    insurerId: string;

    @ManyToOne(() => Insurer, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'insurer_id' })
    insurer: Insurer;

    @Column({ name: 'agent_id', type: 'uuid', nullable: true })
    agentId: string;

    @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'agent_id' })
    agent: Agent;

    @Column({ name: 'total_amount', type: 'numeric', precision: 12, scale: 2 })
    totalAmount: number;

    @Column({ name: 'status', default: 'DRAFT' })
    status: string;

    @Column({ name: 'notes', type: 'text', nullable: true })
    notes: string;

    @OneToMany(() => Commission, (commission) => commission.settlement)
    commissions: Commission[];

    @Column({ name: 'currency', type: 'varchar', length: 3, nullable: true })
    currency: string | null;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
