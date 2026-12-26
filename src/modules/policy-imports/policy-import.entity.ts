import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import type { ImportOptionsDto } from './policy-import.dto';
import type { Mapping } from './import-fields';

export type Outcome = 'CREATED' | 'UPDATED' | 'UNCHANGED' | 'FAILED';

export interface RowResult {
  line: number;
  policyNumber: string | null;
  name: string | null;
  outcome: Outcome;
  message?: string;
}

/** Una importación de pólizas y qué pasó con cada fila. */
@Entity('policy_imports')
export class PolicyImport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'file_name' })
  fileName: string;

  @Column({ type: 'int' })
  created: number;

  @Column({ type: 'int' })
  updated: number;

  @Column({ type: 'int' })
  unchanged: number;

  @Column({ type: 'int' })
  failed: number;

  @Column({ type: 'jsonb' })
  results: RowResult[];

  /** Para proponer lo mismo la próxima vez que llegue un archivo con estos títulos. */
  @Column({ type: 'jsonb' })
  headers: string[];

  @Column({ type: 'jsonb' })
  mapping: Mapping;

  @Column({ type: 'jsonb' })
  options: ImportOptionsDto;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
