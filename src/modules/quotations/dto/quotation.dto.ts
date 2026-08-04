import { Expose } from 'class-transformer';

export class QuotationDto {
    @Expose()
    id: string;

    @Expose()
    quotationNumber: string;

    @Expose()
    clientId: string;

    @Expose()
    clientName: string;

    @Expose()
    insurerId: string;

    @Expose()
    insurerName: string;

    @Expose()
    branchId: string;

    @Expose()
    branchName: string;

    @Expose()
    productId: string;

    @Expose()
    productName: string;

    @Expose()
    estimatedPremium: number;

    @Expose()
    validUntil: Date;

    @Expose()
    status: string;

    @Expose()
    notes: string;
}
