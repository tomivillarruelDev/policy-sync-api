import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateQuotationDto {
    @IsOptional()
    @IsString()
    quotationNumber?: string;

    @IsOptional()
    @IsUUID()
    clientId?: string;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    @IsOptional()
    @IsUUID()
    branchId?: string;

    @IsOptional()
    @IsUUID()
    productId?: string;

    @IsOptional()
    @IsString()
    clientName?: string;

    @IsOptional()
    @IsString()
    insurerName?: string;

    @IsOptional()
    @IsString()
    branchName?: string;

    @IsOptional()
    @IsString()
    productName?: string;

    @IsNumber()
    estimatedPremium: number;

    @IsDate()
    @Type(() => Date)
    validUntil: Date;

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    notes?: string;
}
