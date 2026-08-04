import { IsString, IsOptional, IsNumber, IsDate, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateIncentiveDto {
    @IsString()
    title: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsUUID()
    agentId?: string;

    @IsOptional()
    @IsString()
    agentName?: string;

    @IsNumber()
    targetAmount: number;

    @IsOptional()
    @IsNumber()
    currentAmount?: number;

    @IsNumber()
    rewardAmount: number;

    @IsDate()
    @Type(() => Date)
    startDate: Date;

    @IsDate()
    @Type(() => Date)
    endDate: Date;

    @IsOptional()
    @IsString()
    status?: string;
}
