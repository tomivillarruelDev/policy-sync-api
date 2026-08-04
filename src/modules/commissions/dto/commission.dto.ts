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
    status: string;

    @Expose()
    dueDate: Date;

    @Expose()
    paymentDate: Date;
}
