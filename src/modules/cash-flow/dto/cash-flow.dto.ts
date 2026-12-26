import { Expose } from 'class-transformer';

export class CashFlowDto {
    @Expose()
    id: string;

    @Expose()
    movementCode: string;

    @Expose()
    type: string;

    @Expose()
    concept: string;

    @Expose()
    amount: number;

    @Expose()
    currency: string | null;

    @Expose()
    isAutomatic: boolean;

    @Expose()
    category: string;

    @Expose()
    paymentMethod: string;

    @Expose()
    referenceNumber: string;

    @Expose()
    movementDate: Date;

    @Expose()
    agentId: string;

    @Expose()
    agentName: string;

    @Expose()
    insurerId: string;

    @Expose()
    insurerName: string;

    @Expose()
    policyId: string;

    @Expose()
    policyNumber: string;

    @Expose()
    agencyName: string;

    @Expose()
    agencyId: string;

    @Expose()
    settlementId: string;

    @Expose()
    settlementNumber: string;

    // "Usuario" es columna del listado de Caja en el mapa de módulos.
    @Expose()
    createdByName: string;
}
