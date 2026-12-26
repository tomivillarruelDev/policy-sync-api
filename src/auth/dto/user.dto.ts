import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { Role } from '../access';
import { RegisterDto } from './register.dto';

export class CreateUserDto extends RegisterDto {
  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsUUID()
  agentId?: string | null;
}

/** El correo es el usuario: no cambia. */
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['email'] as const)) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
