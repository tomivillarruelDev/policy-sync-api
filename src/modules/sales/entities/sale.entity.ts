import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Client } from 'src/modules/clients/entities/client.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Branch } from 'src/modules/branch/entities/branch.entity';

@Entity('sales')
export class Sale {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'sale_code', unique: true })
    saleCode: string;

    @Column({ name: 'client_id', type: 'uuid', nullable: true })
    clientId: string;

    @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'client_id' })
    client: Client;

    @Column({ name: 'agent_id', type: 'uuid', nullable: true })
    agentId: string;

    @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'agent_id' })
    agent: Agent;

    @Column({ name: 'branch_id', type: 'uuid', nullable: true })
    branchId: string;

    @ManyToOne(() => Branch, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'branch_id' })
    branch: Branch;

    @Column({ name: 'client_name', nullable: true })
    clientName: string;

    @Column({ name: 'agent_name', nullable: true })
    agentName: string;

    @Column({ name: 'branch_name', nullable: true })
    branchName: string;

    @Column({ name: 'estimated_value', type: 'numeric', precision: 10, scale: 2, default: 0 })
    estimatedValue: number;

    @Column({ name: 'stage', default: 'ASIGNADO' })
    stage: string;

    @Column({ name: 'probability', type: 'numeric', precision: 5, scale: 2, default: 50 })
    probability: number;

    @Column({ name: 'closing_date', type: 'timestamp', nullable: true })
    closingDate: Date;

    @Column({ name: 'source', nullable: true })
    source: string;

    @Column({ name: 'phone', nullable: true })
    phone: string;

    @Column({ name: 'email', nullable: true })
    email: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
