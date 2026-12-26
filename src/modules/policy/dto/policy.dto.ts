import { Expose } from 'class-transformer';
import { BusinessType } from '../enums/business-type.enum';

export class PolicyDto {
    @Expose()
    id: string;

    // --- Header ---
    @Expose()
    policyNumber: string;

    @Expose()
    insurerPolicyNumber: string | null;

    @Expose()
    businessType: BusinessType;

    // --- Flat Catalog IDs (Strict ID Pattern) ---
    @Expose()
    policyStatusId: string;

    @Expose()
    policyStatusName: string;

    @Expose()
    policyStatusNameEs: string;

    // El slug es el identificador estable del estado: `name` y `nameEs` son
    // etiquetas y cambian con el idioma. El Escritorio linkea al listado con
    // el criterio "vigente", y comparar por nombre lo rompería en inglés.
    @Expose()
    policyStatusSlug: string;

    @Expose()
    policyCategoryId: string;

    @Expose()
    policyCategoryName: string;

    // --- Flat Actor IDs ---
    @Expose()
    clientId: string;

    @Expose()
    groupId: string;

    // "Grupo" es columna del listado de Pólizas en el mapa de módulos.
    @Expose()
    groupName: string;

    @Expose()
    referrerId: string;

    @Expose()
    referrerName: string;

    @Expose()
    agentId: string;

    @Expose()
    insurerId: string;

    @Expose()
    planId: string;

    @Expose()
    productId: string;

    @Expose()
    branchId: string;

    @Expose()
    previousPolicyId: string;

    // --- Fechas ---
    @Expose()
    issuedDate: Date;

    @Expose()
    validityStart: Date;

    @Expose()
    validityEnd: Date;

    @Expose()
    renewalDate: Date;

    @Expose()
    billingDate: Date;

    // --- Financials ---
    @Expose()
    currency: string;

    @Expose()
    sumInsured: number;

    @Expose()
    netPremium: number;

    @Expose()
    taxAmount: number;

    @Expose()
    totalPremium: number;

    @Expose()
    commissionablePremium: number | null;

    @Expose()
    commissionPercentage: number;

    @Expose()
    commissionSuspendedFrom: string | null;

    @Expose()
    commissionSuspendedTo: string | null;

    @Expose()
    cancellationDate: string | null;

    @Expose()
    cancellationReason: string | null;

    @Expose()
    cancellationNotes: string | null;

    @Expose()
    paymentFrequency: string;

    @Expose()
    paymentMethod: string;

    @Expose()
    cardLastDigits: string | null;

    @Expose()
    cardExpiry: string | null;

    @Expose()
    numberOfInstallments: number;

    // --- Child Arrays (plain objects, mapeados en toDto) ---
    /** Patente del primer vehículo asegurado. "Placa" es columna del listado
     *  de Pólizas en el mapa de módulos, y sacarla del array anidado en cada
     *  fila obligaría a la tabla a conocer la estructura de riesgo. */
    @Expose()
    plate: string;

    @Expose()
    insuredVehicles: any[];

    @Expose()
    insuredProperties: any[];

    @Expose()
    dependents: any[];

    @Expose()
    beneficiaries: any[];

    @Expose()
    additionalCoverages: any[];

    @Expose()
    installments: any[];

    @Expose()
    endorsements: any[];

    // --- Flattened Display Info ---
    @Expose()
    clientName: string; // client.realPerson.firstName + lastName

    @Expose()
    agentName: string; // agent.realPerson.firstName + lastName

    @Expose()
    insurerName: string;

    @Expose()
    branchName: string;

    @Expose()
    productName: string;

    @Expose()
    planName: string;
}
