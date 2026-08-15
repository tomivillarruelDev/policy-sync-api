import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Product } from '../../product/entities/product.entity';

import { AuditableEntity } from '../../../common/entities/auditable.entity';

/**
 * Rider: Cobertura Adicional del catálogo.
 *
 * Según AdminSEG_mapa_modulos.md la jerarquía es
 * Aseguradora → Ramo → Producto → Coberturas Adicionales / Plan,
 * así que cuelga del Producto, al mismo nivel que el Plan, no del Plan.
 * El producto es opcional para permitir coberturas de catálogo general.
 */
@Entity('riders')
export class Rider {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'default_price', type: 'decimal', precision: 12, scale: 2, default: 0 })
  defaultPrice: number;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL', eager: true })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
