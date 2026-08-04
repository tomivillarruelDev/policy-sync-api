import { Expose } from 'class-transformer';

export class CommissionDto {
    @Expose()
    id: string;

    @Expose()
    commissionCode: string;

    @Expose()
    policyNumber: string;

    @Expose()
    agentName: string;

    @Expose()
    insurerName: string;

    @Expose()
    premiumAmount: number;

    @Expose()
    percentage: number;

    @Expose()
    commissionAmount: number;

    @Expose()
    status: string;

    @Expose()
    dueDate: Date;

    @Expose()
    paymentDate: Date;
}
