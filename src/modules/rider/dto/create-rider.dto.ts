import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ToUpperCase, Trim } from '../../../common/transformers/text.transformers';

export class CreateRiderDto {
  @IsString()
  @IsOptional()
  @Transform(ToUpperCase)
  code?: string;

  @IsString()
  @IsNotEmpty()
  @Transform(Trim)
  name: string;

  @IsString()
  @IsOptional()
  @Transform(Trim)
  description?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  defaultPrice?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsUUID()
  @IsOptional()
  productId?: string;
}
