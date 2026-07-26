import { Transform } from 'class-transformer';
import { ToLowerCase } from '../../../common/transformers/text.transformers';
import { IsEmail, IsNotEmpty, IsUUID, Matches } from 'class-validator';

export class CreateEmailDto {
  @IsEmail({}, { message: 'INVALID_EMAIL' })
  @IsNotEmpty()
  @Transform(ToLowerCase)
  @Matches(/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i, {
    message: 'INVALID_EMAIL',
  })
  account: string;

  @IsUUID()
  @IsNotEmpty()
  personId: string;
}
