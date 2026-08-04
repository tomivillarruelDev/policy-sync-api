import { IsNotEmpty, IsString, IsNumber, IsOptional, IsDateString } from 'class-validator';

export class CreatePolicyEndorsementDto {
  @IsString()
  @IsNotEmpty()
  endorsementNumber: string;

  @IsString()
  @IsNotEmpty()
  endorsementType: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  effectiveDate: string;

  @IsOptional()
  @IsNumber()
  premiumImpact?: number;
}
