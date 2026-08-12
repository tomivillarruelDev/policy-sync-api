import { IsNotEmpty, IsOptional, IsString, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { ToUpperCase, Trim } from '../../../common/transformers/text.transformers';

export class CreateAgencyDto {
  @IsString()
  @IsNotEmpty()
  @Transform(ToUpperCase)
  code: string;

  @IsString()
  @IsNotEmpty()
  @Transform(Trim)
  name: string;

  @IsString()
  @IsOptional()
  licenseNumber?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
