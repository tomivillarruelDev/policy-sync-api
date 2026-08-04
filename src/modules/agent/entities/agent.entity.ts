import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    OneToOne,
    JoinColumn,
    ManyToOne,
    OneToMany,
} from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { RealPerson } from '../../person/entities/real-person.entity';
import { Agency } from '../../agency/entities/agency.entity';
import { Contract } from '../../contract/entities/contract.entity';


@Entity('agents')
export class Agent {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'code', unique: true })
    agentCode: string;

    @Column({ name: 'license_number', nullable: true, type: 'varchar' })
    licenseNumber: string | null;

    @Column({ name: 'is_active', default: true })
    isActive: boolean;

    @OneToOne(() => RealPerson, { cascade: true, eager: true })
    @JoinColumn({ name: 'real_person_id' })
    realPerson: RealPerson;

    @ManyToOne(() => Agency, agency => agency.agents, { nullable: true })
    @JoinColumn({ name: 'agency_id' })
    agency: Agency | null;

    @OneToMany(() => Contract, contract => contract.agent)
    contracts: Contract[];

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
