import { Expose } from 'class-transformer';

export class CommissionDto {
    @Expose()
    id: string;

    @Expose()
    commissionCode: string;

    @Expose()
    policyId: string;

    @Expose()
    policyNumber: string;

    @Expose()
    agentId: string;

    @Expose()
    agentName: string;

    @Expose()
    kind: string;

    // Quién vendió, cuando la comisión es de un superior.
    @Expose()
    sourceAgentName: string | null;

    @Expose()
    insurerId: string;

    @Expose()
    insurerName: string;

    @Expose()
    premiumAmount: number;

    @Expose()
    percentage: number;

    @Expose()
    commissionAmount: number;

    @Expose()
    currency: string | null;

    @Expose()
    status: string;

    @Expose()
    dueDate: Date;

    @Expose()
    paymentDate: Date;

    // Contrato del agente que define el porcentaje aplicado.
    @Expose()
    contractId: string;

    @Expose()
    contractNumber: string;

    // Liquidacion a la que pertenece la comision. Es el ultimo eslabon de la
    // cadena prima -> comision -> liquidacion del mapa de modulos.
    @Expose()
    settlementId: string;

    @Expose()
    settlementNumber: string;
}
