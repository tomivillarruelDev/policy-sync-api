import { ArrayNotEmpty, IsArray, IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCommissionSettlementDto {
    @IsOptional()
    @IsString()
    settlementNumber?: string;

    /** Por defecto, hoy. */
    @IsOptional()
    @IsDate()
    @Type(() => Date)
    settlementDate?: Date;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    /** Con `commissionIds` lo calcula el backend y este valor se ignora. */
    @IsOptional()
    @IsNumber()
    totalAmount?: number;

    /** Comisiones pendientes que se liquidan. */
    @IsOptional()
    @IsArray()
    @ArrayNotEmpty()
    @IsUUID(undefined, { each: true })
    commissionIds?: string[];

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    notes?: string;
}
