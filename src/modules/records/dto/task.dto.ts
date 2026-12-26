import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { TASK_PRIORITIES, TASK_STATUSES } from '../entities/task.entity';
import { RecordType } from '../record-type';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsIn(TASK_PRIORITIES)
  priority?: (typeof TASK_PRIORITIES)[number];

  @IsOptional()
  @IsIn(TASK_STATUSES)
  status?: (typeof TASK_STATUSES)[number];

  @IsDateString()
  dueDate: string;

  /** Vacío: quien la crea. */
  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @IsOptional()
  @IsEnum(RecordType)
  recordType?: RecordType;

  @ValidateIf(task => !!task.recordType)
  @IsUUID()
  recordId?: string;
}

export class UpdateTaskDto extends PartialType(OmitType(CreateTaskDto, ['recordType', 'recordId'] as const)) {}

/** Sin registro: todas las que puede ver quien consulta. */
export class FindTasksDto {
  @IsOptional()
  @IsEnum(RecordType)
  recordType?: RecordType;

  @ValidateIf(query => !!query.recordType)
  @IsUUID()
  recordId?: string;
}
