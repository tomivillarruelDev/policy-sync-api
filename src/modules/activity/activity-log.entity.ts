import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Quién hizo qué y cuándo. No guarda los datos enviados: podrían tener contraseñas o datos de personas. */
@Entity('activity_logs')
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  /** El nombre de ese momento. */
  @Column({ name: 'user_name' })
  userName: string;

  @Column({ type: 'varchar', length: 20 })
  action: string;

  @Column({ type: 'varchar', length: 30 })
  entity: string;

  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string | null;

  /** Número o nombre del registro, para reconocerlo aunque después se borre. */
  @Column({ type: 'varchar', nullable: true })
  label: string | null;

  @Index()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
