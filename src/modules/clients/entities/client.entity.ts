import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    OneToOne,
    JoinColumn,
} from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { RealPerson } from '../../person/entities/real-person.entity';
import { LegalPerson } from '../../person/entities/legal-person.entity';

@Entity('clients')
export class Client {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'is_active', default: true })
    isActive: boolean;

    /**
     * Un cliente es una persona física o una jurídica, nunca las dos.
     *
     * El mapa de módulos define al asegurado como "Contacto o Empresa"
     * (§3.1 y §5), y varios services ya leían `client.legalPerson` sobre una
     * rama que no existía. Ambas quedan nullables para no romper los clientes
     * ya cargados, que son todos personas físicas.
     */
    @OneToOne(() => RealPerson, { cascade: true, eager: true, nullable: true })
    @JoinColumn({ name: 'real_person_id' })
    realPerson: RealPerson;

    // No es eager a propósito: la consulta de pólizas anida el árbol entero del
    // cliente y un join más la empujaba sobre el límite de 1664 columnas de
    // Postgres. Se carga vía CLIENT_RELATIONS donde hace falta.
    @OneToOne(() => LegalPerson, { cascade: true, eager: false, nullable: true })
    @JoinColumn({ name: 'legal_person_id' })
    legalPerson: LegalPerson;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
