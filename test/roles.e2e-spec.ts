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

  // El recorte por equipo se prueba aparte: acá, un agente sin nadie a cargo.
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
      JOIN sales s ON s.agent_id = p.agent_id WHERE p.deleted_at IS NULL
      AND p.agent_id NOT IN (SELECT parent_agent_id FROM agent_contracts WHERE parent_agent_id IS NOT NULL) LIMIT 1`);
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

  it('cada uno cambia su contraseña, y eso cierra las otras sesiones', async () => {
    const email = mail('propia');
    await call(admin, 'post', '/users', { email, password, fullName: 'Clave Propia', role: 'staff' }).expect(201);
    const { body: old } = await login(email);
    const change = (body: object, status: number) => call(old.token, 'post', '/auth/password', body).expect(status);
    expect((await change({ currentPassword: 'Otra12345', password: 'Nueva1234' }, 400)).body.message).toBe('WRONG_CURRENT_PASSWORD');
    expect((await change({ currentPassword: password, password }, 400)).body.message).toBe('SAME_PASSWORD');
    await change({ currentPassword: password, password: 'debil' }, 400);
    await new Promise(resolve => setTimeout(resolve, 1100)); // el token guarda segundos enteros
    const { body } = await change({ currentPassword: password, password: 'Nueva1234' }, 201);
    await call(old.token, 'get', '/auth/me').expect(401);
    await call(body.token, 'get', '/auth/me').expect(200);
    await login(email, 401);
    await call(null, 'post', '/auth/login', { email, password: 'Nueva1234' }).expect(201);
  });

  it('registra quién hizo qué, sin guardar lo enviado, y sólo lo ve un administrador', async () => {
    const { body: sale } = await call(tokens.staff, 'post', '/sales', { clientName: 'Para Registrar', estimatedValue: 1 }).expect(201);
    await call(tokens.staff, 'patch', `/sales/${sale.id}`, { stage: 'CONTACTED' }).expect(200);
    await call(tokens.staff, 'patch', `/sales/${sale.id}`, { inventado: 1 }).expect(400);
    await call(tokens.staff, 'delete', `/sales/${sale.id}`).expect(200);
    const logs = (await list(admin, '/activity')).filter((l: any) => l.recordId === sale.id);
    expect(logs.map((l: any) => [l.action, l.entity, l.label, l.userName])).toEqual(
      ['DELETE', 'UPDATE', 'CREATE'].map(action => [action, 'SALE', sale.saleCode, 'Prueba Roles']));
    const all = await list(admin, '/activity');
    expect(all.some((l: any) => l.action === 'LOGIN' && l.userId === userIds.staff)).toBe(true);
    expect(JSON.stringify(all)).not.toContain(password);
    for (const token of [tokens.staff, tokens.agent]) await call(token, 'get', '/activity').expect(403);
  });

  it('el directorio junta clientes, agentes y aseguradoras', async () => {
    const contacts = await list(tokens.staff, '/directory');
    expect(new Set(contacts.map((c: any) => c.kind))).toEqual(new Set(['CLIENT', 'AGENT', 'INSURER']));
    const [{ n }] = await db.query(`SELECT (SELECT count(*) FROM clients WHERE deleted_at IS NULL) + (SELECT count(*) FROM agents WHERE deleted_at IS NULL)
      + (SELECT count(*) FROM insurers WHERE deleted_at IS NULL) AS n`);
    expect(contacts).toHaveLength(Number(n));
    expect(contacts.find((c: any) => c.kind === 'AGENT')).toMatchObject({ email: expect.stringContaining('@'), phone: expect.any(String) });
    await call(tokens.agent, 'get', '/directory').expect(403);
  });

  it('de la tarjeta sólo acepta los últimos 4 dígitos y el vencimiento', async () => {
    const [{ id }] = await db.query('SELECT id FROM policies WHERE deleted_at IS NULL LIMIT 1');
    const save = (data: object, status: number) => call(admin, 'patch', `/policies/${id}`, data).expect(status);
    await save({ cardLastDigits: '4111111111111111' }, 400);
    await save({ cardExpiry: '2026-13' }, 400);
    expect((await save({ cardLastDigits: '1111', cardExpiry: '2027-03' }, 200)).body).toMatchObject({ cardLastDigits: '1111', cardExpiry: '2027-03' });
    expect((await save({ cardLastDigits: null, cardExpiry: null }, 200)).body.cardExpiry).toBeNull();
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

    it('un superior ve las pólizas de su equipo, sólo en esa aseguradora, y no sus clientes ni comisiones', async () => {
      const { agent } = tokens;
      // Alguien con pólizas en una aseguradora, que no sea de su equipo.
      const [other] = await db.query(`SELECT p.agent_id, p.insurer_id FROM policies p WHERE p.agent_id <> $1 AND p.deleted_at IS NULL
        AND EXISTS (SELECT 1 FROM claims c WHERE c.policy_id = p.id AND c.deleted_at IS NULL) LIMIT 1`, [agentId]);
      const [grandchild] = await db.query(`SELECT p.agent_id FROM policies p WHERE p.insurer_id = $1 AND p.agent_id NOT IN ($2, $3) AND p.deleted_at IS NULL LIMIT 1`,
        [other.insurer_id, agentId, other.agent_id]);
      const before = { clients: (await list(agent, '/clients')).length, commissions: (await list(agent, '/commissions')).length, policies: (await list(agent, '/policies')).length };
      const link = (child: string, parent: string) => db.query(`INSERT INTO agent_contracts (contract_number, agent_id, insurer_id, parent_agent_id, start_date)
        VALUES ($1, $2, $3, $4, '2020-01-01') RETURNING id`, [`QA-EQ-${Date.now()}-${child.slice(0, 4)}`, child, other.insurer_id, parent]);
      const contracts = [...await link(other.agent_id, agentId), ...await link(grandchild.agent_id, other.agent_id)].map((c: any) => c.id);
      try {
        const team = (await list(agent, '/policies')).filter((p: any) => p.agentId !== agentId);
        expect(new Set(team.map((p: any) => p.insurerId))).toEqual(new Set([other.insurer_id]));
        // Directo y el equipo de ése.
        expect(team.map((p: any) => p.agentId)).toEqual(expect.arrayContaining([other.agent_id, grandchild.agent_id]));
        await call(agent, 'get', `/policies/${team[0].id}`).expect(200);
        const claims = await list(agent, '/claims');
        expect(claims.some((c: any) => team.some((p: any) => p.id === c.policyId))).toBe(true);
        expect((await list(agent, '/policies/dropdown')).length).toBe(before.policies + team.length);
        expect(await list(agent, '/clients')).toHaveLength(before.clients);
        expect(await list(agent, '/commissions')).toHaveLength(before.commissions);
      } finally {
        await db.query('DELETE FROM agent_contracts WHERE id = ANY($1)', [contracts]);
      }
      expect(await list(agent, '/policies')).toHaveLength(before.policies);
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

    describe('expediente', () => {
      let own: { recordType: string; recordId: string };
      let foreign: { recordType: string; recordId: string };
      const query = ({ recordType, recordId }: any) => `recordType=${recordType}&recordId=${recordId}`;
      const upload = (token: string, record: any, name = 'Póliza Ñandú.pdf', content = 'contenido', extra = {}) => {
        let req = request(app.getHttpServer()).post('/api/attachments').set('Authorization', `Bearer ${token}`);
        for (const [key, value] of Object.entries({ ...record, ...extra })) req = req.field(key, String(value));
        return req.attach('file', Buffer.from(content), { filename: name });
      };

      beforeAll(async () => {
        const [[mine], [other]] = await Promise.all(['=', '<>'].map(op =>
          db.query(`SELECT id FROM policies WHERE agent_id ${op} $1 AND deleted_at IS NULL LIMIT 1`, [agentId])));
        own = { recordType: 'POLICY', recordId: mine.id };
        foreign = { recordType: 'POLICY', recordId: other.id };
      });
      afterAll(async () => {
        const ids = [own.recordId, foreign.recordId];
        for (const table of ['notes', 'tasks', 'attachments']) await db.query(`DELETE FROM ${table} WHERE record_id = ANY($1)`, [ids]);
        await db.query('DELETE FROM tasks WHERE assigned_to_id = ANY($1)', [Object.values(userIds)]);
      });

      it('notas: ve las suyas salvo las de la oficina, y sólo borra las propias', async () => {
        const { body: shared } = await call(admin, 'post', '/notes', { ...own, kind: 'CALL', body: 'Llamé al cliente' }).expect(201);
        await call(admin, 'post', '/notes', { ...own, kind: 'NOTE', body: 'Reservado', officeOnly: true }).expect(201);
        const { body: mine } = await call(tokens.agent, 'post', '/notes', { ...own, kind: 'NOTE', body: 'Del agente', officeOnly: true }).expect(201);
        expect(mine).toMatchObject({ officeOnly: false, createdByName: 'Prueba Roles' });
        expect((await list(tokens.agent, `/notes?${query(own)}`)).map((n: any) => n.body)).toEqual(['Del agente', 'Llamé al cliente']);
        expect(await list(admin, `/notes?${query(own)}`)).toHaveLength(3);
        await call(tokens.agent, 'delete', `/notes/${shared.id}`).expect(403);
        await call(tokens.agent, 'delete', `/notes/${mine.id}`).expect(200);
        await call(tokens.agent, 'get', `/notes?${query(foreign)}`).expect(404);
        await call(tokens.agent, 'post', '/notes', { ...foreign, kind: 'NOTE', body: 'x' }).expect(404);
        await call(admin, 'get', '/notes').expect(400);
      });

      it('tareas: se asignan, se completan, y el agente ve sólo las suyas', async () => {
        const task = { title: 'Pedir fotos', dueDate: '2026-05-10', priority: 'HIGH' };
        const { body: assigned } = await call(tokens.staff, 'post', '/tasks', { ...task, ...own, assignedToId: userIds.agent }).expect(201);
        expect(assigned).toMatchObject({ status: 'PENDING', assignedToName: 'Prueba Roles', recordType: 'POLICY', completedAt: null });
        expect(assigned.recordLabel).toMatch(/^POL-/);
        const { body: hidden } = await call(admin, 'post', '/tasks', { ...task, ...own }).expect(201);
        expect(hidden.assignedToId).toBe(adminId);

        expect((await list(tokens.agent, '/tasks')).map((t: any) => t.id)).toEqual([assigned.id]);
        await call(tokens.agent, 'patch', `/tasks/${hidden.id}`, { status: 'COMPLETED' }).expect(404);
        const { body: done } = await call(tokens.agent, 'patch', `/tasks/${assigned.id}`, { status: 'COMPLETED', assignedToId: adminId }).expect(200);
        expect(done).toMatchObject({ status: 'COMPLETED', assignedToId: userIds.agent });
        expect(done.completedAt).toBeTruthy();
        expect((await call(admin, 'patch', `/tasks/${assigned.id}`, { status: 'PENDING', assignedToId: adminId }).expect(200)).body)
          .toMatchObject({ completedAt: null, assignedToId: adminId });

        // Suelta, y sólo para sí mismo.
        const { body: loose } = await call(tokens.agent, 'post', '/tasks', { ...task, assignedToId: adminId }).expect(201);
        expect(loose).toMatchObject({ assignedToId: userIds.agent, recordType: null });
        expect(await list(tokens.agent, '/tasks/assignees')).toMatchObject([{ id: userIds.agent }]);
        expect((await list(tokens.staff, '/tasks/assignees')).length).toBeGreaterThan(1);
        await call(tokens.agent, 'post', '/tasks', { ...task, ...foreign }).expect(404);
      });

      it('archivos: se suben, se bajan iguales y respetan los permisos', async () => {
        const { body: file } = await upload(tokens.agent, own).expect(201);
        expect(file).toMatchObject({ fileName: 'Póliza Ñandú.pdf', size: 9 });
        expect(JSON.stringify(file)).not.toContain('storage');
        const download = await call(admin, 'get', `/attachments/${file.id}/file`).buffer(true).expect(200);
        expect(download.body.toString()).toBe('contenido');
        expect(download.headers['content-disposition']).toContain(encodeURIComponent('Póliza Ñandú.pdf'));
        expect(download.headers['x-content-type-options']).toBe('nosniff');

        const { body: office } = await upload(admin, own, 'interno.pdf', 'x', { officeOnly: true }).expect(201);
        expect(await list(tokens.agent, `/attachments?${query(own)}`)).toHaveLength(1);
        await call(tokens.agent, 'get', `/attachments/${office.id}/file`).expect(404);
        const { body: other } = await upload(admin, foreign).expect(201);
        await call(tokens.agent, 'get', `/attachments/${other.id}/file`).expect(404);
        await call(null, 'get', `/attachments/${file.id}/file`).expect(401);
        await upload(tokens.agent, foreign).expect(404);

        expect((await upload(admin, own, 'virus.html').expect(400)).body.message).toBe('FILE_TYPE_NOT_ALLOWED');
        await upload(admin, own, 'grande.pdf', 'x'.repeat(15 * 1024 * 1024 + 1)).expect(413);
        await call(tokens.agent, 'delete', `/attachments/${file.id}`).expect(200);
        await call(admin, 'get', `/attachments/${file.id}/file`).expect(404);
      });

      it('cumpleaños: sólo de sus clientes', async () => {
        const mine = (await list(tokens.agent, '/clients')).map((c: any) => c.id);
        let total = 0;
        for (let month = 1; month <= 12; month++) {
          const people = await list(tokens.agent, `/clients/birthdays?month=${month}`);
          for (const person of people) expect(mine).toContain(person.id);
          total += people.length;
        }
        expect(total).toBeGreaterThan(0);
        const [{ id, d, m, y }] = await db.query(`SELECT c.id, extract(day FROM r.birth_date)::int d, extract(month FROM r.birth_date)::int m, extract(year FROM r.birth_date)::int y
          FROM clients c JOIN real_people r ON r.id = c.real_person_id WHERE c.deleted_at IS NULL LIMIT 1`);
        const now = new Date();
        const year = now.getFullYear() + (m < now.getMonth() + 1 ? 1 : 0);
        expect((await list(admin, `/clients/birthdays?month=${m}`)).find((c: any) => c.id === id)).toMatchObject({ day: d, turns: year - y });
      });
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
