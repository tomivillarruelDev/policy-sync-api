import { BadRequestException } from '@nestjs/common';
import { CellValue, Workbook } from 'exceljs';
import { extname } from 'path';
import { Readable } from 'stream';

export const MAX_ROWS = 1000;

/** Texto, número, fecha AAAA-MM-DD ya resuelta, o vacío. */
export type Cell = string | number | null;

export interface ImportFile {
  headers: string[];
  /** `line` es la fila tal como se ve en Excel. */
  rows: { line: number; cells: Cell[] }[];
}

function toCell(value: CellValue): Cell {
  if (value === null || value === undefined) return null;
  // Excel guarda las fechas sin zona: exceljs las entrega en UTC.
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map(part => part.text).join('').trim() || null;
    if ('result' in value) return toCell(value.result as CellValue);
    if ('text' in value) return toCell(value.text as CellValue);
    return null; // error de fórmula
  }
  if (typeof value === 'number') return value;
  return String(value).trim() || null;
}

/** Primera hoja de un .xlsx, o un .csv separado por coma o punto y coma. */
export async function readImportFile(name: string, content: Buffer): Promise<ImportFile> {
  const workbook = new Workbook();
  try {
    if (extname(name).toLowerCase() === '.csv') {
      const text = content.toString('utf8').replace(/^\uFEFF/, '');
      const [firstLine] = text.split('\n', 1);
      const delimiter = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
      // Sin conversión automática: se perderían los ceros a la izquierda.
      await workbook.csv.read(Readable.from([text]), { parserOptions: { delimiter }, map: value => value });
    } else {
      await workbook.xlsx.load(content as any);
    }
  } catch {
    throw new BadRequestException('IMPORT_FILE_UNREADABLE');
  }

  const lines: ImportFile['rows'] = [];
  workbook.worksheets[0]?.eachRow((row, line) => {
    const cells = Array.from({ length: row.cellCount }, (_, index) => toCell(row.getCell(index + 1).value));
    if (cells.some(cell => cell !== null)) lines.push({ line, cells });
  });

  // Los títulos suelen venir después de un encabezado con el logo o la fecha:
  // se toma la primera fila con al menos tres columnas de texto.
  const start = lines.findIndex(({ cells }) => cells.filter(cell => typeof cell === 'string').length >= 3);
  if (start < 0 || start === lines.length - 1) throw new BadRequestException('IMPORT_FILE_EMPTY');
  const rows = lines.slice(start + 1);
  if (rows.length > MAX_ROWS) throw new BadRequestException('IMPORT_TOO_MANY_ROWS');

  return { headers: lines[start].cells.map((cell, index) => String(cell ?? `Columna ${index + 1}`)), rows };
}
