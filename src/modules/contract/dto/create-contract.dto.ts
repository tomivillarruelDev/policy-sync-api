import { IsNotEmpty, IsOptional, IsString, IsUUID, IsBoolean, IsDateString } from 'class-validator';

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

  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
