/** Un usuario tiene un solo rol. */
export enum Role {
  /** Todo. */
  ADMIN = 'admin',
  /** Todo menos usuarios, configuración y liquidaciones. */
  STAFF = 'staff',
  /** Sólo sus clientes, pólizas, siniestros, comisiones, ventas y cotizaciones. */
  AGENT = 'agent',
}

/**
 * Permisos por ruta, sobre el patrón declarado en el controller y no sobre la
 * URL: Express acepta mayúsculas y barras de más, y compararlas dejaría huecos.
 */
const ADMIN_ONLY = [
  /^\w+ \/(users|activity)/,
  /^\w+ \/commissions?\/settlements/,
  /^(POST|PATCH|PUT|DELETE) \/(options|setting)/,
];

const CATALOGS = [
  'insurers', 'branches', 'products', 'plans', 'riders', 'rider', 'agents/dropdown', 'options', 'setting',
  'countries', 'states', 'cities', 'genders', 'common/civil-status', 'common/nationalities', 'identification-types',
  'policy-statuses', 'policy-categories', 'relation-types', 'vehicle-types', 'vehicle-usages', 'property-types', 'roof-materials',
].join('|');

/** Lo que no está acá, un agente no lo puede usar. Una ruta nueva nace cerrada para él. */
const AGENT_ALLOWED = [
  /^\w+ \/auth\//,
  new RegExp(`^GET /(${CATALOGS})(/:id)?$`),
  /^GET \/(clients|claims|commissions?|sales|sales\/leads|quotations|policies)(\/:id)?$/,
  /^GET \/policies\/(dropdown|latest|installments)$/,
  /^GET \/claims\/:id\/details$/,
  /^POST \/(clients|sales|sales\/leads|quotations)$/,
  /^PATCH \/(clients|sales|sales\/leads|quotations)\/:id$/,
  /^GET \/clients\/birthdays$/,
  // Cada servicio revisa que el registro sea suyo.
  /^(GET|POST) \/(notes|tasks|attachments)$/,
  /^GET \/(tasks\/assignees|attachments\/:id\/file)$/,
  /^PATCH \/tasks\/:id$/,
  /^DELETE \/(notes|tasks|attachments)\/:id$/,
];

/** `route` es "MÉTODO /ruta/:param", sin el prefijo /api. */
export function canAccess(roles: string[], route: string): boolean {
  if (roles.includes(Role.ADMIN)) return true;
  if (roles.includes(Role.STAFF)) return !ADMIN_ONLY.some(rule => rule.test(route));
  if (roles.includes(Role.AGENT)) return AGENT_ALLOWED.some(rule => rule.test(route));
  return false;
}
