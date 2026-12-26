import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class ChangeAgentDto {
  @IsUUID()
  agentId: string;

  /** Día desde el que comisiona el agente nuevo. Puede ser futuro. */
  @IsDateString()
  commissionFrom: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
