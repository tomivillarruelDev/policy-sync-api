import { AsyncLocalStorage } from 'async_hooks';

/** Datos del usuario que originó la request en curso. */
export interface RequestUser {
    id: string;
    fullName?: string;
    email?: string;
    roles?: string[];
    agentId?: string | null;
}

/** No coincide con ningún agente: una cuenta sin agente enlazado no ve nada. */
const NO_AGENT = '00000000-0000-0000-0000-000000000000';

/**
 * Usuario de la request en curso, para las capas que no la reciben: la auditoría
 * y el recorte de datos de los agentes.
 *
 * Lo abre un middleware (ver AppModule) y no un interceptor: así abarca toda la
 * request, incluidos los demás interceptores. Si se perdiera por el camino, el
 * recorte no se aplicaría y un agente vería todo.
 */
export class RequestContext {
    private static readonly storage = new AsyncLocalStorage<{ user?: RequestUser }>();

    /** `request.user` lo completa después JwtAuthGuard, por eso se guarda la request y no el usuario. */
    static run<T>(request: { user?: RequestUser }, fn: () => T): T {
        return this.storage.run(request, fn);
    }

    /** Undefined fuera de una request (seeders, tareas programadas) o si la ruta es pública. */
    static get user(): RequestUser | undefined {
        return this.storage.getStore()?.user;
    }

    /** Agente al que se limitan los datos, o null si quien consulta ve todo. */
    static get agentScope(): string | null {
        const user = this.user;
        return user?.roles?.includes('agent') ? user.agentId ?? NO_AGENT : null;
    }
}
