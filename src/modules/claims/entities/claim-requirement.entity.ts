import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Claim } from './claim.entity';

/** Documento o dato que hace falta para resolver el siniestro. */
@Entity('claim_requirements')
export class ClaimRequirement {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Claim, claim => claim.requirements, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'claim_id' })
    claim: Claim;

    @Column()
    description: string;

    @Column({ default: false })
    completed: boolean;

    /** Orden en que se cargó: las filas guardadas juntas comparten la fecha de alta. */
    @Column({ type: 'int', default: 0 })
    position: number;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
