export const PERSON_ADDRESS_RELATIONS = [
    'person.addresses',
    'person.addresses.city',
    'person.addresses.city.state',
    'person.addresses.city.state.country',
];

export const LEGAL_PERSON_RELATIONS = [
    'person',
    ...PERSON_ADDRESS_RELATIONS,
    'person.emails',
    'person.phoneNumbers',
    'person.identifications',
    'person.identifications.type',
];

export const REAL_PERSON_RELATIONS = [
    'person',
    ...PERSON_ADDRESS_RELATIONS,
    'person.emails',
    'person.phoneNumbers',
    'person.identifications',
    'person.identifications.type',
    'gender',
    'civilStatus',
    'nationality',
];

export const INSURER_RELATIONS = [
    ...LEGAL_PERSON_RELATIONS.map((rel) => `legalPerson.${rel}`),
    'products',
];

export const AGENT_RELATIONS = [
    ...REAL_PERSON_RELATIONS.map((rel) => `realPerson.${rel}`),
    'agency',
];

export const PRODUCT_RELATIONS = [
    'insurer',
    'plans',
    'branch',
];

export const PLAN_RELATIONS = [
    'product',
    'product.branch',
];

export const BRANCH_RELATIONS = [
    'insurer',
];

export const CLIENT_RELATIONS = [
    ...REAL_PERSON_RELATIONS.map((rel) => `realPerson.${rel}`),
    // El asegurado puede ser una empresa (ver Client.legalPerson).
    //
    // Se carga la entidad sola, sin su subárbol: el nombre de la organización
    // vive en LegalPerson y es lo único que consumen los listados. Traer
    // LEGAL_PERSON_RELATIONS acá hacía que la consulta de pólizas, que anida
    // CLIENT_RELATIONS, superara el límite de 1664 columnas de Postgres.
    'legalPerson',
];

/**
 * Relaciones "a uno" que lee `PolicyService.toDto`. De los actores alcanza el
 * nombre, así que no se cargan sus contactos (de ahí `loadEagerRelations`).
 */
export const POLICY_FIND_OPTIONS = {
    relations: [
        'policyStatus',
        'policyCategory',
        'client',
        'client.realPerson',
        'client.legalPerson',
        'agent',
        'agent.realPerson',
        'insurer',
        'insurer.legalPerson',
        'group',
        'referrer',
        'plan',
        'plan.product',
        'plan.product.branch',
        'previousPolicy',
    ],
    loadEagerRelations: false,
};

/**
 * Listas de la póliza, con las relaciones de cada una.
 *
 * Se consultan por separado: en un solo JOIN se multiplican entre sí (cuotas x
 * coberturas x mails x teléfonos...) y unas pocas pólizas con contactos
 * repetidos alcanzaban para colgar el servidor.
 */
export const POLICY_CHILD_RELATIONS = {
    insuredVehicles: ['usageType', 'vehicleType', 'country'],
    insuredProperties: ['city', 'city.state', 'city.state.country', 'propertyType', 'roofMaterial'],
    dependents: ['realPerson', 'relationType'],
    beneficiaries: ['realPerson', 'relationType'],
    // El rider no se carga: alcanza con la columna rider_id.
    additionalCoverages: [],
    installments: [],
    endorsements: [],
};
