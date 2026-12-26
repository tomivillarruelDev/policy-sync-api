import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';

export const CANCELLATION_REASONS = [
  'CLIENT_REQUEST', 'NON_PAYMENT', 'RISK_ENDED', 'REPLACED', 'INSURER_DECISION', 'OTHER',
] as const;

export class CancelPolicyDto {
  @IsDateString()
  date: string;

  @IsIn(CANCELLATION_REASONS)
  reason: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
