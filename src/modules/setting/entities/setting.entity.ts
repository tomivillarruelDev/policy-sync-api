import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

@Entity('system_settings')
export class SystemSetting {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'key', unique: true })
    key: string;

    @Column({ name: 'value' })
    value: string;

    @Column({ name: 'category' })
    category: string;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
