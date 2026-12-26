import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Policy } from 'src/modules/policy/entities/policy.entity';
import { Agency } from 'src/modules/agency/entities/agency.entity';
import { CommissionSettlement } from 'src/modules/commissions/entities/commission-settlement.entity';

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

    @Column({ name: 'amount', type: 'numeric', precision: 15, scale: 2 })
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

    /** Agencia del movimiento. El mapa de modulos lista Agencia como columna
     *  de Caja, pero hasta ahora solo existia el nombre suelto como texto. */
    @Column({ name: 'agency_id', type: 'uuid', nullable: true })
    agencyId: string;

    @ManyToOne(() => Agency, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'agency_id' })
    agency: Agency;

    /** Liquidacion de comisiones que origino el egreso.
     *  Cierra la relacion "Comisiones -> Caja" del mapa de modulos. */
    @Column({ name: 'settlement_id', type: 'uuid', nullable: true })
    settlementId: string;

    @ManyToOne(() => CommissionSettlement, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'settlement_id' })
    settlement: CommissionSettlement;

    @Column({ name: 'currency', type: 'varchar', length: 3, nullable: true })
    currency: string | null;

    /** Cuota que lo originó. Sin FK: tiene que sobrevivir para revertir una cuota borrada. */
    @Index()
    @Column({ name: 'installment_id', type: 'uuid', nullable: true })
    installmentId: string | null;

    /** Lo generó una cuota o una liquidación: no se edita ni se borra desde Caja. */
    @Column({ name: 'is_automatic', default: false })
    isAutomatic: boolean;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
