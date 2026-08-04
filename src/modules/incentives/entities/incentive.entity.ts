import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('incentives')
export class Incentive {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'title' })
    title: string;

    @Column({ name: 'description', type: 'text' })
    description: string;

    @Column({ name: 'agent_name' })
    agentName: string;

    @Column({ name: 'target_amount', type: 'numeric', precision: 10, scale: 2 })
    targetAmount: number;

    @Column({ name: 'current_amount', type: 'numeric', precision: 10, scale: 2, default: 0 })
    currentAmount: number;

    @Column({ name: 'reward_amount', type: 'numeric', precision: 10, scale: 2 })
    rewardAmount: number;

    @Column({ name: 'start_date', type: 'timestamp' })
    startDate: Date;

    @Column({ name: 'end_date', type: 'timestamp' })
    endDate: Date;

    @Column({ name: 'status' })
    status: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
