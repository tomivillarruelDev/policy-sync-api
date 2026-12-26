import { Cell } from './import-file';

export type DateFormat = 'DMY' | 'MDY';

/** Campos que se pueden traer del archivo, con los títulos con que suelen venir. */
export const IMPORT_FIELDS = {
  policyNumber: ['poliza', 'numero de poliza', 'nro poliza', 'nro de poliza', 'n poliza', 'policy', 'policy number', 'policy no', 'certificado', 'certificate', 'certificate number'],
  fullName: ['asegurado', 'nombre completo', 'nombre y apellido', 'apellido y nombre', 'cliente', 'titular', 'insured', 'insured name', 'full name', 'name', 'razon social'],
  firstName: ['nombre', 'nombres', 'first name'],
  lastName: ['apellido', 'apellidos', 'last name', 'surname'],
  identification: ['dni', 'documento', 'nro documento', 'numero de documento', 'identificacion', 'cedula', 'cuit', 'cuil', 'pasaporte', 'passport', 'id number', 'identification'],
  email: ['email', 'e mail', 'mail', 'correo', 'correo electronico'],
  phone: ['telefono', 'celular', 'tel', 'phone', 'phone number', 'mobile'],
  birthDate: ['fecha de nacimiento', 'fecha nacimiento', 'nacimiento', 'birth date', 'date of birth', 'dob', 'birthday'],
  gender: ['genero', 'sexo', 'gender', 'sex'],
  validityStart: ['vigencia desde', 'inicio de vigencia', 'inicio vigencia', 'fecha de inicio', 'desde', 'effective date', 'start date', 'inception date'],
  validityEnd: ['vigencia hasta', 'fin de vigencia', 'fin vigencia', 'vencimiento', 'fecha de vencimiento', 'hasta', 'expiration date', 'end date', 'expiry date'],
  netPremium: ['prima neta', 'prima', 'net premium', 'premium'],
  taxAmount: ['impuestos', 'impuesto', 'iva', 'tax', 'taxes'],
  totalPremium: ['prima total', 'premio', 'total', 'prima anual', 'total premium', 'annual premium'],
  sumInsured: ['suma asegurada', 'capital asegurado', 'sum insured', 'coverage amount'],
  installments: ['cuotas', 'cantidad de cuotas', 'installments'],
  plate: ['patente', 'placa', 'dominio', 'plate', 'license plate'],
  brand: ['marca', 'brand', 'make'],
  model: ['modelo', 'model'],
  year: ['ano', 'anio', 'year'],
} as const;

export type ImportField = keyof typeof IMPORT_FIELDS;
/** Campo -> número de columna. */
export type Mapping = Partial<Record<ImportField, number>>;

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Propone una columna por campo, sólo con títulos conocidos: adivinar de más es peor que preguntar. */
export function suggestMapping(headers: string[]): Mapping {
  const titles = headers.map(normalize);
  const mapping: Mapping = {};
  for (const [field, aliases] of Object.entries(IMPORT_FIELDS)) {
    const column = titles.findIndex(title => (aliases as readonly string[]).includes(title));
    if (column >= 0) mapping[field as ImportField] = column;
  }
  return mapping;
}

/** Error de una celda: se informa en su fila y no frena al resto. */
export class RowError extends Error {}

export const toText = (cell: Cell | undefined): string | null => (cell === null || cell === undefined ? null : String(cell).trim() || null);

/** Entiende 1.234,56 y 1,234.56. Un solo separador con tres dígitos detrás es de miles. */
export function toNumber(cell: Cell | undefined, field: ImportField): number | null {
  if (typeof cell === 'number') return cell;
  const text = toText(cell)?.replace(/[^\d.,-]/g, '');
  if (!text) {
    if (toText(cell)) throw new RowError(`INVALID_NUMBER:${field}`);
    return null;
  }
  const last = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  const separators = text.replace(/[\d-]/g, '');
  const isThousands = new Set(separators).size === 1 && (separators.length > 1 || text.length - last - 1 === 3);
  const value = last < 0 || isThousands
    ? Number(text.replace(/[.,]/g, ''))
    : Number(`${text.slice(0, last).replace(/[.,]/g, '')}.${text.slice(last + 1)}`);
  if (!Number.isFinite(value)) throw new RowError(`INVALID_NUMBER:${field}`);
  return value;
}

/** Entiende M/F, H/M y las palabras en castellano o inglés. "M" sola es masculino. */
export function toGender(cell: Cell | undefined): 'male' | 'female' | null {
  const text = normalize(toText(cell) ?? '');
  if (!text) return null;
  if (['m', 'h', 'masculino', 'hombre', 'varon', 'male', 'man'].includes(text)) return 'male';
  if (['f', 'femenino', 'mujer', 'female', 'woman'].includes(text)) return 'female';
  throw new RowError('INVALID_GENDER:gender');
}

/** AAAA-MM-DD. Las celdas de fecha ya vienen así; en las de texto manda el formato elegido. */
export function toDate(cell: Cell | undefined, field: ImportField, format: DateFormat): string | null {
  const text = toText(cell);
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  const local = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!iso && !local) throw new RowError(`INVALID_DATE:${field}`);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : (format === 'DMY' ? [local![3], local![2], local![1]] : [local![3], local![1], local![2]]).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new RowError(`INVALID_DATE:${field}`);
  return date.toISOString().slice(0, 10);
}
