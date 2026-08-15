import { Injectable } from '@nestjs/common';
import {
    DataSource,
    EntityMetadata,
    EntitySubscriberInterface,
    EventSubscriber,
    InsertEvent,
    UpdateEvent,
} from 'typeorm';

import { RequestContext } from '../context/request-context';

/** Nombre de la propiedad embebida que declara AuditableEntity. */
const AUDIT_PROP = 'audit';

/**
 * Completa los campos de autoría de AuditableEntity.
 *
 * Las entidades embeben el bloque de auditoría como `audit` con `prefix: false`,
 * así que las columnas viven planas (`created_by`, `created_by_name`) pero se
 * escriben a través de esa propiedad. Sin usuario en contexto (seeders, tareas
 * programadas) los campos quedan nulos, que es lo correcto.
 */
@Injectable()
@EventSubscriber()
export class AuditSubscriber implements EntitySubscriberInterface {
    constructor(dataSource: DataSource) {
        dataSource.subscribers.push(this);
    }

    beforeInsert(event: InsertEvent<any>): void {
        const audit = this.auditDe(event.entity, event.metadata);
        const user = RequestContext.user;
        if (!audit || !user) return;

        const nombre = user.fullName || user.email || null;
        audit.createdBy = user.id;
        audit.createdByName = nombre;
        audit.updatedBy = user.id;
        audit.updatedByName = nombre;
    }

    beforeUpdate(event: UpdateEvent<any>): void {
        const audit = this.auditDe(event.entity, event.metadata);
        const user = RequestContext.user;
        if (!audit || !user) return;

        audit.updatedBy = user.id;
        audit.updatedByName = user.fullName || user.email || null;
    }

    /**
     * Devuelve el bloque `audit` de la entidad, creándolo si todavía no existe.
     *
     * La auditabilidad se decide por el metadata y no por la instancia: una
     * entidad recién construida no tiene la propiedad `audit` hasta que se le
     * asigna algo, así que preguntarle al objeto daría siempre que no.
     */
    private auditDe(entity: any, metadata?: EntityMetadata): Record<string, any> | null {
        if (!entity || !metadata) return null;

        const esAuditable = metadata.embeddeds.some(e => e.propertyName === AUDIT_PROP);
        if (!esAuditable) return null;

        if (!entity[AUDIT_PROP]) entity[AUDIT_PROP] = {};
        return entity[AUDIT_PROP];
    }
}
