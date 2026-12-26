import { JoiValidation } from './app.schema';

describe('JWT_SECRET', () => {
  const check = (env: object) => JoiValidation.validate(env).error?.message;

  it('en desarrollo acepta la de ejemplo', () => expect(check({})).toBeUndefined());

  it.each([undefined, 'secret', 'jwt_secret_desarrollo_local_cambiame_en_produccion', 'corta'])(
    'en producción rechaza %s', JWT_SECRET => expect(check({ STAGE: 'production', JWT_SECRET })).toContain('JWT_SECRET'));

  it('en producción acepta una propia', () =>
    expect(check({ STAGE: 'production', JWT_SECRET: 'x'.repeat(40) })).toBeUndefined());
});
