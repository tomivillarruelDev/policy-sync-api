import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Claim } from './claim.entity';

/** Trámite de un siniestro. Los importes van en la moneda de la póliza. */
@Entity('claim_procedures')
export class ClaimProcedure {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Claim, claim => claim.procedures, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'claim_id' })
    claim: Claim;

    @Column({ name: 'procedure_type' })
    procedureType: string;

    @Column({ name: 'payment_type', type: 'varchar', nullable: true })
    paymentType: string | null;

    @Column({ name: 'effective_date', type: 'date', nullable: true })
    effectiveDate: string | null;

    @Column({ name: 'report_date', type: 'date', nullable: true })
    reportDate: string | null;

    @Column({ name: 'promised_date', type: 'date', nullable: true })
    promisedDate: string | null;

    @Column({ name: 'closing_date', type: 'date', nullable: true })
    closingDate: string | null;

    @Column({ name: 'amount_claimed', type: 'numeric', precision: 15, scale: 2, default: 0 })
    amountClaimed: number;

    @Column({ type: 'numeric', precision: 15, scale: 2, default: 0 })
    deductible: number;

    @Column({ name: 'amount_approved', type: 'numeric', precision: 15, scale: 2, default: 0 })
    amountApproved: number;

    /** Orden en que se cargó: las filas guardadas juntas comparten la fecha de alta. */
    @Column({ type: 'int', default: 0 })
    position: number;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
