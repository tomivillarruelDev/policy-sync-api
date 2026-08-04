import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateSaleDto {
    @IsString()
    saleCode: string;

    @IsString()
    clientName: string;

    @IsString()
    agentName: string;

    @IsString()
    branchName: string;

    @IsNumber()
    estimatedValue: number;

    @IsString()
    stage: string;

    @IsNumber()
    probability: number;

    @IsOptional()
    @IsDate()
    closingDate?: Date;
}
