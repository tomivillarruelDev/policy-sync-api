import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('claims')
export class Claim {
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
}
