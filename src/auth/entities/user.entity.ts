import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  BeforeInsert,
  BeforeUpdate,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Role } from '../access';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  /** No se lee salvo que se pida: así no viaja al navegador ni se vuelve a cifrar al guardar. */
  @Column({ select: false })
  password: string;

  /** Las sesiones anteriores a este momento dejan de valer. */
  @Column({ name: 'password_changed_at', type: 'timestamptz', nullable: true, select: false })
  passwordChangedAt: Date | null;

  @Column({ name: 'full_name', nullable: true })
  fullName: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column('text', { array: true, default: [Role.AGENT] })
  roles: string[];

  /** Agente que usa esta cuenta. Define qué ve cuando el rol es `agent`. */
  @Column({ name: 'agent_id', type: 'uuid', nullable: true })
  agentId: string | null;

  @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'agent_id' })
  agent: Agent | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;

  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    if (this.password) {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
    }
  }

  async comparePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }
}
