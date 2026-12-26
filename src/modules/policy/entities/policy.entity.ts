import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Client } from '../../clients/entities/client.entity';
import { Agent } from '../../agent/entities/agent.entity';
import { Insurer } from '../../insurer/entities/insurer.entity';
import { Plan } from '../../plan/entities/plan.entity';
import { PolicyStatus } from '../catalogs/policy-status/policy-status.entity';
import { PolicyCategory } from '../catalogs/policy-category/policy-category.entity';
import { PolicyInsuredVehicle } from './policy-insured-vehicle.entity';
import { PolicyInsuredProperty } from './policy-insured-property.entity';
import { PolicyDependent } from './policy-dependent.entity';
import { PolicyBeneficiary } from './policy-beneficiary.entity';
import { PolicyAdditionalCoverage } from './policy-additional-coverage.entity';
import { PolicyInstallment } from './policy-installment.entity';
import { BusinessType } from '../enums/business-type.enum';
import { PolicyEndorsement } from './policy-endorsement.entity';
import { AccountGroup } from '../../account-group/entities/account-group.entity';

@Entity('policies')
export class Policy {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // --- Header (Captura 1 y 2) ---
  @Column({ name: 'policy_number', unique: true })
  policyNumber: string;

  /** Número que le puso la aseguradora. `policyNumber` es el nuestro. */
  @Index()
  @Column({ name: 'insurer_policy_number', type: 'varchar', nullable: true })
  insurerPolicyNumber: string | null;

  @Column({ name: 'business_type', type: 'enum', enum: BusinessType, default: BusinessType.NEW_BUSINESS })
  businessType: BusinessType;

  @ManyToOne(() => PolicyStatus, { eager: true })
  @JoinColumn({ name: 'policy_status_id' })
  policyStatus: PolicyStatus;

  @ManyToOne(() => PolicyCategory, { eager: true })
  @JoinColumn({ name: 'policy_category_id' })
  policyCategory: PolicyCategory;

  // --- Actores ---
  @ManyToOne(() => Client, { eager: true })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @ManyToOne(() => AccountGroup, { nullable: true })
  @JoinColumn({ name: 'group_id' })
  group: AccountGroup;

  @Column({ name: 'referrer_name', nullable: true })
  referrerName: string;

  @ManyToOne(() => Client, { nullable: true })
  @JoinColumn({ name: 'referrer_id' })
  referrer: Client;

  @ManyToOne(() => Agent, { eager: true })
  @JoinColumn({ name: 'agent_id' })
  agent: Agent;

  @ManyToOne(() => Insurer, { eager: true })
  @JoinColumn({ name: 'insurer_id' })
  insurer: Insurer;

  @ManyToOne(() => Plan, { eager: true })
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;

  // --- Fechas (Captura 2) ---
  @Column({ name: 'issued_date', type: 'date', nullable: true })
  issuedDate: Date;

  @Column({ name: 'validity_start', type: 'date' })
  validityStart: Date;

  @Column({ name: 'validity_end', type: 'date' })
  validityEnd: Date;

  @Column({ name: 'renewal_date', type: 'date', nullable: true })
  renewalDate: Date;

  @Column({ name: 'billing_date', type: 'date', nullable: true })
  billingDate: Date;

  // --- Prima / Financials (Captura 4 - Flattened) ---
  @Column({ default: 'USD', length: 3 })
  currency: string;

  @Column({ name: 'sum_insured', type: 'decimal', precision: 15, scale: 2, nullable: true })
  sumInsured: number;

  @Column({ name: 'net_premium', type: 'decimal', precision: 12, scale: 2 })
  netPremium: number;

  @Column({ name: 'tax_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  taxAmount: number;

  @Column({ name: 'total_premium', type: 'decimal', precision: 12, scale: 2 })
  totalPremium: number;

  /** Parte de la prima que comisiona. Vacía: la prima neta. */
  @Column({ name: 'commissionable_premium', type: 'decimal', precision: 12, scale: 2, nullable: true })
  commissionablePremium: number | null;

  @Column({ name: 'commission_percentage', type: 'decimal', precision: 5, scale: 2, nullable: true })
  commissionPercentage: number;

  /** Entre estas fechas los cobros no comisionan. Sin "hasta": indefinido. */
  @Column({ name: 'commission_suspended_from', type: 'date', nullable: true })
  commissionSuspendedFrom: string | null;

  @Column({ name: 'commission_suspended_to', type: 'date', nullable: true })
  commissionSuspendedTo: string | null;

  // --- Cancelación ---
  @Column({ name: 'cancellation_date', type: 'date', nullable: true })
  cancellationDate: string | null;

  @Column({ name: 'cancellation_reason', type: 'varchar', nullable: true })
  cancellationReason: string | null;

  @Column({ name: 'cancellation_notes', type: 'text', nullable: true })
  cancellationNotes: string | null;

  @Column({ name: 'payment_frequency', nullable: true })
  paymentFrequency: string;

  @Column({ name: 'payment_method', nullable: true })
  paymentMethod: string;

  /** Tarjeta con la que se paga: sólo últimos 4 dígitos y vencimiento (AAAA-MM). Nunca el número completo. */
  @Column({ name: 'card_last_digits', type: 'varchar', length: 4, nullable: true })
  cardLastDigits: string | null;

  @Column({ name: 'card_expiry', type: 'varchar', length: 7, nullable: true })
  cardExpiry: string | null;

  @Column({ name: 'number_of_installments', type: 'int', default: 1 })
  numberOfInstallments: number;

  // --- Self-Relation (Renovaciones) ---
  @ManyToOne(() => Policy, { nullable: true })
  @JoinColumn({ name: 'previous_policy_id' })
  previousPolicy: Policy;

  // --- Relaciones Hijas (OneToMany) ---
  @OneToMany(() => PolicyInsuredVehicle, (vehicle) => vehicle.policy, { cascade: true })
  insuredVehicles: PolicyInsuredVehicle[];

  @OneToMany(() => PolicyInsuredProperty, (property) => property.policy, { cascade: true })
  insuredProperties: PolicyInsuredProperty[];

  @OneToMany(() => PolicyDependent, (dependent) => dependent.policy, { cascade: true })
  dependents: PolicyDependent[];

  @OneToMany(() => PolicyBeneficiary, (beneficiary) => beneficiary.policy, { cascade: true })
  beneficiaries: PolicyBeneficiary[];

  @OneToMany(() => PolicyAdditionalCoverage, (coverage) => coverage.policy, { cascade: true })
  additionalCoverages: PolicyAdditionalCoverage[];

  @OneToMany(() => PolicyInstallment, (installment: PolicyInstallment) => installment.policy, { cascade: true })
  installments: PolicyInstallment[];

  @OneToMany(() => PolicyEndorsement, (e) => e.policy, { cascade: true })
  endorsements: PolicyEndorsement[];

  // --- Auditoría (Composición) ---
  @Column(() => AuditableEntity, { prefix: false })
  audit: AuditableEntity;
}
