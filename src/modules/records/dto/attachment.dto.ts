import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { RecordRefDto } from '../record-type';

export class CreateAttachmentDto extends RecordRefDto {
  // Llega como texto dentro del formulario de subida.
  @IsOptional()
  @IsBoolean()
  @Transform(({ obj }) => obj.officeOnly === true || obj.officeOnly === 'true')
  officeOnly?: boolean;
}
