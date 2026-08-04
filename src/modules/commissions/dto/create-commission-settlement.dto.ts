import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCommissionSettlementDto {
    @IsOptional()
    @IsString()
    settlementNumber?: string;

    @IsDate()
    @Type(() => Date)
    settlementDate: Date;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    @IsNumber()
    totalAmount: number;

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    notes?: string;
}
