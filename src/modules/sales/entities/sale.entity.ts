import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('sales')
export class Sale {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'sale_code', unique: true })
    saleCode: string;

    @Column({ name: 'client_name' })
    clientName: string;

    @Column({ name: 'agent_name' })
    agentName: string;

    @Column({ name: 'branch_name' })
    branchName: string;

    @Column({ name: 'estimated_value', type: 'numeric', precision: 10, scale: 2 })
    estimatedValue: number;

    @Column({ name: 'stage' })
    stage: string;

    @Column({ name: 'probability', type: 'numeric', precision: 5, scale: 2 })
    probability: number;

    @Column({ name: 'closing_date', type: 'timestamp', nullable: true })
    closingDate: Date;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
