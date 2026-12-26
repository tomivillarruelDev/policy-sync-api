import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { RecordType } from '../record-type';

@Entity('attachments')
@Index(['recordType', 'recordId'])
export class Attachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_type', type: 'varchar', length: 10 })
  recordType: RecordType;

  @Column({ name: 'record_id', type: 'uuid' })
  recordId: string;

  @Column({ name: 'file_name' })
  fileName: string;

  @Column({ type: 'int' })
  size: number;

  /** Nombre con el que está guardado. Nunca sale por la API. */
  @Column({ name: 'storage_key', select: false })
  storageKey: string;

  /** Oculto para el agente. */
  @Column({ name: 'office_only', default: false })
  officeOnly: boolean;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
