import { IsNotEmpty, IsOptional, IsString, IsUUID, IsBoolean, IsDateString, IsArray, ValidateNested, IsNumber, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateContractLevelDto {
  @IsString()
  @IsNotEmpty()
  levelName: string;

  @IsNotEmpty()
  commissionPercentage: number;

  @IsUUID()
  @IsOptional()
  branchId?: string;

  @IsUUID()
  @IsOptional()
  productId?: string;
}

export class CreateContractDto {
  @IsString()
  @IsOptional()
  contractNumber?: string;

  @IsUUID()
  @IsNotEmpty()
  agentId: string;

  @IsUUID()
  @IsOptional()
  agencyId?: string;

  @IsUUID()
  @IsOptional()
  insurerId?: string;

  @IsUUID()
  @IsOptional()
  parentAgentId?: string | null;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  overridePercentage?: number | null;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateContractLevelDto)
  @IsOptional()
  levels?: CreateContractLevelDto[];
}
