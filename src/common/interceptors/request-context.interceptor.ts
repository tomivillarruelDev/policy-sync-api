import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { RequestContext } from '../context/request-context';

/**
 * Deja el usuario autenticado en el contexto de la request: AuditSubscriber
 * registra quién guarda, y los listados se limitan a lo del agente que consulta.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const user = context.switchToHttp().getRequest()?.user;
        const current = user && {
            id: user.id, fullName: user.fullName, email: user.email, roles: user.roles, agentId: user.agentId,
        };
        return RequestContext.run(current, () => next.handle());
    }
}
