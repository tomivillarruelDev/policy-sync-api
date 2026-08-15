/**
 * Sincroniza las claves foráneas de un DTO con las propiedades de relación
 * de la entidad.
 *
 * Al guardar, TypeORM prioriza el objeto de relación cargado por encima de la
 * columna FK. Si en un update sólo se asigna `policyId`, la relación `policy`
 * que quedó cargada desde la base vuelve a escribir el valor anterior: la API
 * responde 200 y el cambio se descarta en silencio. Este helper aplica el
 * cambio de los dos lados para que el update haga lo que dice que hace.
 *
 * Sólo toca las claves que el DTO trae de verdad, así un PATCH parcial no
 * borra relaciones que el cliente ni mencionó. Un valor nulo o vacío
 * desasocia.
 *
 * @param entity   Entidad cargada con sus relaciones.
 * @param dto      DTO del update.
 * @param relationByIdKey Mapa `claveFK -> propiedadDeRelacion`.
 *
 * @example
 * syncRelationIds(claim, updateDto, { policyId: 'policy', clientId: 'client' });
 */
export function syncRelationIds<T extends object>(
    entity: T,
    dto: Record<string, any>,
    relationByIdKey: Record<string, string>,
): void {
    for (const [idKey, relationKey] of Object.entries(relationByIdKey)) {
        if (!(idKey in dto)) continue;

        const id = dto[idKey];
        const target = entity as Record<string, any>;

        target[idKey] = id || null;
        target[relationKey] = id ? { id } : null;
    }
}
