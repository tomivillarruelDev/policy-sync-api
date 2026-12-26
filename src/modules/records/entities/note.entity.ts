import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { RecordType } from '../record-type';

export const NOTE_KINDS = ['NOTE', 'CALL', 'MEETING', 'EMAIL'] as const;

/** Nota o actividad (llamada, reunión, correo) sobre un registro. */
@Entity('notes')
@Index(['recordType', 'recordId'])
export class Note {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_type', type: 'varchar', length: 10 })
  recordType: RecordType;

  @Column({ name: 'record_id', type: 'uuid' })
  recordId: string;

  @Column({ type: 'varchar', length: 10, default: 'NOTE' })
  kind: (typeof NOTE_KINDS)[number];

  @Column({ type: 'text' })
  body: string;

  /** Oculta para el agente. */
  @Column({ name: 'office_only', default: false })
  officeOnly: boolean;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
