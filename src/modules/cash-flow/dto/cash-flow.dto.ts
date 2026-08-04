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
    category: string;

    @Expose()
    paymentMethod: string;

    @Expose()
    referenceNumber: string;

    @Expose()
    movementDate: Date;
}
