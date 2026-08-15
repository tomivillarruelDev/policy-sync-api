import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Contract } from './contract.entity';
import { Branch } from '../../branch/entities/branch.entity';
import { Product } from '../../product/entities/product.entity';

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

  @ManyToOne(() => Branch, { nullable: true })
  @JoinColumn({ name: 'branch_id' })
  branch: Branch | null;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @ManyToOne(() => Product, { nullable: true })
  @JoinColumn({ name: 'product_id' })
  product: Product | null;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
