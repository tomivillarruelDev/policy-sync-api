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

interface Store {
    user?: RequestUser;
}

/**
 * Contexto de request basado en AsyncLocalStorage.
 *
 * Permite que capas que no reciben la request (como un subscriber de TypeORM)
 * sepan qué usuario está guardando, sin arrastrar el objeto request por todas
 * las firmas de los services. Usa `async_hooks` del runtime, sin dependencias
 * nuevas.
 */
export class RequestContext {
    private static readonly storage = new AsyncLocalStorage<Store>();

    /** Corre `fn` con el usuario asociado al contexto. */
    static run<T>(user: RequestUser | undefined, fn: () => T): T {
        return this.storage.run({ user }, fn);
    }

    /** Usuario de la request en curso, o undefined fuera de una request
     *  (seeders, tareas programadas, tests). */
    static get user(): RequestUser | undefined {
        return this.storage.getStore()?.user;
    }

    /** Agente al que se limitan los datos, o null si quien consulta ve todo. */
    static get agentScope(): string | null {
        const user = this.user;
        return user?.roles?.includes('agent') ? user.agentId ?? NO_AGENT : null;
    }
}
