import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('cash_flows')
export class CashFlow {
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
}
