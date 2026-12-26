import { PrimaryGeneratedColumn, OneToMany, Entity, Column,
  AfterLoad,
} from 'typeorm';
import { Identification } from '../common/identification/entity/identification.entity';
import { Address } from '../common/address/entities/addresses.entity';
import { PhoneNumber } from '../common/phone-number/entities/phone-number.entity';

import { Email } from './email.entity';
import { PersonType } from '../enums/person-type.enum';
import { AuditableEntity } from 'src/common/entities/auditable.entity';

type SortableRow = { id: string; audit?: { createdAt?: Date } };

@Entity({ name: 'people' })
export class Person {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // No se comparte never una misma Person entre subtipos.
  @Column({
    type: 'enum',
    enum: PersonType,
    nullable: false,
  })
  type: PersonType;

  // Configuration / Legal
  @Column({ default: false })
  lopdp: boolean;

  @OneToMany(() => PhoneNumber, (phone) => phone.person, {
    cascade: true,
    eager: true,
    orphanedRowAction: 'delete',
  })
  phoneNumbers: PhoneNumber[];

  @OneToMany(() => Email, (email) => email.person, {
    cascade: true,
    eager: true,
    orphanedRowAction: 'delete',
  })
  emails: Email[];

  @OneToMany(() => Address, (address) => address.person, {
    cascade: true,
    eager: true,
    orphanedRowAction: 'delete',
  })
  addresses: Address[];

  @OneToMany(() => Identification, (identification) => identification.person, {
    cascade: true,
    eager: true,
    orphanedRowAction: 'delete',
  })
  identifications: Identification[];

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;

  /**
   * El primero de cada lista es el dato principal que muestran y editan los
   * formularios. Postgres no garantiza orden, así que se fija por antigüedad.
   */
  @AfterLoad()
  sortCollections(): void {
    const byAge = (a: SortableRow, b: SortableRow) =>
      Number(a.audit?.createdAt ?? 0) - Number(b.audit?.createdAt ?? 0) ||
      String(a.id).localeCompare(String(b.id));

    this.emails?.sort(byAge);
    this.phoneNumbers?.sort(byAge);
    this.addresses?.sort(byAge);
    this.identifications?.sort(byAge);
  }
}
