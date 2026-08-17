import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Policy } from './policy.entity';
import { Rider } from '../../rider/entities/rider.entity';
import { AuditableEntity } from '../../../common/entities/auditable.entity';

@Entity('policy_additional_coverages')
export class PolicyAdditionalCoverage {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    /**
     * Cobertura del catálogo que se contrató.
     *
     * El mapa de módulos define Coberturas Adicionales como parte del catálogo
     * (Aseguradora → Ramo → Producto → Coberturas Adicionales / Plan), así que
     * la póliza debe referenciarla por id y no sólo por texto. Es nula en las
     * coberturas cargadas a mano antes de que existiera el catálogo.
     */
    @Column({ name: 'rider_id', type: 'uuid', nullable: true })
    riderId: string;

    @ManyToOne(() => Rider, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'rider_id' })
    rider: Rider;

    /** Nombre de la cobertura. Se conserva desnormalizado: es el histórico de
     *  lo contratado aunque después cambie o se borre el ítem del catálogo. */
    @Column({ name: 'coverage_name' })
    coverageName: string;

    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    percentage: number;

    @Column({ name: 'insured_value', type: 'decimal', precision: 12, scale: 2, nullable: true })
    insuredValue: number;

    // Relación con Policy
    @ManyToOne(() => Policy, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'policy_id' })
    policy: Policy;

    // Auditoría (Composición)
    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
