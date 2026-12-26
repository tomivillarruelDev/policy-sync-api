import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Policy } from 'src/modules/policy/entities/policy.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Contract } from 'src/modules/contract/entities/contract.entity';
import { CommissionSettlement } from './commission-settlement.entity';

@Entity('commissions')
export class Commission {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'commission_code', unique: true })
    commissionCode: string;

    @Column({ name: 'policy_id', type: 'uuid', nullable: true })
    policyId: string;

    @ManyToOne(() => Policy, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'policy_id' })
    policy: Policy;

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

    @Column({ name: 'policy_number', nullable: true })
    policyNumber: string;

    @Column({ name: 'agent_name', nullable: true })
    agentName: string;

    @Column({ name: 'insurer_name', nullable: true })
    insurerName: string;

    @Column({ name: 'premium_amount', type: 'numeric', precision: 15, scale: 2 })
    premiumAmount: number;

    @Column({ name: 'percentage', type: 'numeric', precision: 5, scale: 2 })
    percentage: number;

    @Column({ name: 'commission_amount', type: 'numeric', precision: 15, scale: 2 })
    commissionAmount: number;

    @Column({ name: 'status', default: 'PENDING' })
    status: string;

    @Column({ name: 'due_date', type: 'timestamp', nullable: true })
    dueDate: Date;

    @Column({ name: 'payment_date', type: 'timestamp', nullable: true })
    paymentDate: Date;

    /** Contrato del agente que define el porcentaje aplicado.
     *  El mapa de modulos define la comision como
     *  Prima x Producto/Ramo x Contrato/Nivel del agente. */
    @Column({ name: 'contract_id', type: 'uuid', nullable: true })
    contractId: string;

    @ManyToOne(() => Contract, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'contract_id' })
    contract: Contract;

    /** DIRECT: lo que cobra quien vendió. OVERRIDE: lo que cobra un superior por esa venta. */
    @Column({ type: 'varchar', length: 10, default: 'DIRECT' })
    kind: 'DIRECT' | 'OVERRIDE';

    /** Quién vendió, cuando la comisión es de un superior. */
    @Column({ name: 'source_agent_id', type: 'uuid', nullable: true })
    sourceAgentId: string | null;

    @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'source_agent_id' })
    sourceAgent: Agent | null;

    @Column({ name: 'settlement_id', type: 'uuid', nullable: true })
    settlementId: string;

    @ManyToOne(() => CommissionSettlement, (s) => s.commissions, { nullable: true })
    @JoinColumn({ name: 'settlement_id' })
    settlement: CommissionSettlement;

    @Column({ name: 'currency', type: 'varchar', length: 3, nullable: true })
    currency: string | null;

    /** Cuota que lo originó. Sin FK: tiene que sobrevivir para revertir una cuota borrada. */
    @Index()
    @Column({ name: 'installment_id', type: 'uuid', nullable: true })
    installmentId: string | null;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
