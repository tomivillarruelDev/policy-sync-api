import { IsNotEmpty, IsString, IsUUID, IsEnum, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { ToUpperCase, Trim } from '../../../common/transformers/text.transformers';
import { RiskType } from '../enums/risk-type.enum';

export class CreateBranchDto {
    @IsNotEmpty()
    @IsUUID()
    insurerId: string;

    @IsNotEmpty()
    @IsString()
    @Transform(Trim)
    name: string;

    @IsNotEmpty()
    @IsString()
    @Transform(ToUpperCase)
    code: string;

    @IsOptional()
    @Transform(({ value }) => (!value ? undefined : value))
    @IsEnum(RiskType)
    riskType?: RiskType;
}
