import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Claim } from './claim.entity';

@Entity('claim_invoices')
export class ClaimInvoice {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Claim, claim => claim.invoices, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'claim_id' })
    claim: Claim;

    @Column({ name: 'invoice_number' })
    invoiceNumber: string;

    @Column({ type: 'numeric', precision: 15, scale: 2, default: 0 })
    amount: number;

    /** Vacía: todavía no se pagó. */
    @Column({ name: 'payment_date', type: 'date', nullable: true })
    paymentDate: string | null;

    /** Orden en que se cargó: las filas guardadas juntas comparten la fecha de alta. */
    @Column({ type: 'int', default: 0 })
    position: number;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
