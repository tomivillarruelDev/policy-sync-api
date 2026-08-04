import { Expose } from 'class-transformer';

export class IncentiveDto {
    @Expose()
    id: string;

    @Expose()
    title: string;

    @Expose()
    description: string;

    @Expose()
    agentId: string;

    @Expose()
    agentName: string;

    @Expose()
    targetAmount: number;

    @Expose()
    currentAmount: number;

    @Expose()
    rewardAmount: number;

    @Expose()
    startDate: Date;

    @Expose()
    endDate: Date;

    @Expose()
    status: string;
}
