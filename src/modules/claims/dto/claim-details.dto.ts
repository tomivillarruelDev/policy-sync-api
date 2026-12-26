import { Type } from 'class-transformer';
import {
    IsArray, IsBoolean, IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min, ValidateNested,
} from 'class-validator';

export class ClaimProcedureDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @IsNotEmpty()
    procedureType: string;

    @IsOptional()
    @IsString()
    paymentType?: string | null;

    @IsOptional()
    @IsDateString()
    effectiveDate?: string | null;

    @IsOptional()
    @IsDateString()
    reportDate?: string | null;

    @IsOptional()
    @IsDateString()
    promisedDate?: string | null;

    @IsOptional()
    @IsDateString()
    closingDate?: string | null;

    @IsNumber()
    @Min(0)
    amountClaimed: number;

    @IsNumber()
    @Min(0)
    deductible: number;

    @IsNumber()
    @Min(0)
    amountApproved: number;
}

export class ClaimInvoiceDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @IsNotEmpty()
    invoiceNumber: string;

    @IsNumber()
    @Min(0)
    amount: number;

    @IsOptional()
    @IsDateString()
    paymentDate?: string | null;
}

export class ClaimRequirementDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @IsNotEmpty()
    description: string;

    @IsBoolean()
    completed: boolean;
}

/** Reemplaza las tres listas del siniestro. */
export class ClaimDetailsDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ClaimProcedureDto)
    procedures: ClaimProcedureDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ClaimInvoiceDto)
    invoices: ClaimInvoiceDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ClaimRequirementDto)
    requirements: ClaimRequirementDto[];
}
