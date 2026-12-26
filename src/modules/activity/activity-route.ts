const ENTITIES: Record<string, string> = {
  policies: 'POLICY', clients: 'CLIENT', claims: 'CLAIM', sales: 'SALE', quotations: 'QUOTATION', commissions: 'COMMISSION', commission: 'COMMISSION',
  boxmovements: 'CASH_FLOW', 'cash-flow': 'CASH_FLOW', incentives: 'INCENTIVE', contracts: 'CONTRACT', agents: 'AGENT', agencies: 'AGENCY',
  'account-groups': 'GROUP', insurers: 'INSURER', branches: 'BRANCH', products: 'PRODUCT', plans: 'PLAN', riders: 'RIDER', rider: 'RIDER',
  users: 'USER', auth: 'USER', options: 'SETTING', setting: 'SETTING', notes: 'NOTE', tasks: 'TASK', attachments: 'ATTACHMENT',
  'policy-imports': 'IMPORT', 'report-builder': 'REPORT',
};

/** Lo que no es un simple alta, cambio o baja. */
const SPECIAL: [RegExp, string][] = [
  [/^POST \/auth\/login$/, 'LOGIN'],
  [/^POST \/auth\/register$/, 'REGISTER'],
  [/^POST \/auth\/password$/, 'PASSWORD_CHANGE'],
  [/^POST \/policies\/:id\/cancel$/, 'CANCEL'],
  [/^POST \/policies\/:id\/agent-changes$/, 'AGENT_CHANGE'],
  [/^POST \/policies\/.*\/payment$/, 'PAYMENT'],
  [/^DELETE \/policies\/.*\/payment$/, 'PAYMENT_VOID'],
];
const IGNORED = [/^POST \/report-builder\/(preview|export)$/, /^POST \/policy-imports\/preview$/, /^POST \/auth\/logout$/];
const BASIC: Record<string, string> = { POST: 'CREATE', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' };

/** Qué se registra de "MÉTODO /ruta/:param", o null si no interesa. */
export function describeRoute(method: string, path: string): { action: string; entity: string } | null {
  const route = `${method} ${path}`;
  if (!BASIC[method] || IGNORED.some(rule => rule.test(route))) return null;
  const [, resource] = path.split('/');
  const entity = /^\/commissions?\/settlements/.test(path) ? 'SETTLEMENT' : ENTITIES[resource] ?? 'OTHER';
  return { action: SPECIAL.find(([rule]) => rule.test(route))?.[1] ?? BASIC[method], entity };
}
