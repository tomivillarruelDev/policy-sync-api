import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateClaimDto {
    @IsString()
    claimNumber: string;

    @IsOptional()
    @IsString()
    policyId?: string;

    @IsString()
    clientName: string;

    @IsString()
    insurerName: string;

    @IsDate()
    incidentDate: Date;

    @IsDate()
    claimDate: Date;

    @IsNumber()
    amountClaimed: number;

    @IsOptional()
    @IsNumber()
    amountApproved?: number;

    @IsString()
    status: string;

    @IsString()
    description: string;
}
