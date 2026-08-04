import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSaleDto {
    @IsOptional()
    @IsString()
    saleCode?: string;

    @IsOptional()
    @IsUUID()
    clientId?: string;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    @IsOptional()
    @IsUUID()
    branchId?: string;

    @IsOptional()
    @IsString()
    clientName?: string;

    @IsOptional()
    @IsString()
    agentName?: string;

    @IsOptional()
    @IsString()
    branchName?: string;

    @IsOptional()
    @IsNumber()
    estimatedValue?: number;

    @IsOptional()
    @IsString()
    stage?: string;

    @IsOptional()
    @IsNumber()
    probability?: number;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    closingDate?: Date;

    @IsOptional()
    @IsString()
    source?: string;

    @IsOptional()
    @IsString()
    phone?: string;

    @IsOptional()
    @IsString()
    email?: string;
}
