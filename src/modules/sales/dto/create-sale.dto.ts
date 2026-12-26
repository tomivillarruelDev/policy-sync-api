import { IsString, IsOptional, IsNumber, IsDate, IsUUID, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSaleDto {
    @IsOptional()
    @IsString()
    saleCode?: string;

    // Ubicacion y seguimiento del prospecto (columnas del listado de CRM).
    @IsOptional()
    @IsUUID()
    countryId?: string;

    @IsOptional()
    @IsUUID()
    stateId?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    contactDate?: Date;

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
    @IsIn(['REAL', 'LEGAL'])
    prospectType?: 'REAL' | 'LEGAL';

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
