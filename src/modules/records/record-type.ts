import { IsEnum, IsUUID } from 'class-validator';

/** De qué puede colgar una nota, una tarea o un archivo. */
export enum RecordType {
  POLICY = 'POLICY',
  CLIENT = 'CLIENT',
  CLAIM = 'CLAIM',
  SALE = 'SALE',
}

export class RecordRefDto {
  @IsEnum(RecordType)
  recordType: RecordType;

  @IsUUID()
  recordId: string;
}
