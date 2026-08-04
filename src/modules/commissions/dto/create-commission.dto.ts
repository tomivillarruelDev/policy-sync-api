import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateCommissionDto {
    @IsString()
    commissionCode: string;

    @IsString()
    policyNumber: string;

    @IsString()
    agentName: string;

    @IsString()
    insurerName: string;

    @IsNumber()
    premiumAmount: number;

    @IsNumber()
    percentage: number;

    @IsNumber()
    commissionAmount: number;

    @IsString()
    status: string;

    @IsDate()
    dueDate: Date;

    @IsOptional()
    @IsDate()
    paymentDate?: Date;
}
