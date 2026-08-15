import { Expose } from 'class-transformer';

export class ClaimDto {
    @Expose()
    id: string;

    @Expose()
    claimNumber: string;

    @Expose()
    companyClaimNumber: string;

    @Expose()
    claimType: string;

    @Expose()
    policyId: string;

    @Expose()
    policyNumber: string;

    @Expose()
    clientId: string;

    @Expose()
    clientName: string;

    @Expose()
    reclamanteId: string;

    @Expose()
    reclamanteName: string;

    @Expose()
    insurerId: string;

    @Expose()
    insurerName: string;

    @Expose()
    branchId: string;

    @Expose()
    branchName: string;

    @Expose()
    insuredRiskId: string;

    // "Creado por" es columna del listado de Siniestros en el mapa de módulos.
    @Expose()
    createdByName: string;

    @Expose()
    incidentDate: Date;

    @Expose()
    claimDate: Date;

    @Expose()
    amountClaimed: number;

    @Expose()
    amountApproved: number;

    @Expose()
    status: string;

    @Expose()
    description: string;
}
