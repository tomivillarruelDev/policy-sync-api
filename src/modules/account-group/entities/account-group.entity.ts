import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('account_groups')
export class AccountGroup {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true })
  code: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'description', nullable: true, type: 'text' })
  description: string | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
