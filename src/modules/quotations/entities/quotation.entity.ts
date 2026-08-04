import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { AuditableEntity } from 'src/common/entities/auditable.entity';
import { Client } from 'src/modules/clients/entities/client.entity';
import { Insurer } from 'src/modules/insurer/entities/insurer.entity';
import { Branch } from 'src/modules/branch/entities/branch.entity';
import { Product } from 'src/modules/product/entities/product.entity';

@Entity('quotations')
export class Quotation {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'quotation_number', unique: true })
    quotationNumber: string;

    @Column({ name: 'client_id', type: 'uuid', nullable: true })
    clientId: string;

    @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'client_id' })
    client: Client;

    @Column({ name: 'insurer_id', type: 'uuid', nullable: true })
    insurerId: string;

    @ManyToOne(() => Insurer, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'insurer_id' })
    insurer: Insurer;

    @Column({ name: 'branch_id', type: 'uuid', nullable: true })
    branchId: string;

    @ManyToOne(() => Branch, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'branch_id' })
    branch: Branch;

    @Column({ name: 'product_id', type: 'uuid', nullable: true })
    productId: string;

    @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'product_id' })
    product: Product;

    @Column({ name: 'client_name', nullable: true })
    clientName: string;

    @Column({ name: 'insurer_name', nullable: true })
    insurerName: string;

    @Column({ name: 'branch_name', nullable: true })
    branchName: string;

    @Column({ name: 'product_name', nullable: true })
    productName: string;

    @Column({ name: 'estimated_premium', type: 'numeric', precision: 10, scale: 2 })
    estimatedPremium: number;

    @Column({ name: 'valid_until', type: 'timestamp' })
    validUntil: Date;

    @Column({ name: 'status', default: 'BORRADOR' })
    status: string;

    @Column({ name: 'notes', type: 'text', nullable: true })
    notes: string;

    @Column(() => AuditableEntity, { prefix: false })
    audit: AuditableEntity;
}
