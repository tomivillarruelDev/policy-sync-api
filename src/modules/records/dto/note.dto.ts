import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { NOTE_KINDS } from '../entities/note.entity';
import { RecordRefDto } from '../record-type';

export class CreateNoteDto extends RecordRefDto {
  @IsIn(NOTE_KINDS)
  kind: (typeof NOTE_KINDS)[number];

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  body: string;

  @IsOptional()
  @IsBoolean()
  officeOnly?: boolean;
}
