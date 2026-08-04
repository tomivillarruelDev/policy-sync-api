import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateCashFlowDto {
    @IsString()
    movementCode: string;

    @IsString()
    type: string;

    @IsString()
    concept: string;

    @IsNumber()
    amount: number;

    @IsString()
    category: string;

    @IsString()
    paymentMethod: string;

    @IsOptional()
    @IsString()
    referenceNumber?: string;

    @IsDate()
    movementDate: Date;
}
