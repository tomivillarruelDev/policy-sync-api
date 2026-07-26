import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ToSentenceCase, Trim } from '../../../common/transformers/text.transformers';
import { CreatePersonDto } from './create-person.dto';

export class CreateLegalPersonDto extends CreatePersonDto {
  @IsNotEmpty()
  @MaxLength(50)
  @IsString()
  @Transform(Trim)
  organizationName: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(Trim)
  socialReason?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: false }, { message: 'website: INVALID_URL' })
  website?: string | null;
}
