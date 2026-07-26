import { PartialType } from '@nestjs/mapped-types';
import { CreateBranchDto } from './create-branch.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { RiskType } from '../enums/risk-type.enum';

export class UpdateBranchDto extends PartialType(CreateBranchDto) {
    @IsOptional()
    @IsEnum(RiskType)
    riskType?: RiskType;
}
