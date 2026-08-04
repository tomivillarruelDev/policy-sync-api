import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateQuotationDto {
    @IsString()
    quotationNumber: string;

    @IsString()
    clientName: string;

    @IsString()
    insurerName: string;

    @IsString()
    branchName: string;

    @IsString()
    productName: string;

    @IsNumber()
    estimatedPremium: number;

    @IsDate()
    validUntil: Date;

    @IsString()
    status: string;

    @IsOptional()
    @IsString()
    notes?: string;
}
