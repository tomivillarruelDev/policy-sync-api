import { Length, IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCashFlowDto {
    @IsOptional()
    @IsString()
    movementCode?: string;

    @IsString()
    type: string; // IN, OUT

    @IsString()
    concept: string;

    @IsNumber()
    amount: number;

    @IsOptional()
    @IsString()
    @Length(3, 3)
    currency?: string;

    @IsString()
    category: string;

    @IsString()
    paymentMethod: string;

    @IsOptional()
    @IsString()
    referenceNumber?: string;

    @IsDate()
    @Type(() => Date)
    movementDate: Date;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    @IsOptional()
    @IsUUID()
    policyId?: string;

    @IsOptional()
    @IsString()
    agentName?: string;

    @IsOptional()
    @IsString()
    insurerName?: string;

    @IsOptional()
    @IsString()
    agencyName?: string;

    @IsOptional()
    @IsUUID()
    agencyId?: string;

    // Liquidacion de comisiones que origina el egreso.
    @IsOptional()
    @IsUUID()
    settlementId?: string;
}
