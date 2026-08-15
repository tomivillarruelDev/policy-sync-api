import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCommissionDto {
    @IsOptional()
    @IsString()
    commissionCode?: string;

    @IsOptional()
    @IsUUID()
    policyId?: string;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    // Contrato del agente que define el porcentaje aplicado.
    @IsOptional()
    @IsUUID()
    contractId?: string;

    @IsOptional()
    @IsUUID()
    settlementId?: string;

    @IsOptional()
    @IsString()
    policyNumber?: string;

    @IsOptional()
    @IsString()
    agentName?: string;

    @IsOptional()
    @IsString()
    insurerName?: string;

    @IsNumber()
    premiumAmount: number;

    @IsNumber()
    percentage: number;

    @IsOptional()
    @IsNumber()
    commissionAmount?: number;

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    dueDate?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    paymentDate?: Date;
}
