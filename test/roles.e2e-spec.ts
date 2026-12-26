import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Roles y permisos (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let admin: string;
  let adminId: string;
  let agentId: string;
  const password = 'Tester123';
  const mail = (name: string) => `roles.${name}.${Date.now()}@example.com`;
  const tokens: Record<string, string> = {};
  const userIds: Record<string, string> = {};

  const call = (token: string | null, method: 'get' | 'post' | 'patch' | 'put' | 'delete', url: string, body?: object) => {
    const req = request(app.getHttpServer())[method](`/api${url}`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  };
  const list = async (token: string, url: string) => {
    const { body } = await call(token, 'get', url).expect(200);
    return body.data ?? body;
  };
  const login = (email: string, status = 201) => call(null, 'post', '/auth/login', { email, password }).expect(status);

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    const [{ current_database: name }] = await db.query('SELECT current_database()');
    if (name !== 'POLICY_SYNC_TEST') throw new Error(`Base inesperada: ${name}`);

    const { body } = await login('qa.admin@example.com');
    admin = body.token;
    adminId = body.id;
    // Agente con datos de todo tipo.
    [{ agent_id: agentId }] = await db.query(`
      SELECT p.agent_id FROM policies p JOIN claims c ON c.policy_id = p.id JOIN commissions k ON k.agent_id = p.agent_id
      JOIN sales s ON s.agent_id = p.agent_id WHERE p.deleted_at IS NULL LIMIT 1`);
    for (const [role, extra] of [['staff', {}], ['agent', { agentId }]] as const) {
      const email = mail(role);
      const { body: user } = await call(admin, 'post', '/users', { email, password, fullName: 'Prueba Roles', role, ...extra }).expect(201);
      userIds[role] = user.id;
      tokens[role] = (await login(email)).body.token;
    }
  });

  afterAll(async () => {
    await db.query(`DELETE FROM users WHERE email LIKE 'roles.%'`);
    await app.close();
  });

  describe('cuentas', () => {
    it('quien se registra espera aprobación, y sin ella no entra', async () => {
      const email = mail('nuevo');
      const { body } = await call(null, 'post', '/auth/register', { email, password, fullName: 'Persona Nueva' }).expect(201);
      expect(body).toMatchObject({ pending: true, isActive: false });
      expect(body.token).toBeUndefined();
      expect((await login(email, 401)).body.message).toBe('ACCOUNT_NOT_ACTIVE');

      const approve = (data: object, status: number) => call(admin, 'patch', `/users/${body.id}`, { isActive: true, ...data }).expect(status);
      expect((await approve({ role: 'agent' }, 400)).body.message).toBe('AGENT_REQUIRED');
      await approve({ role: 'staff' }, 200);
      const { body: session } = await login(email); // aprobar no rompe la contraseña
      await call(session.token, 'get', '/policies/dropdown').expect(200);

      // Al desactivarla, la sesión abierta deja de servir.
      await call(admin, 'patch', `/users/${body.id}`, { isActive: false }).expect(200);
      await call(session.token, 'get', '/policies/dropdown').expect(401);
    });

    it('la contraseña nunca sale, ni cifrada', async () => {
      const answers = [
        await call(admin, 'get', '/auth/me'), await call(admin, 'get', '/auth/refresh'), await call(admin, 'get', '/users'),
        await login('qa.admin@example.com'),
      ];
      for (const { body } of answers) expect(JSON.stringify(body)).not.toMatch(/password|\$2[aby]\$/);
    });

    it('cambiar la contraseña de otro funciona, y nadie se quita su propio acceso', async () => {
      const email = mail('clave');
      const { body } = await call(admin, 'post', '/users', { email, password: 'Anterior123', fullName: 'Clave Vieja', role: 'staff' }).expect(201);
      await login(email, 401);
      await call(admin, 'patch', `/users/${body.id}`, { password }).expect(200);
      await login(email);
      for (const change of [{ role: 'staff' }, { isActive: false }]) {
        expect((await call(admin, 'patch', `/users/${adminId}`, change).expect(400)).body.message).toBe('CANNOT_CHANGE_OWN_ACCESS');
      }
      await call(admin, 'post', '/users', { email, password, fullName: 'Repetida', role: 'staff' }).expect(400);
    });
  });

  it('el administrativo trabaja, pero no liquida ni configura ni ve usuarios', async () => {
    const { staff } = tokens;
    for (const url of ['/policies/dropdown', '/cash-flow', '/commissions', '/reports/desk', '/options']) await call(staff, 'get', url).expect(200);
    for (const url of ['/users', '/USERS', '/users/', '/commissions/settlements', '/Commission/Settlements/']) await call(staff, 'get', url).expect(403);
    await call(staff, 'patch', '/options', { settings: [] }).expect(403);
    const [pending] = await db.query(`SELECT id FROM commissions WHERE status = 'PENDING' AND deleted_at IS NULL LIMIT 1`);
    await call(staff, 'patch', `/commissions/${pending.id}`, { status: 'SETTLED' }).expect(403);
    await call(staff, 'patch', `/commissions/${pending.id}`, { status: 'PENDING' }).expect(200);
  });

  describe('agente', () => {
    const count = async (sql: string) => (await db.query(sql, [agentId]))[0].n;

    it.each([
      ['policies', 'SELECT count(*)::int n FROM policies WHERE agent_id = $1 AND deleted_at IS NULL'],
      ['policies/dropdown', 'SELECT count(*)::int n FROM policies WHERE agent_id = $1 AND deleted_at IS NULL'],
      ['policies/installments', 'SELECT count(*)::int n FROM policy_installments i JOIN policies p ON p.id = i.policy_id WHERE p.agent_id = $1 AND p.deleted_at IS NULL AND i.deleted_at IS NULL'],
      ['commissions', 'SELECT count(*)::int n FROM commissions WHERE agent_id = $1 AND deleted_at IS NULL'],
      ['sales', 'SELECT count(*)::int n FROM sales WHERE agent_id = $1 AND deleted_at IS NULL'],
      ['claims', 'SELECT count(*)::int n FROM claims c JOIN policies p ON p.id = c.policy_id WHERE p.agent_id = $1 AND c.deleted_at IS NULL AND p.deleted_at IS NULL'],
      ['clients', `SELECT count(DISTINCT client_id)::int n FROM (SELECT client_id FROM policies WHERE agent_id = $1 AND deleted_at IS NULL
         UNION SELECT client_id FROM sales WHERE agent_id = $1 AND deleted_at IS NULL) t JOIN clients c ON c.id = client_id AND c.deleted_at IS NULL`],
    ])('GET /%s trae sólo lo suyo, también paginado', async (url, sql) => {
      const own = await list(tokens.agent, `/${url}`);
      expect(own.length).toBe(await count(sql));
      expect(own.length).toBeGreaterThan(0);
      expect(own.length).toBeLessThan((await list(admin, `/${url}`)).length);
      if (['policies', 'clients', 'sales', 'claims', 'commissions'].includes(url)) {
        const { body } = await call(tokens.agent, 'get', `/${url}?page=1&limit=5`).expect(200);
        expect(body.meta.total).toBe(own.length);
      }
    });

    it('lo ajeno no existe para él, aunque sepa el id', async () => {
      const others: Record<string, string> = {
        policies: 'SELECT id FROM policies WHERE agent_id <> $1 AND deleted_at IS NULL LIMIT 1',
        commissions: 'SELECT id FROM commissions WHERE agent_id <> $1 AND deleted_at IS NULL LIMIT 1',
        sales: 'SELECT id FROM sales WHERE agent_id <> $1 AND deleted_at IS NULL LIMIT 1',
        claims: 'SELECT c.id FROM claims c JOIN policies p ON p.id = c.policy_id WHERE p.agent_id <> $1 AND c.deleted_at IS NULL LIMIT 1',
        clients: `SELECT id FROM clients WHERE deleted_at IS NULL AND id NOT IN (SELECT client_id FROM policies WHERE agent_id = $1)
          AND id NOT IN (SELECT client_id FROM sales WHERE agent_id = $1 AND client_id IS NOT NULL) LIMIT 1`,
      };
      const ids: Record<string, string> = {};
      for (const [entity, sql] of Object.entries(others)) {
        ids[entity] = (await db.query(sql, [agentId]))[0].id;
        await call(tokens.agent, 'get', `/${entity}/${ids[entity]}`).expect(404);
        await call(admin, 'get', `/${entity}/${ids[entity]}`).expect(200);
      }
      await call(tokens.agent, 'get', `/claims/${ids.claims}/details`).expect(404);
      await call(tokens.agent, 'patch', `/clients/${ids.clients}`, { isActive: true }).expect(404);
      await call(tokens.agent, 'patch', `/sales/${ids.sales}`, { notes: 'x' }).expect(res => expect([400, 404]).toContain(res.status));
      await call(tokens.agent, 'patch', `/sales/${ids.sales}`, { stage: 'PROSPECT' }).expect(404);
      // Tampoco puede "adueñarse" de un cliente enlazándolo a algo suyo.
      await call(tokens.agent, 'post', '/sales', { clientId: ids.clients, estimatedValue: 1 }).expect(404);
      const [own] = await list(tokens.agent, '/sales');
      await call(tokens.agent, 'patch', `/sales/${own.id}`, { clientId: ids.clients }).expect(404);
      await call(tokens.agent, 'get', `/clients/${ids.clients}`).expect(404);
    });

    it('carga oportunidades sólo a su nombre y ve sus cotizaciones', async () => {
      const [{ id: other }] = await db.query('SELECT id FROM agents WHERE id <> $1 LIMIT 1', [agentId]);
      const { body: sale } = await call(tokens.agent, 'post', '/sales', { clientName: 'Prospecto Propio', estimatedValue: 1, agentId: other }).expect(201);
      expect(sale.agentId).toBe(agentId);
      expect((await call(tokens.agent, 'patch', `/sales/${sale.id}`, { agentId: other }).expect(200)).body.agentId).toBe(agentId);
      await call(admin, 'delete', `/sales/${sale.id}`).expect(200);

      const before = (await list(tokens.agent, '/quotations')).length;
      const { body: quotation } = await call(tokens.agent, 'post', '/quotations', {
        clientName: 'Alguien', estimatedPremium: 100, validUntil: '2030-01-01',
      }).expect(201);
      expect(await list(tokens.agent, '/quotations')).toHaveLength(before + 1);
      await call(admin, 'delete', `/quotations/${quotation.id}`).expect(200);
      expect(await list(tokens.agent, '/agents/dropdown')).toMatchObject([{ id: agentId }]);
    });

    it('no toca pólizas, plata ni reportes', async () => {
      const [policy] = await list(tokens.agent, '/policies');
      const { agent } = tokens;
      await call(agent, 'patch', `/policies/${policy.id}`, { commissionPercentage: 99 }).expect(403);
      await call(agent, 'post', `/policies/${policy.id}/cancel`, { date: '2026-01-01', reason: 'OTHER' }).expect(403);
      await call(agent, 'post', `/policies/${policy.id}/installments/${policy.installments[0].id}/payment`).expect(403);
      for (const url of ['/cash-flow', '/boxmovements', '/reports/desk', '/contracts', '/agents', '/users', '/people/real', '/files']) {
        await call(agent, 'get', url).expect(403);
      }
    });
  });
});
