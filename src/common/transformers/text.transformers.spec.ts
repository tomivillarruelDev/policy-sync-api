import { ToTitleCase } from './text.transformers';

describe('ToTitleCase', () => {
  it.each([
    ['Álvarez', 'Álvarez'],
    ['ángel ñandú', 'Ángel Ñandú'],
    ['MARÍA DE LOS ÁNGELES', 'María De Los Ángeles'],
    ['  juan  ', 'Juan'],
  ])('%s -> %s', (value, expected) => {
    expect(ToTitleCase({ value } as any)).toBe(expected);
  });
});
