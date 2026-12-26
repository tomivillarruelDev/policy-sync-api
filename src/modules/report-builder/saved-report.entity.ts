import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('saved_reports')
export class SavedReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'varchar', length: 20 })
  dataset: string;

  /** En el orden en que se muestran. */
  @Column({ type: 'jsonb' })
  columns: string[];

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
