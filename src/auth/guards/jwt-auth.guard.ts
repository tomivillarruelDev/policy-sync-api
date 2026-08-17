import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Guard JWT global: exige token en todo el sistema salvo en las rutas marcadas
 * con `@Public()`.
 *
 * Hasta ahora ningún controller de negocio tenía guard, así que cualquiera con
 * la URL podía leer y escribir pólizas, siniestros o movimientos de caja. El
 * frontend ya manda `Authorization: Bearer` en cada request (ver
 * `auth.interceptor.ts`), así que no hace falta tocar el cliente.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
    constructor(private readonly reflector: Reflector) {
        super();
    }

    canActivate(context: ExecutionContext) {
        const esPublica = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (esPublica) return true;
        return super.canActivate(context);
    }
}
