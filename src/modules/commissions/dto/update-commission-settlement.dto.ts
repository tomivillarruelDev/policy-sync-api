import { PartialType } from '@nestjs/mapped-types';
import { CreateCommissionSettlementDto } from './create-commission-settlement.dto';

export class UpdateCommissionSettlementDto extends PartialType(CreateCommissionSettlementDto) {}
