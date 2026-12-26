import { PickType } from '@nestjs/mapped-types';
import { IsString } from 'class-validator';
import { RegisterDto } from './register.dto';

/** `password` es la nueva, con las mismas reglas que al registrarse. */
export class ChangePasswordDto extends PickType(RegisterDto, ['password'] as const) {
  @IsString()
  currentPassword: string;
}
