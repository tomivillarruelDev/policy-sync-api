import { IsString, IsOptional, IsNumber, IsDate } from 'class-validator';

export class CreateIncentiveDto {
    @IsString()
    title: string;

    @IsString()
    description: string;

    @IsString()
    agentName: string;

    @IsNumber()
    targetAmount: number;

    @IsOptional()
    @IsNumber()
    currentAmount?: number;

    @IsNumber()
    rewardAmount: number;

    @IsDate()
    startDate: Date;

    @IsDate()
    endDate: Date;

    @IsString()
    status: string;
}
