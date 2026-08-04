import { Expose } from 'class-transformer';

export class ClaimDto {
    @Expose()
    id: string;

    @Expose()
    claimNumber: string;

    @Expose()
    policyId: string;

    @Expose()
    clientName: string;

    @Expose()
    insurerName: string;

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
