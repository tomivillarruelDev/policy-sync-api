import { suggestMapping, toDate, toGender, toNumber } from './import-fields';

describe('importador', () => {
  it('propone columnas por título, sin importar acentos ni signos', () => {
    expect(suggestMapping(['Nº Póliza', 'ASEGURADO', 'D.N.I.', 'Vigencia Desde', 'Prima Total', 'Observaciones']))
      .toEqual({ policyNumber: 0, fullName: 1, validityStart: 3, totalPremium: 4 });
    expect(suggestMapping(['Policy Number', 'First Name', 'DNI'])).toEqual({ policyNumber: 0, firstName: 1, identification: 2 });
  });

  it.each([
    [1234.5, 1234.5], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['$ 1.234', 1234], ['1.234.567', 1234567],
    ['1234.5', 1234.5], ['12,30', 12.3], ['-50', -50], [null, null], ['  ', null],
  ])('número %s', (input, expected) => expect(toNumber(input, 'netPremium')).toBe(expected));
  it.each(['abc', '1-2'])('rechaza el número %s', input => expect(() => toNumber(input, 'netPremium')).toThrow('INVALID_NUMBER:netPremium'));

  it('género', () => {
    expect(['M', 'h', 'Varón', 'F', 'Mujer', null].map(toGender)).toEqual(['male', 'male', 'male', 'female', 'female', null]);
    expect(() => toGender('x')).toThrow('INVALID_GENDER');
  });

  it('fechas', () => {
    expect(toDate('2026-03-05', 'validityStart', 'DMY')).toBe('2026-03-05');
    expect(toDate('05/03/2026', 'validityStart', 'DMY')).toBe('2026-03-05');
    expect(toDate('05/03/2026', 'validityStart', 'MDY')).toBe('2026-05-03');
    expect(toDate(null, 'validityStart', 'DMY')).toBeNull();
    for (const bad of ['31/02/2026', '13/2026', 'mañana']) expect(() => toDate(bad, 'validityStart', 'DMY')).toThrow('INVALID_DATE');
  });
});
