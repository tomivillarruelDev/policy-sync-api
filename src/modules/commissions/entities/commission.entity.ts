import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('commissions')
export class Commission {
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
}
