import { BadRequestException } from '@nestjs/common';
import { plainToInstance, Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Length, Max, Min, ValidateNested } from 'class-validator';
import type { DateFormat, Mapping } from './import-fields';

/** Lo que vale para todo el archivo. */
export class ImportOptionsDto {
  @IsUUID()
  planId: string;

  @IsUUID()
  agentId: string;

  @IsUUID()
  identificationTypeId: string;

  @IsOptional()
  @IsUUID()
  groupId?: string | null;

  @IsIn(['REAL', 'LEGAL'])
  personType: 'REAL' | 'LEGAL';

  @IsString()
  @Length(3, 3)
  currency: string;

  @IsIn(['DMY', 'MDY'])
  dateFormat: DateFormat;

  /** Cuotas mensuales de las filas que no lo traen. Vacío: sin cuotas. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  installments?: number | null;
}

/** Viaja junto al archivo, así que los objetos llegan como texto JSON. */
const json = (value: unknown) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    throw new BadRequestException('INVALID_IMPORT_OPTIONS');
  }
};

export class RunImportDto {
  @IsObject()
  @Transform(({ obj }) => json(obj.mapping))
  mapping: Mapping;

  @ValidateNested()
  @Type(() => ImportOptionsDto)
  @Transform(({ obj }) => plainToInstance(ImportOptionsDto, json(obj.options)))
  options: ImportOptionsDto;

  /** Revisa todas las filas sin guardar nada. */
  @IsBoolean()
  @Transform(({ obj }) => obj.dryRun === true || obj.dryRun === 'true')
  dryRun: boolean;
}
