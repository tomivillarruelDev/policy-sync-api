import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, StreamableFile } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Workbook } from 'exceljs';
import { DataSource, Repository } from 'typeorm';
import { ColumnType, DATASETS } from './datasets';
import { ExportReportDto, ReportDto, SaveReportDto } from './report-builder.dto';
import { SavedReport } from './saved-report.entity';

const PREVIEW_ROWS = 50;
const MAX_ROWS = 50_000;

/** Reportes a medida: se eligen los datos, las columnas y las fechas. */
@Controller('report-builder')
export class ReportBuilderController {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SavedReport) private readonly reports: Repository<SavedReport>,
  ) {}

  /** Qué columnas tiene cada conjunto de datos. */
  @Get('datasets')
  findDatasets() {
    return Object.entries(DATASETS).map(([key, { columns }]) => ({
      key, columns: Object.entries(columns).map(([column, [, type]]) => ({ key: column, type })),
    }));
  }

  @Get('saved')
  async findSaved() {
    const reports = await this.reports.find({ order: { name: 'ASC', id: 'ASC' } });
    return reports.map(({ id, name, dataset, columns }) => ({ id, name, dataset, columns }));
  }

  @Post('saved')
  async save(@Body() dto: SaveReportDto) {
    this.columnsOf(dto);
    const { id, name, dataset, columns } = await this.reports.save(this.reports.create(dto));
    return { id, name, dataset, columns };
  }

  @Delete('saved/:id')
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.reports.softDelete(id);
  }

  @Post('preview')
  async preview(@Body() dto: ReportDto) {
    const rows = await this.query(dto, PREVIEW_ROWS + 1);
    return { rows: rows.slice(0, PREVIEW_ROWS), hasMore: rows.length > PREVIEW_ROWS };
  }

  @Post('export')
  async export(@Body() dto: ExportReportDto): Promise<StreamableFile> {
    const types = this.columnsOf(dto).map(([, type]) => type);
    const rows = await this.query(dto, MAX_ROWS);

    const workbook = new Workbook();
    const sheet = workbook.addWorksheet('Reporte', { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.addRow(dto.columns.map(column => String(dto.titles[column] ?? column))).font = { bold: true };
    // Fechas como fechas: así Excel las puede ordenar y filtrar.
    for (const row of rows) sheet.addRow(row.map((value, index) => (types[index] === 'date' && value ? new Date(`${value}T00:00:00Z`) : value)));
    types.forEach((type, index) => {
      const column = sheet.getColumn(index + 1);
      column.width = type === 'text' ? 26 : 16;
      if (type === 'date') column.numFmt = 'dd/mm/yyyy';
      if (type === 'number') column.numFmt = '#,##0.##';
    });
    return new StreamableFile(Buffer.from(await workbook.xlsx.writeBuffer()), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="reporte.xlsx"',
    });
  }

  private columnsOf({ dataset, columns }: Pick<ReportDto, 'dataset' | 'columns'>): [string, ColumnType][] {
    const available = DATASETS[dataset].columns;
    return columns.map(column => {
      if (!Object.keys(available).includes(column)) throw new BadRequestException('INVALID_REPORT_COLUMN');
      return available[column];
    });
  }

  private async query(dto: ReportDto, limit: number): Promise<(string | number | null)[][]> {
    const { source, date } = DATASETS[dto.dataset];
    const columns = this.columnsOf(dto);
    const select = columns.map(([sql, type], index) =>
      `${type === 'date' ? `to_char(${sql}, 'YYYY-MM-DD')` : type === 'number' ? `(${sql})::float8` : sql} AS c${index}`);
    const rows = await this.dataSource.query(`
      SELECT ${select.join(', ')} FROM ${source}
        AND ($1::date IS NULL OR ${date} >= $1::date) AND ($2::date IS NULL OR ${date} < $2::date + 1)
      ORDER BY ${date} DESC NULLS LAST LIMIT $3`, [dto.from?.slice(0, 10) ?? null, dto.to?.slice(0, 10) ?? null, limit]);
    return rows.map((row: Record<string, any>) => columns.map((_, index) => row[`c${index}`]));
  }
}
