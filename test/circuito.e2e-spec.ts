import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/** cuota pagada -> caja + comisión -> liquidación -> caja */
describe('Circuito del dinero (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let token: string;
  let base: any;
  const created: string[] = [];

  const call = (method: 'get' | 'post' | 'patch' | 'put' | 'delete', url: string, body?: object) => {
    const req = request(app.getHttpServer())[method](`/api${url}`).set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  };
  const movements = (policyId: string) =>
    db.query('SELECT * FROM cash_flows WHERE policy_id = $1 AND deleted_at IS NULL ORDER BY movement_date', [policyId]);
  const commissions = (policyId: string) =>
    db.query('SELECT * FROM commissions WHERE policy_id = $1 AND deleted_at IS NULL ORDER BY due_date', [policyId]);
  const installment = (n: number, status = 'PENDING', extra = {}) =>
    ({ installmentNumber: n, dueDate: `2026-0${n}-10`, amount: 605, status, ...extra });

  /** Neta 1000 + 21% = 1210 en dos cuotas de 605. */
  const createPolicy = async (overrides = {}) => {
    const { body } = await call('post', '/policies', {
      ...base, currency: 'ARS', netPremium: 1000, taxAmount: 210, totalPremium: 1210, commissionPercentage: 10,
      installments: [installment(1), installment(2)], ...overrides,
    }).expect(201);
    created.push(body.id);
    return body;
  };
  const setInstallments = (policy: any, statuses: string[], status = 200) =>
    call('patch', `/policies/${policy.id}`, {
      installments: policy.installments.map((i: any, n: number) => ({ ...i, amount: Number(i.amount), status: statuses[n] })),
    }).expect(status);

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    const [{ current_database: name }] = await db.query('SELECT current_database()');
    if (name !== 'POLICY_SYNC_TEST') throw new Error(`Base inesperada: ${name}`);

    const res = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `circuito.${Date.now()}@example.com`, password: 'Tester123', fullName: 'Tester Circuito' });
    token = res.body.token;

    // Agente con contrato con la aseguradora del plan.
    const [row] = await db.query(`
      SELECT pl.id AS "planId", b.insurer_id AS "insurerId", k.agent_id AS "agentId",
        (SELECT id FROM clients LIMIT 1) AS "clientId",
        (SELECT id FROM policy_status WHERE slug = 'ACTIVE') AS "policyStatusId",
        (SELECT id FROM policy_category LIMIT 1) AS "policyCategoryId"
      FROM plans pl JOIN products p ON p.id = pl.product_id JOIN branches b ON b.id = p.branch_id
      JOIN agent_contracts k ON k.insurer_id = b.insurer_id AND k.is_active AND k.parent_agent_id IS NULL LIMIT 1`);
    base = { ...row, policyNumber: 'X', validityStart: '2026-01-01', validityEnd: '2027-01-01', issuedDate: '2026-01-01' };
  });

  afterAll(async () => {
    if (created.length) {
      await db.query('DELETE FROM cash_flows WHERE policy_id = ANY($1)', [created]);
      await db.query('DELETE FROM commissions WHERE policy_id = ANY($1)', [created]);
      await db.query('DELETE FROM claims WHERE policy_id = ANY($1)', [created]);
      await db.query('UPDATE policies SET previous_policy_id = NULL WHERE id = ANY($1)', [created]);
      await db.query('DELETE FROM policies WHERE id = ANY($1)', [created]);
      await db.query(`DELETE FROM cash_flows WHERE reference_number LIKE 'QA-%'`);
      await db.query(`DELETE FROM commission_settlements WHERE settlement_number LIKE 'QA-%'`);
    }
    await db.query(`UPDATE system_settings SET value = 'ON_COLLECTION' WHERE key = 'COMMISSION_ACCRUAL'`);
    await app.close();
  });

  it('sin cuotas pagadas no hay caja ni comisión', async () => {
    const { id } = await createPolicy();
    expect(await movements(id)).toHaveLength(0);
    expect(await commissions(id)).toHaveLength(0);
  });

  it('pagar una cuota crea el ingreso y la comisión sobre la prima sin impuestos', async () => {
    const policy = await createPolicy();
    const { body } = await setInstallments(policy, ['PAID', 'PENDING']);

    const [income, ...others] = await movements(policy.id);
    expect(others).toHaveLength(0);
    expect(income).toMatchObject({ type: 'INCOME', category: 'COBRANZAS', amount: '605.00', currency: 'ARS', is_automatic: true });
    // 1000 de neta en dos cuotas: 500 por cuota al 10%.
    const [commission] = await commissions(policy.id);
    expect(commission).toMatchObject({ premium_amount: '500.00', commission_amount: '50.00', status: 'PENDING', currency: 'ARS' });
    expect(commission.contract_id).toBeTruthy();
    expect(body.installments[0].paymentDate).toBeTruthy();
  });

  it('guardar de nuevo no duplica', async () => {
    const policy = await createPolicy();
    const { body } = await setInstallments(policy, ['PAID', 'PENDING']);
    await setInstallments(body, ['PAID', 'PENDING']);
    await call('patch', `/policies/${policy.id}`, { paymentMethod: 'CASH' }).expect(200);
    expect(await movements(policy.id)).toHaveLength(1);
    expect(await commissions(policy.id)).toHaveLength(1);
  });

  it('dos guardados a la vez no registran dos cobros', async () => {
    const policy = await createPolicy();
    await Promise.all([setInstallments(policy, ['PAID', 'PENDING']), setInstallments(policy, ['PAID', 'PENDING'])]);
    expect(await movements(policy.id)).toHaveLength(1);
    expect(await commissions(policy.id)).toHaveLength(1);
  });

  it('anular el pago o borrar la cuota revierte los dos', async () => {
    const policy = await createPolicy({ installments: [installment(1, 'PAID'), installment(2, 'PAID')] });
    expect(await movements(policy.id)).toHaveLength(2);
    const { body } = await setInstallments(policy, ['PENDING', 'PAID']);
    expect(await movements(policy.id)).toHaveLength(1);
    expect(await commissions(policy.id)).toHaveLength(1);
    await call('patch', `/policies/${body.id}`, { installments: [] }).expect(200);
    expect(await movements(policy.id)).toHaveLength(0);
    expect(await commissions(policy.id)).toHaveLength(0);
  });

  it('usa la prima comisionable si está cargada', async () => {
    const { id } = await createPolicy({ commissionablePremium: 800, installments: [installment(1, 'PAID'), installment(2)] });
    expect((await commissions(id))[0].premium_amount).toBe('400.00');
  });

  it('sin porcentaje en la póliza usa el del contrato', async () => {
    const { id, agentId, insurerId } = await createPolicy({ commissionPercentage: 0, installments: [installment(1, 'PAID'), installment(2)] });
    const [commission] = await commissions(id);
    const levels = await db.query(
      'SELECT l.commission_percentage FROM contract_levels l JOIN agent_contracts k ON k.id = l.contract_id WHERE k.agent_id = $1 AND k.insurer_id = $2',
      [agentId, insurerId]);
    expect(levels.map((l: any) => l.commission_percentage)).toContain(commission.percentage);
  });

  it('un cobro viejo, sin movimiento enlazado, no se vuelve a registrar', async () => {
    const policy = await createPolicy();
    await db.query(`UPDATE policy_installments SET status = 'PAID', payment_date = '2026-01-10' WHERE id = $1`, [policy.installments[0].id]);
    await setInstallments(policy, ['PAID', 'PENDING']);
    expect(await movements(policy.id)).toHaveLength(0);
    expect(await commissions(policy.id)).toHaveLength(0);
  });

  describe('liquidación', () => {
    const settle = (ids: string[], status = 201) =>
      call('post', '/commissions/settlements', { settlementNumber: `QA-${Date.now()}-${Math.random()}`, commissionIds: ids }).expect(status);

    it('genera el egreso, bloquea el pago y al anularla se revierte', async () => {
      const policy = await createPolicy({ installments: [installment(1, 'PAID'), installment(2)] });
      const [commission] = await commissions(policy.id);
      const { body: settlement } = await settle([commission.id]);
      const expense = () => db.query('SELECT * FROM cash_flows WHERE settlement_id = $1 AND deleted_at IS NULL', [settlement.id]);
      expect(await expense()).toMatchObject([{ type: 'EXPENSE', amount: '50.00', currency: 'ARS' }]);

      const { body: error } = await setInstallments(policy, ['PENDING', 'PENDING'], 400);
      expect(error.message).toBe('COMMISSION_ALREADY_SETTLED');
      expect(await movements(policy.id)).toHaveLength(1);

      await call('delete', `/commissions/settlements/${settlement.id}`).expect(200);
      expect(await db.query('SELECT 1 FROM cash_flows WHERE reference_number = $1 AND deleted_at IS NULL', [settlement.settlementNumber])).toHaveLength(0);
      expect((await commissions(policy.id))[0]).toMatchObject({ status: 'PENDING', settlement_id: null, payment_date: null });
      await setInstallments(policy, ['PENDING', 'PENDING']);
      expect(await movements(policy.id)).toHaveLength(0);
    });

    it('no mezcla pesos con dólares', async () => {
      const paid = { installments: [installment(1, 'PAID')] };
      const [a, b] = [await createPolicy(paid), await createPolicy({ ...paid, currency: 'USD' })];
      const ids = [(await commissions(a.id))[0].id, (await commissions(b.id))[0].id];
      expect((await settle(ids, 400)).body.message).toBe('MIXED_CURRENCIES');
      expect((await commissions(a.id))[0].status).toBe('PENDING');
    });
  });

  it('un movimiento automático no se borra ni cambia de monto desde Caja', async () => {
    const policy = await createPolicy({ installments: [installment(1, 'PAID')] });
    const [{ id }] = await movements(policy.id);
    await call('delete', `/cash-flow/${id}`).expect(400);
    await call('patch', `/cash-flow/${id}`, { amount: 1 }).expect(400);
    await call('patch', `/cash-flow/${id}`, { amount: 605, referenceNumber: 'QA-1' }).expect(200);
  });

  it('la pantalla de Pagos cobra y anula una cuota', async () => {
    const policy = await createPolicy();
    const url = `/policies/${policy.id}/installments/${policy.installments[0].id}/payment`;
    await call('post', url).expect(201);
    await call('post', url).expect(201); // doble clic
    expect(await movements(policy.id)).toHaveLength(1);
    expect(await commissions(policy.id)).toHaveLength(1);
    const row = (await call('get', '/policies/installments').expect(200)).body.find((i: any) => i.id === policy.installments[0].id);
    expect(row).toMatchObject({ status: 'PAID', amount: 605, currency: 'ARS', policyNumber: policy.policyNumber });
    expect(row.paymentDate).toBeTruthy();

    await call('delete', url).expect(200);
    expect(await movements(policy.id)).toHaveLength(0);
    expect(await commissions(policy.id)).toHaveLength(0);
    // Una cuota de otra póliza no se puede cobrar por esta.
    const other = await createPolicy();
    await call('post', `/policies/${other.id}/installments/${policy.installments[0].id}/payment`).expect(404);
  });

  describe('renovación', () => {
    const slug = async (id: string) => (await call('get', `/policies/${id}`)).body.policyStatusSlug;
    const soon = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

    it('marca la anterior como renovada, no permite repetirla y se revierte al borrarla', async () => {
      const old = await createPolicy({ validityEnd: soon(20) });
      const pending = async () => (await call('get', '/policies/renewals').expect(200)).body.some((p: any) => p.id === old.id);
      expect(await pending()).toBe(true);

      const renewal = await createPolicy({ previousPolicyId: old.id, businessType: 'RENEWAL' });
      expect(await slug(old.id)).toBe('RENEWED');
      expect(await pending()).toBe(false);
      const { body } = await call('post', '/policies', {
        ...base, currency: 'ARS', netPremium: 1, totalPremium: 1, previousPolicyId: old.id,
      }).expect(400);
      expect(body.message).toBe('POLICY_ALREADY_RENEWED');

      await call('delete', `/policies/${renewal.id}`).expect(200);
      expect(await slug(old.id)).toBe('ACTIVE');
      expect(await pending()).toBe(true);
    });

    it('una renovación cotizada todavía no reemplaza a la anterior', async () => {
      const [{ id: quoted }] = await db.query(`SELECT id FROM policy_status WHERE slug = 'QUOTED'`);
      const old = await createPolicy({ validityEnd: soon(20) });
      await createPolicy({ previousPolicyId: old.id, policyStatusId: quoted });
      expect(await slug(old.id)).toBe('ACTIVE');
    });
  });

  describe('cancelación', () => {
    const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    const statuses = (body: any) => body.installments.map((i: any) => i.status);
    const quotas = [40, 20, -20, -50].map((days, n) => installment(n + 1, 'PENDING', { dueDate: ago(days) }));

    it('anula sólo las cuotas que vencen después de la fecha', async () => {
      const policy = await createPolicy({ installments: [{ ...quotas[0], status: 'PAID' }, ...quotas.slice(1)] });
      const cancel = (extra = {}) => call('post', `/policies/${policy.id}/cancel`, { date: ago(5), reason: 'CLIENT_REQUEST', ...extra });
      expect((await cancel({ date: ago(-5) }).expect(400)).body.message).toBe('CANCELLATION_DATE_IN_FUTURE');
      await cancel({ reason: 'NADA' }).expect(400);

      const { body } = await cancel({ notes: 'Vendió el auto' }).expect(201);
      expect(body).toMatchObject({
        policyStatusSlug: 'CANCELLED', cancellationDate: ago(5), cancellationReason: 'CLIENT_REQUEST', cancellationNotes: 'Vendió el auto',
      });
      expect(statuses(body)).toEqual(['PAID', 'PENDING', 'CANCELLED', 'CANCELLED']);
      expect((await cancel().expect(400)).body.message).toBe('POLICY_ALREADY_CANCELLED');

      // Lo cobrado queda y la deuda anterior se puede cobrar.
      expect(await movements(policy.id)).toHaveLength(1);
      await call('post', `/policies/${policy.id}/installments/${body.installments[1].id}/payment`).expect(201);
      await call('post', `/policies/${policy.id}/installments/${body.installments[2].id}/payment`).expect(400);
      expect(await movements(policy.id)).toHaveLength(2);
    });

    it('cambiar el estado desde el formulario hace lo mismo, y reactivarla limpia los datos', async () => {
      const [{ id: cancelled }] = await db.query(`SELECT id FROM policy_status WHERE slug = 'CANCELLED'`);
      const policy = await createPolicy({ installments: quotas });
      const { body } = await call('patch', `/policies/${policy.id}`, { policyStatusId: cancelled }).expect(200);
      expect(body.cancellationDate).toBeTruthy();
      expect(statuses(body)).toEqual(['PENDING', 'PENDING', 'CANCELLED', 'CANCELLED']);
      const { body: active } = await call('patch', `/policies/${policy.id}`, { policyStatusId: base.policyStatusId }).expect(200);
      expect(active).toMatchObject({ policyStatusSlug: 'ACTIVE', cancellationDate: null, cancellationReason: null });
    });
  });

  it('con la comisión suspendida se cobra pero no se comisiona', async () => {
    const paid = (paymentDate: string) => ({ installments: [installment(1, 'PAID', { paymentDate })] });
    const range = { commissionSuspendedFrom: '2026-02-01', commissionSuspendedTo: '2026-02-28' };
    const inside = await createPolicy({ ...range, ...paid('2026-02-28') });
    expect(await movements(inside.id)).toHaveLength(1);
    expect(await commissions(inside.id)).toHaveLength(0);
    const after = await createPolicy({ ...range, ...paid('2026-03-01') });
    expect(await commissions(after.id)).toHaveLength(1);
    const openEnded = await createPolicy({ commissionSuspendedFrom: '2026-02-01', ...paid('2026-09-01') });
    expect(await commissions(openEnded.id)).toHaveLength(0);
  });

  it('están los estados de AdminSEG', async () => {
    const slugs = (await db.query('SELECT slug FROM policy_status')).map((s: any) => s.slug);
    expect(slugs).toEqual(expect.arrayContaining(['IN_GRACE', 'LAPSED', 'PENDING_PAYMENT']));
  });

  describe('estructura de ventas', () => {
    const contracts: string[] = [];
    let agents: string[];
    let insurerId: string;

    // Agentes sin ningún contrato con la aseguradora de la póliza.
    beforeAll(async () => {
      insurerId = base.insurerId;
      agents = (await db.query(
        'SELECT id FROM agents WHERE id NOT IN (SELECT agent_id FROM agent_contracts WHERE insurer_id = $1) ORDER BY id LIMIT 9', [insurerId],
      )).map((a: any) => a.id);
    });
    afterEach(async () => {
      await db.query('UPDATE commissions SET contract_id = NULL WHERE contract_id = ANY($1)', [contracts]);
      await db.query('DELETE FROM agent_contracts WHERE id = ANY($1)', [contracts.splice(0)]);
    });

    const link = async (agentId: string, parentAgentId: string | null, overridePercentage: number | null = null, status = 201) => {
      const { body } = await call('post', '/contracts', {
        agentId, insurerId, parentAgentId, overridePercentage, startDate: '2020-01-01',
        levels: [{ levelName: 'QA', commissionPercentage: 12 }],
      }).expect(status);
      if (status === 201) contracts.push(body.id);
      return body;
    };
    const paid = { commissionPercentage: 0, installments: [installment(1, 'PAID', { paymentDate: '2026-02-01' }), installment(2)] };
    const summary = async (id: string) => (await commissions(id))
      .map((c: any) => [c.agent_id, c.kind, Number(c.percentage), Number(c.commission_amount)])
      .sort((a: any, b: any) => b[3] - a[3]);

    it('cada superior cobra aparte y al anular el pago se revierte todo', async () => {
      const [seller, chief, director] = agents;
      await link(director, null);
      await link(chief, director, 1);
      await link(seller, chief, 2);
      const policy = await createPolicy({ ...paid, agentId: seller });
      expect(await summary(policy.id)).toEqual([[seller, 'DIRECT', 12, 60], [chief, 'OVERRIDE', 2, 10], [director, 'OVERRIDE', 1, 5]]);

      const { body: list } = await call('get', '/commissions');
      const override = list.find((c: any) => c.policyId === policy.id && c.agentId === chief);
      expect(override.kind).toBe('OVERRIDE');
      expect(override.sourceAgentName).toBeTruthy();

      // El monto de la cuota cambia: cambian las tres.
      const edited = policy.installments.map((i: any, n: number) => ({ ...i, amount: n ? 605 : 302.5 }));
      await call('patch', `/policies/${policy.id}`, { installments: edited }).expect(200);
      expect((await summary(policy.id)).map((c: any) => c[3])).toEqual([30, 5, 2.5]);
      await setInstallments(policy, ['PENDING', 'PENDING']);
      expect(await commissions(policy.id)).toHaveLength(0);
    });

    it('no admite ciclos ni más de 7 niveles', async () => {
      expect((await link(agents[0], agents[0], 1, 400)).message).toBe('CONTRACT_HIERARCHY_CYCLE');
      const first = await link(agents[0], agents[1], 1);
      for (let n = 1; n < 6; n++) await link(agents[n], agents[n + 1], 1);
      expect((await link(agents[6], agents[0], 1, 400)).message).toBe('CONTRACT_HIERARCHY_CYCLE');
      expect((await link(agents[6], agents[7], 1, 400)).message).toBe('CONTRACT_HIERARCHY_TOO_DEEP');
      expect((await link(agents[8], agents[0], 1, 400)).message).toBe('CONTRACT_HIERARCHY_TOO_DEEP');
      const { body } = await call('patch', `/contracts/${first.id}`, { parentAgentId: null }).expect(200);
      expect(body.parentAgentId).toBeNull();
    });

    it('al cambiar de agente, cada cobro comisiona a quien estaba ese día', async () => {
      const [before, after, third] = agents;
      for (const agent of [before, after, third]) await link(agent, null);
      const policy = await createPolicy({ agentId: before, commissionPercentage: 0 });
      const change = (agentId: string, commissionFrom: string, status = 201) =>
        call('post', `/policies/${policy.id}/agent-changes`, { agentId, commissionFrom, notes: 'Traspaso' }).expect(status);
      expect((await change(before, '2026-03-01', 400)).body.message).toBe('SAME_AGENT');
      expect((await change(after, '2026-03-01')).body.agentId).toBe(after);
      expect((await change(third, '2026-02-01', 400)).body.message).toBe('AGENT_CHANGE_BEFORE_LAST');

      const pay = (dates: string[]) => call('patch', `/policies/${policy.id}`, {
        installments: policy.installments.map((i: any, n: number) => ({ ...i, amount: 605, status: 'PAID', paymentDate: dates[n] })),
      }).expect(200);
      await pay(['2026-02-28', '2026-03-01']);
      expect((await commissions(policy.id)).map((c: any) => c.agent_id)).toEqual([before, after]);

      // Cambiarlo desde el formulario también queda en el historial.
      await call('patch', `/policies/${policy.id}`, { agentId: third }).expect(200);
      const { body: history } = await call('get', `/policies/${policy.id}/agent-changes`).expect(200);
      expect(history.map((h: any) => h.newAgentId)).toEqual([third, after]);
      expect(history[1]).toMatchObject({ previousAgentId: before, commissionFrom: '2026-03-01', notes: 'Traspaso' });
      expect(history[1].previousAgentName).toBeTruthy();
      expect(await commissions(policy.id)).toHaveLength(2);
    });
  });

  describe('trámites de un siniestro', () => {
    const procedure = (extra = {}) => ({ procedureType: 'Reparación', amountClaimed: 1000, deductible: 100, amountApproved: 700, ...extra });
    const details = (extra = {}) => ({ procedures: [], invoices: [], requirements: [], ...extra });
    const createClaim = async () => (await call('post', '/claims', {
      policyId: (await createPolicy()).id, incidentDate: '2026-01-05', claimDate: '2026-01-06', amountClaimed: 50,
    }).expect(201)).body;

    it('guarda las listas, suma los importes y conserva los ids', async () => {
      const claim = await createClaim();
      const url = `/claims/${claim.id}/details`;
      const { body } = await call('put', url, details({
        procedures: [procedure({ reportDate: '2026-01-07' }), procedure({ amountClaimed: 0.2, deductible: 0, amountApproved: 0.1 })],
        invoices: [{ invoiceNumber: 'A-1', amount: 700, paymentDate: '2026-02-01' }],
        requirements: [{ description: 'Denuncia', completed: false }],
      })).expect(200);
      expect(body.currency).toBe('ARS');
      expect(body.procedures[0]).toMatchObject({ reportDate: '2026-01-07', deductible: 100 });
      expect(body.requirements).toMatchObject([{ description: 'Denuncia', completed: false }]);
      const read = async () => (await call('get', `/claims/${claim.id}`).expect(200)).body;
      expect(await read()).toMatchObject({ amountClaimed: '1000.20', amountApproved: '700.10' });

      // El formulario del siniestro no pisa la suma.
      await call('patch', `/claims/${claim.id}`, { amountClaimed: 5, description: 'x' }).expect(200);
      expect(await read()).toMatchObject({ amountClaimed: '1000.20', description: 'x' });

      const { body: again } = await call('put', url, details({ procedures: [body.procedures[0]] })).expect(200);
      expect(again.procedures.map((p: any) => p.id)).toEqual([body.procedures[0].id]);
      expect(again.invoices).toHaveLength(0);

      // Un id ajeno no le saca la fila al otro siniestro.
      const other = await createClaim();
      await call('put', `/claims/${other.id}/details`, details({ procedures: [body.procedures[0]] })).expect(200);
      expect((await call('get', url)).body.procedures).toHaveLength(1);
    });

    it('no aprueba más de lo reclamado', async () => {
      const claim = await createClaim();
      const { body } = await call('put', `/claims/${claim.id}/details`, details({ procedures: [procedure({ amountApproved: 901 })] })).expect(400);
      expect(body.message).toBe('CLAIM_AMOUNTS_EXCEEDED');
    });
  });

  describe('al emitir', () => {
    const accrual = (value: string) =>
      call('patch', '/options', { settings: [{ key: 'COMMISSION_ACCRUAL', value, category: 'FINANCIAL' }] }).expect(200);
    beforeAll(() => accrual('ON_ISSUE'));

    it('la póliza emitida devenga una sola comisión por la prima completa', async () => {
      const policy = await createPolicy();
      expect(await commissions(policy.id)).toMatchObject([{ premium_amount: '1000.00', installment_id: null }]);
      await setInstallments(policy, ['PAID', 'PAID']);
      expect(await commissions(policy.id)).toHaveLength(1);
      expect(await movements(policy.id)).toHaveLength(2);

      // Volver a "al cobrar" no la comisiona de nuevo.
      await accrual('ON_COLLECTION');
      await setInstallments(policy, ['PENDING', 'PENDING']);
      await setInstallments(policy, ['PAID', 'PAID']);
      expect(await commissions(policy.id)).toHaveLength(1);
      await accrual('ON_ISSUE');
    });

    it('una cotizada devenga recién al activarse', async () => {
      const [{ id: quoted }] = await db.query(`SELECT id FROM policy_status WHERE slug = 'QUOTED'`);
      const { id } = await createPolicy({ policyStatusId: quoted });
      expect(await commissions(id)).toHaveLength(0);
      await call('patch', `/policies/${id}`, { policyStatusId: base.policyStatusId }).expect(200);
      expect(await commissions(id)).toHaveLength(1);
    });
  });
});
