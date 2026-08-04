import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Contract } from './contract.entity';

@Entity('contract_levels')
export class ContractLevel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'contract_id', type: 'uuid' })
  contractId: string;

  @ManyToOne(() => Contract, contract => contract.levels, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contract_id' })
  contract: Contract;

  @Column({ name: 'level_name' })
  levelName: string;

  @Column({ name: 'commission_percentage', type: 'numeric', precision: 5, scale: 2 })
  commissionPercentage: number;

  @Column({ name: 'branch_id', type: 'uuid', nullable: true })
  branchId: string | null;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
