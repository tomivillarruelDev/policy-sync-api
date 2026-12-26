import { canAccess } from './access';

describe('canAccess', () => {
  const allowed = (role: string, routes: string[]) => routes.filter(route => canAccess([role], route));

  it('el administrativo no entra a usuarios, liquidaciones ni cambia la configuración', () => {
    expect(allowed('staff', [
      'GET /users', 'PATCH /users/:id', 'GET /commissions/settlements', 'POST /commission/settlements',
      'PATCH /options', 'DELETE /setting/:id',
    ])).toEqual([]);
    const open = ['GET /options', 'GET /commissions', 'DELETE /policies/:id', 'GET /cash-flow', 'GET /reports/desk'];
    expect(allowed('staff', open)).toEqual(open);
  });

  it('el agente sólo entra a lo listado', () => {
    expect(allowed('agent', [
      'GET /users', 'GET /cash-flow', 'GET /boxmovements', 'GET /reports/desk', 'GET /agents', 'GET /contracts', 'GET /people/real',
      'POST /policies', 'PATCH /policies/:id', 'POST /policies/:id/cancel', 'POST /policies/:id/installments/:installmentId/payment',
      'GET /policies/:id/agent-changes', 'DELETE /clients/:id', 'PATCH /claims/:id', 'PUT /claims/:id/details', 'PATCH /commissions/:id',
      'GET /commissions/settlements', 'PATCH /options', 'POST /insurers', 'GET /una-ruta-nueva',
    ])).toEqual([]);
    const open = ['GET /auth/me', 'GET /clients', 'PATCH /clients/:id', 'GET /policies/:id', 'GET /policies/installments', 'GET /insurers', 'GET /options', 'POST /sales/leads'];
    expect(allowed('agent', open)).toEqual(open);
  });

  it('sin un rol conocido no entra a nada', () => expect(canAccess(['user'], 'GET /clients')).toBe(false));
});
