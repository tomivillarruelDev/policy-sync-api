import {
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  VersionColumn,
} from 'typeorm';

// Base reutilizable para timestamps, autoría, soft delete y versionado optimista
export abstract class AuditableEntity {
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  /**
   * Quién creó y quién modificó por última vez el registro.
   *
   * El mapa de módulos lista "Creado por" en Siniestros y "Usuario" en Caja.
   * El nombre se guarda desnormalizado junto al id, igual que el resto del
   * sistema hace con clientName o agentName: evita un join contra users en
   * cada listado y deja el dato histórico aunque el usuario se elimine.
   * Los llena AuditSubscriber a partir del contexto de la request.
   */
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string | null;

  // El tipo va explicito: con `string | null` TypeORM infiere Object desde el
  // metadata de TypeScript y postgres rechaza la columna al sincronizar.
  @Column({ name: 'created_by_name', type: 'varchar', nullable: true })
  createdByName?: string | null;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string | null;

  @Column({ name: 'updated_by_name', type: 'varchar', nullable: true })
  updatedByName?: string | null;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date | null;

  // Optimistic Lock (auto-incrementa en cada update)
  @VersionColumn({ name: 'version', default: 1 })
  version: number;
}
