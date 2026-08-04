import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Policy } from './policy.entity';

@Entity('policy_endorsements')
export class PolicyEndorsement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'endorsement_number', unique: true })
  endorsementNumber: string;

  @Column({ name: 'endorsement_type' })
  endorsementType: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'effective_date', type: 'date' })
  effectiveDate: Date;

  @Column({ name: 'premium_impact', type: 'decimal', precision: 12, scale: 2, default: 0 })
  premiumImpact: number;

  @ManyToOne(() => Policy, policy => policy.endorsements, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
