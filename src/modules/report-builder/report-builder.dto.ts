import { OmitType } from '@nestjs/mapped-types';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsDateString, IsIn, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { DATASETS } from './datasets';

export class ReportDto {
  @IsIn(Object.keys(DATASETS))
  dataset: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(40)
  @ArrayUnique()
  @IsString({ each: true })
  columns: string[];

  @IsOptional()
  @IsDateString()
  from?: string | null;

  @IsOptional()
  @IsDateString()
  to?: string | null;
}

export class ExportReportDto extends ReportDto {
  /** Títulos ya traducidos, por columna. */
  @IsObject()
  titles: Record<string, string>;
}

export class SaveReportDto extends OmitType(ReportDto, ['from', 'to'] as const) {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;
}
