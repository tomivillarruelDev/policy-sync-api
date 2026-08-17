import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca una ruta como accesible sin token.
 *
 * El guard JWT es global (ver `JwtAuthGuard` en app.module), así que todo queda
 * protegido por defecto y sólo lo que lleva este decorador se expone: login,
 * registro y el health check. Es más seguro que ir agregando `@Auth()` uno por
 * uno, porque un controller nuevo nace protegido en lugar de nacer abierto.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
