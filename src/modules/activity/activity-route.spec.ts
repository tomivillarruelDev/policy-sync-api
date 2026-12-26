import { describeRoute } from './activity-route';

describe('describeRoute', () => {
  it.each([
    ['POST', '/policies', 'CREATE', 'POLICY'], ['PATCH', '/clients/:id', 'UPDATE', 'CLIENT'], ['DELETE', '/sales/leads/:id', 'DELETE', 'SALE'],
    ['POST', '/policies/:id/cancel', 'CANCEL', 'POLICY'], ['DELETE', '/policies/:id/installments/:installmentId/payment', 'PAYMENT_VOID', 'POLICY'],
    ['POST', '/commissions/settlements', 'CREATE', 'SETTLEMENT'], ['POST', '/auth/login', 'LOGIN', 'USER'], ['POST', '/nueva', 'CREATE', 'OTHER'],
  ])('%s %s', (method, path, action, entity) => expect(describeRoute(method, path)).toEqual({ action, entity }));

  it('no registra lecturas ni la vista previa', () => {
    expect(describeRoute('GET', '/policies')).toBeNull();
    expect(describeRoute('POST', '/policy-imports/preview')).toBeNull();
  });
});
