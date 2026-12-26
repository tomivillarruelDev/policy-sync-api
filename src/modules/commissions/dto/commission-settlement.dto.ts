import { Expose, Type } from 'class-transformer';
import { CommissionDto } from './commission.dto';

export class CommissionSettlementDto {
    @Expose()
    id: string;

    @Expose()
    settlementNumber: string;

    @Expose()
    settlementDate: Date;

    @Expose()
    insurerId: string;

    @Expose()
    agentId: string;

    @Expose()
    insurerName: string | null;

    @Expose()
    agentName: string | null;

    @Expose()
    totalAmount: number;

    @Expose()
    currency: string | null;

    @Expose()
    status: string;

    @Expose()
    notes: string;

    @Expose()
    @Type(() => CommissionDto)
    commissions: CommissionDto[];
}
