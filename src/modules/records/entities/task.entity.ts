import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from 'src/auth/entities/user.entity';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { RecordType } from '../record-type';

export const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const;
export const TASK_PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;

@Entity('tasks')
@Index(['recordType', 'recordId'])
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 10, default: 'MEDIUM' })
  priority: (typeof TASK_PRIORITIES)[number];

  @Column({ type: 'varchar', length: 15, default: 'PENDING' })
  status: (typeof TASK_STATUSES)[number];

  @Column({ name: 'due_date', type: 'date' })
  dueDate: string;

  @Column({ name: 'completed_at', type: 'timestamp', nullable: true })
  completedAt: Date | null;

  @Column({ name: 'assigned_to_id', type: 'uuid' })
  assignedToId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assigned_to_id' })
  assignedTo: User;

  /** Registro del que trata. Vacío: tarea suelta. */
  @Column({ name: 'record_type', type: 'varchar', length: 10, nullable: true })
  recordType: RecordType | null;

  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string | null;

  /** Número o nombre del registro al crearla, para mostrarlo sin ir a buscarlo. */
  @Column({ name: 'record_label', type: 'varchar', nullable: true })
  recordLabel: string | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
