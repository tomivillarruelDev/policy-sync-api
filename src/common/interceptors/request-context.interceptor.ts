import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Observable, from, switchMap } from 'rxjs';

import { RequestContext, RequestUser } from '../context/request-context';
import { User } from '../../auth/entities/user.entity';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';

/**
 * Deja el usuario autenticado disponible en el contexto de la request, para que
 * AuditSubscriber pueda registrar quién crea y quién modifica cada registro.
 *
 * Resuelve el usuario del token en lugar de leer `req.user`: los controllers de
 * negocio no tienen guard, así que la estrategia JWT nunca corre y `req.user`
 * está siempre vacío. El front sí manda `Authorization: Bearer` en toda
 * request, y de ahí se saca la identidad.
 *
 * No autoriza nada: un token inválido o ausente sólo deja la autoría en nulo,
 * nunca rechaza la request. Proteger las rutas es una decisión aparte.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
    /** Cache id -> nombre, para no ir a la base en cada request. */
    private readonly nombrePorUsuario = new Map<string, string | null>();

    constructor(
        private readonly jwtService: JwtService,
        @InjectRepository(User)
        private readonly userRepository: Repository<User>,
    ) { }

    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const req = context.switchToHttp().getRequest();

        // Si algún guard ya resolvió el usuario, se usa ese.
        if (req?.user?.id) {
            const u = req.user;
            return RequestContext.run(
                { id: u.id, fullName: u.fullName, email: u.email },
                () => next.handle(),
            );
        }

        const payload = this.leerToken(req);
        if (!payload) return RequestContext.run(undefined, () => next.handle());

        return from(this.resolverUsuario(payload)).pipe(
            switchMap(user => RequestContext.run(user, () => next.handle())),
        );
    }

    /** Decodifica y valida el bearer token. Null si falta o no es válido. */
    private leerToken(req: any): JwtPayload | null {
        const header: string | undefined = req?.headers?.authorization;
        if (!header?.startsWith('Bearer ')) return null;

        try {
            return this.jwtService.verify<JwtPayload>(header.slice(7));
        } catch {
            return null;
        }
    }

    private async resolverUsuario(payload: JwtPayload): Promise<RequestUser> {
        if (this.nombrePorUsuario.has(payload.id)) {
            return { id: payload.id, email: payload.email, fullName: this.nombrePorUsuario.get(payload.id) ?? undefined };
        }

        let fullName: string | null = null;
        try {
            const user = await this.userRepository.findOne({
                where: { id: payload.id },
                select: { id: true, fullName: true },
            });
            fullName = user?.fullName ?? null;
        } catch {
            // Si la consulta falla se sigue sin nombre: la autoría es
            // informativa y nunca debe tumbar la request.
        }

        this.nombrePorUsuario.set(payload.id, fullName);
        return { id: payload.id, email: payload.email, fullName: fullName ?? undefined };
    }
}
