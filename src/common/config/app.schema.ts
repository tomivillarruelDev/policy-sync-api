import * as Joi from 'joi';

/** Claves que están publicadas en el repo: con ellas cualquiera falsifica una sesión. */
const PUBLIC_SECRETS = ['secret', 'jwt_secret_desarrollo_local_cambiame_en_produccion'];

export const JoiValidation = Joi.object({
  HOST_API: Joi.string().default('localhost'),
  JWT_SECRET: Joi.when('STAGE', {
    is: 'production',
    then: Joi.string().min(32).invalid(...PUBLIC_SECRETS).required(),
    otherwise: Joi.string().default('secret'),
  }),
  STAGE: Joi.string().valid('development', 'production').default('development'),
  PORT: Joi.number().default(3000),

  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(5432),
  DB_USERNAME: Joi.string().default('root'),
  DB_PASSWORD: Joi.string().default('root'),
  DB_NAME: Joi.string().default('NEST_BACKEND'),
});
