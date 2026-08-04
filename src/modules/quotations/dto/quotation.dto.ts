import { Expose } from 'class-transformer';

export class QuotationDto {
    @Expose()
    id: string;

    @Expose()
    quotationNumber: string;

    @Expose()
    clientName: string;

    @Expose()
    insurerName: string;

    @Expose()
    branchName: string;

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
