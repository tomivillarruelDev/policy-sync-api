import { Expose } from 'class-transformer';

export class SaleDto {
    @Expose()
    id: string;

    @Expose()
    saleCode: string;

    @Expose()
    countryId: string;

    @Expose()
    countryName: string;

    @Expose()
    stateId: string;

    @Expose()
    stateName: string;

    @Expose()
    contactDate: Date;

    @Expose()
    clientId: string;

    @Expose()
    prospectType: 'REAL' | 'LEGAL';

    @Expose()
    clientName: string;

    @Expose()
    agentId: string;

    @Expose()
    agentName: string;

    @Expose()
    branchId: string;

    @Expose()
    branchName: string;

    @Expose()
    estimatedValue: number;

    @Expose()
    stage: string;

    @Expose()
    probability: number;

    @Expose()
    closingDate: Date;

    @Expose()
    source: string;

    @Expose()
    phone: string;

    @Expose()
    email: string;
}
