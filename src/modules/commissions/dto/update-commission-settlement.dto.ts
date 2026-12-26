import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateCommissionSettlementDto } from './create-commission-settlement.dto';

export class UpdateCommissionSettlementDto extends PartialType(
    OmitType(CreateCommissionSettlementDto, ['commissionIds'] as const),
) {}
