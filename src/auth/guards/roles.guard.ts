import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { canAccess } from '../access';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/** Aplica los permisos de `access.ts`. Corre después de JwtAuthGuard. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) return true;

    const { method, route, user } = context.switchToHttp().getRequest();
    const path = String(route.path).replace(/^\/api/, '');
    if (!canAccess(user?.roles ?? [], `${method} ${path}`)) throw new ForbiddenException('FORBIDDEN_ACTION');
    return true;
  }
}
