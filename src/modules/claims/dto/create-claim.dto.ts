import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateClaimDto {
    @IsOptional()
    @IsString()
    claimNumber?: string;

    @IsOptional()
    @IsString()
    companyClaimNumber?: string;

    @IsOptional()
    @IsString()
    claimType?: string;

    @IsOptional()
    @IsUUID()
    policyId?: string;

    @IsOptional()
    @IsUUID()
    clientId?: string;

    @IsOptional()
    @IsUUID()
    reclamanteId?: string;

    @IsOptional()
    @IsUUID()
    insurerId?: string;

    @IsOptional()
    @IsUUID()
    branchId?: string;

    // Bien afectado dentro de la póliza. Admite el centinela 'GLOBAL', por eso
    // se valida como string y no como UUID.
    @IsOptional()
    @IsString()
    insuredRiskId?: string;

    @IsOptional()
    @IsString()
    clientName?: string;

    @IsOptional()
    @IsString()
    reclamanteName?: string;

    @IsOptional()
    @IsString()
    insurerName?: string;

    @IsOptional()
    @IsString()
    branchName?: string;

    @IsOptional()
    @IsString()
    policyNumber?: string;

    @IsDate()
    @Type(() => Date)
    incidentDate: Date;

    @IsDate()
    @Type(() => Date)
    claimDate: Date;

    @IsNumber()
    amountClaimed: number;

    @IsOptional()
    @IsNumber()
    amountApproved?: number;

    @IsOptional()
    @IsString()
    // Acepta tambien el vocabulario legacy (PENDING, PAID, ...): el service
    // lo normaliza a los estados del mapa antes de guardar.
    status?: string;

    @IsOptional()
    @IsString()
    description?: string;
}
