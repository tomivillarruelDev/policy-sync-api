import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Client } from 'src/modules/clients/entities/client.entity';
import { Agent } from 'src/modules/agent/entities/agent.entity';
import { Branch } from 'src/modules/branch/entities/branch.entity';
import { Country } from 'src/modules/person/common/address/entities/country.entity';
import { State } from 'src/modules/person/common/address/entities/state.entity';

@Entity('sales')
export class Sale {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'sale_code', unique: true })
    saleCode: string;

    /**
     * Contacto en que se convirtió el prospecto.
     *
     * Es el único vínculo del CRM hacia el resto del sistema: según el mapa de
     * módulos el prospecto "se convierte en" Contacto, y la póliza cuelga del
     * contacto, no de la oportunidad. La relación CRM → Póliza es transitiva.
     */
    @Column({ name: 'client_id', type: 'uuid', nullable: true })
    clientId: string;

    @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'client_id' })
    client: Client;

    @Column({ name: 'agent_id', type: 'uuid', nullable: true })
    agentId: string;

    @ManyToOne(() => Agent, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'agent_id' })
    agent: Agent;

    @Column({ name: 'branch_id', type: 'uuid', nullable: true })
    branchId: string;

    @ManyToOne(() => Branch, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'branch_id' })
    branch: Branch;

    /** Prospecto sin cliente todavía: persona o empresa. Su nombre va en `clientName`. */
    @Column({ name: 'prospect_type', type: 'varchar', default: 'REAL' })
    prospectType: 'REAL' | 'LEGAL';

    @Column({ name: 'client_name', nullable: true })
    clientName: string;

    @Column({ name: 'agent_name', nullable: true })
    agentName: string;

    @Column({ name: 'branch_name', nullable: true })
    branchName: string;

    @Column({ name: 'estimated_value', type: 'numeric', precision: 15, scale: 2, default: 0 })
    estimatedValue: number;

    @Column({ name: 'stage', default: 'PROSPECT' })
    stage: string;

    @Column({ name: 'probability', type: 'numeric', precision: 5, scale: 2, default: 50 })
    probability: number;

    @Column({ name: 'closing_date', type: 'timestamp', nullable: true })
    closingDate: Date;

    /** Fecha del ultimo contacto con el prospecto. Es columna del listado de
     *  CRM en el mapa de modulos, junto con Pais/Provincia. */
    @Column({ name: 'contact_date', type: 'timestamp', nullable: true })
    contactDate: Date;

    @Column({ name: 'country_id', type: 'uuid', nullable: true })
    countryId: string;

    @ManyToOne(() => Country, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'country_id' })
    country: Country;

    @Column({ name: 'state_id', type: 'uuid', nullable: true })
    stateId: string;

    @ManyToOne(() => State, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'state_id' })
    state: State;

    @Column({ name: 'source', nullable: true })
    source: string;

    @Column({ name: 'phone', nullable: true })
    phone: string;

    @Column({ name: 'email', nullable: true })
    email: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
