import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('quotations')
export class Quotation {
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
}
