import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Policy } from 'src/modules/policy/entities/policy.entity';
import { Client } from 'src/modules/clients/entities/client.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Branch } from 'src/modules/branch/entities/branch.entity';
import { ClaimProcedure } from './claim-procedure.entity';
import { ClaimInvoice } from './claim-invoice.entity';
import { ClaimRequirement } from './claim-requirement.entity';
import { ClaimStatus } from '../enums/claim-status.enum';

@Entity('claims')
export class Claim {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'claim_number', unique: true })
    claimNumber: string;

    @Column({ name: 'company_claim_number', nullable: true })
    companyClaimNumber: string;

    @Column({ name: 'claim_type', nullable: true })
    claimType: string;

    @Column({ name: 'policy_id', type: 'uuid', nullable: true })
    policyId: string;

    @ManyToOne(() => Policy, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'policy_id' })
    policy: Policy;

    @Column({ name: 'client_id', type: 'uuid', nullable: true })
    clientId: string;

    @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'client_id' })
    client: Client;

    @Column({ name: 'reclamante_id', type: 'uuid', nullable: true })
    reclamanteId: string;

    @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'reclamante_id' })
    reclamante: Client;

    @Column({ name: 'insurer_id', type: 'uuid', nullable: true })
    insurerId: string;

    @ManyToOne(() => Insurer, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'insurer_id' })
    insurer: Insurer;

    @Column({ name: 'branch_id', type: 'uuid', nullable: true })
    branchId: string;

    @ManyToOne(() => Branch, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'branch_id' })
    branch: Branch;

    @Column({ name: 'client_name', nullable: true })
    clientName: string;

    @Column({ name: 'reclamante_name', nullable: true })
    reclamanteName: string;

    @Column({ name: 'insurer_name', nullable: true })
    insurerName: string;

    @Column({ name: 'branch_name', nullable: true })
    branchName: string;

    @Column({ name: 'policy_number', nullable: true })
    policyNumber: string;

    /**
     * Bien afectado dentro de la póliza (vehículo, inmueble o integrante).
     * Es polimórfico entre las tres tablas de riesgo, y admite el centinela
     * 'GLOBAL' cuando el siniestro no apunta a un bien específico, así que se
     * guarda como texto y no como FK.
     */
    @Column({ name: 'insured_risk_id', nullable: true })
    insuredRiskId: string;

    @Column({ name: 'incident_date', type: 'timestamp' })
    incidentDate: Date;

    @Column({ name: 'claim_date', type: 'timestamp' })
    claimDate: Date;

    @Column({ name: 'amount_claimed', type: 'numeric', precision: 15, scale: 2 })
    amountClaimed: number;

    @Column({ name: 'amount_approved', type: 'numeric', precision: 15, scale: 2, default: 0 })
    amountApproved: number;

    // Codigo neutro; el texto visible sale de i18n (En Proceso / Completado /
    // Liquidado), que es como los lista el mapa de modulos.
    @Column({ name: 'status', default: ClaimStatus.IN_PROGRESS })
    status: string;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @OneToMany(() => ClaimProcedure, procedure => procedure.claim)
    procedures: ClaimProcedure[];

    @OneToMany(() => ClaimInvoice, invoice => invoice.claim)
    invoices: ClaimInvoice[];

    @OneToMany(() => ClaimRequirement, requirement => requirement.claim)
    requirements: ClaimRequirement[];

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
