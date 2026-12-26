import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('API de PolicySync (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let token: string;

  const call = (method: 'get' | 'post' | 'patch' | 'delete', url: string, body?: object) => {
    const req = request(app.getHttpServer())[method](`/api${url}`).set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  };
  const scalar = async (sql: string) => Number(Object.values((await db.query(sql))[0])[0]);

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);

    const [{ current_database: name }] = await db.query('SELECT current_database()');
    if (name !== 'POLICY_SYNC_TEST') throw new Error(`Base inesperada: ${name}`);

    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: `qa.${Date.now()}@example.com`, password: 'Tester123', fullName: 'Tester API' })
      .expect(201);
    token = res.body.token;
  });

  afterAll(() => app?.close());

  describe('seguridad', () => {
    it.each(['/policies', '/clients', '/reports/desk', '/options'])('%s exige token', url =>
      request(app.getHttpServer()).get(`/api${url}`).expect(401),
    );
  });

  describe('listados', () => {
    it.each([
      'insurers', 'branches', 'products', 'plans', 'riders', 'agencies', 'agents', 'agents/dropdown',
      'clients', 'account-groups', 'contracts', 'claims', 'commissions', 'commissions/settlements',
      'cash-flow', 'sales', 'quotations', 'incentives', 'options', 'policies/dropdown', 'policies/latest',
    ])('GET /%s responde con datos', async url => {
      const { body } = await call('get', `/${url}`).expect(200);
      expect((body.data ?? body).length).toBeGreaterThan(0);
    });

    it.each([
      ['policies', 'policies'], ['clients', 'clients'], ['sales', 'sales'], ['claims', 'claims'], ['commissions', 'commissions'],
      ['cash-flow', 'cash_flows'], ['quotations', 'quotations'], ['incentives', 'incentives'], ['agents', 'agents'],
      ['contracts', 'agent_contracts'],
    ])('GET /%s trae primero lo más nuevo, y paginar no repite ni saltea', async (url, table) => {
      const expected = (await db.query(`SELECT id FROM ${table} WHERE deleted_at IS NULL ORDER BY created_at DESC, id LIMIT 20`)).map((r: any) => r.id);
      const ids = async (query = '') => {
        const { body } = await call('get', `/${url}${query}`).expect(200);
        return (body.data ?? body).map((r: any) => r.id);
      };
      expect((await ids()).slice(0, 20)).toEqual(expected);
      if (url === 'contracts') return; // no pagina en el servidor
      expect([...await ids('?page=1&limit=10'), ...await ids('?page=2&limit=10')]).toEqual(expected);
    });

    it('un campo no declarado se rechaza', () =>
      call('post', '/agencies', { code: 'X', name: 'X', inventado: 1 }).expect(400));
  });

  describe('coherencia de los datos del super seeder', () => {
    it.each([
      ['endosos sin póliza', 'SELECT count(*) FROM policy_endorsements WHERE policy_id IS NULL'],
      ['vehículos sin uso o tipo', 'SELECT count(*) FROM policy_insured_vehicles WHERE usage_id IS NULL OR vehicle_type_id IS NULL'],
      ['comisiones liquidadas a otro agente o aseguradora', `SELECT count(*) FROM commissions c JOIN commission_settlements s ON s.id = c.settlement_id
        WHERE c.agent_id <> s.agent_id OR c.insurer_id <> s.insurer_id`],
      ['comisiones con contrato de otra aseguradora', `SELECT count(*) FROM commissions c JOIN agent_contracts k ON k.id = c.contract_id
        WHERE k.insurer_id <> c.insurer_id`],
      ['renovaciones sin póliza anterior', `SELECT count(*) FROM policies WHERE business_type::text = 'RENEWAL' AND previous_policy_id IS NULL`],
      ['cotizaciones con un producto de otro ramo o aseguradora', `SELECT count(*) FROM quotations q JOIN products p ON p.id = q.product_id
        JOIN branches b ON b.id = p.branch_id WHERE b.id <> q.branch_id OR b.insurer_id <> q.insurer_id`],
      ['siniestros con fecha futura', 'SELECT count(*) FROM claims WHERE incident_date > now()'],
    ])('no hay %s', async (_, sql) => expect(await scalar(sql)).toBe(0));
  });

  describe('edición de pólizas', () => {
    const coverage = (n: number) => ({ coverageName: `QA ${n}`, insuredValue: n });
    let id: string;

    beforeAll(async () => {
      [{ id }] = await db.query(`SELECT p.id FROM policies p
        JOIN policy_installments i ON i.policy_id = p.id AND i.status = 'PAID' LIMIT 1`);
    });

    it('devuelve la fecha de pago de las cuotas', async () => {
      const { body } = await call('get', `/policies/${id}`).expect(200);
      const paid = body.installments.filter((i: any) => i.status === 'PAID');
      expect(paid.length).toBeGreaterThan(0);
      expect(paid.every((i: any) => i.paymentDate)).toBe(true);
    });

    it('guarda todas las coberturas y respeta las listas que no se envían', async () => {
      const before = (await call('get', `/policies/${id}`)).body;
      await call('patch', `/policies/${id}`, { additionalCoverages: [1, 2, 3].map(coverage) }).expect(200);
      const after = (await call('get', `/policies/${id}`)).body;
      expect(after.additionalCoverages).toHaveLength(3);
      expect(after.installments).toHaveLength(before.installments.length);
      expect(after.clientId).toBe(before.clientId);
    });

    it('una lista vacía borra los elementos', async () => {
      await call('patch', `/policies/${id}`, { additionalCoverages: [] }).expect(200);
      expect((await call('get', `/policies/${id}`)).body.additionalCoverages).toHaveLength(0);
    });

    it('acepta un endoso que baja la prima', async () => {
      const endorsement = { endorsementNumber: `QA-${Date.now()}`, endorsementType: 'MODIFICATION', effectiveDate: '2026-01-10', premiumImpact: -150.5 };
      await call('patch', `/policies/${id}`, { endorsements: [endorsement] }).expect(200);
      const { body } = await call('get', `/policies/${id}`);
      expect(Number(body.endorsements[0].premiumImpact)).toBe(-150.5);
    });
  });

  describe('cambiar una relación se guarda de verdad', () => {
    it.each([
      ['claims', 'policyId', 'policies'],
      ['claims', 'clientId', 'clients'],
      ['commissions', 'agentId', 'agents'],
      ['cash-flow', 'agencyId', 'agencies'],
      ['sales', 'agentId', 'agents'],
      ['quotations', 'clientId', 'clients'],
      ['incentives', 'agentId', 'agents'],
      ['agents', 'agencyId', 'agencies'],
      ['contracts', 'insurerId', 'insurers'],
    ])('PATCH /%s con %s', async (resource, key, table) => {
      const list = (await call('get', `/${resource}`).expect(200)).body;
      const item = (list.data ?? list).find((i: any) => i[key]) ?? (list.data ?? list)[0];
      const [{ id: target }] = await db.query(`SELECT id FROM ${table} WHERE id <> $1 LIMIT 1`, [
        item[key] ?? '00000000-0000-0000-0000-000000000000',
      ]);
      await call('patch', `/${resource}/${item.id}`, { [key]: target }).expect(200);
      expect((await call('get', `/${resource}/${item.id}`)).body[key]).toBe(target);
      // Se deja como estaba: otros tests controlan la coherencia entre módulos.
      await call('patch', `/${resource}/${item.id}`, { [key]: item[key] ?? null }).expect(200);
    });
  });

  it('guardar opciones con una clave repetida deja la última', async () => {
    const setting = (value: string) => ({ key: 'QA_KEY', value, category: 'QA' });
    const { body } = await call('patch', '/options', { settings: [setting('a'), setting('b')] }).expect(200);
    expect(body.filter((s: any) => s.key === 'QA_KEY')).toMatchObject([{ value: 'b' }]);
    await db.query(`DELETE FROM system_settings WHERE key = 'QA_KEY'`);
  });

  it('un siniestro de $150 millones se puede cargar', async () => {
    const { body } = await call('post', '/claims', {
      incidentDate: '2026-01-10', claimDate: '2026-01-11', amountClaimed: 150_000_000,
    }).expect(201);
    expect(Number(body.amountClaimed)).toBe(150_000_000);
  });

  it('editar una póliza conserva el id del vehículo que usan los siniestros', async () => {
    const [{ id, vehicle }] = await db.query(
      'SELECT policy_id AS id, id AS vehicle FROM policy_insured_vehicles LIMIT 1',
    );
    const saved = (await call('get', `/policies/${id}`)).body.insuredVehicles.find((v: any) => v.id === vehicle);
    const original = { ...saved, insuredValue: Number(saved.insuredValue) };
    await call('patch', `/policies/${id}`, { vehicles: [{ ...original, id: vehicle, plate: 'QA 1' }, { plate: 'QA 2' }] }).expect(200);
    const { insuredVehicles } = (await call('get', `/policies/${id}`)).body;
    expect(insuredVehicles).toHaveLength(2);
    expect(insuredVehicles.find((v: any) => v.plate === 'QA 1').id).toBe(vehicle);

    // Un id de otra póliza no se puede secuestrar.
    const [{ id: other }] = await db.query('SELECT id FROM policies WHERE id <> $1 LIMIT 1', [id]);
    await call('patch', `/policies/${other}`, { vehicles: [{ id: vehicle, plate: 'QA 3' }] }).expect(200);
    expect(await scalar(`SELECT count(*) FROM policy_insured_vehicles WHERE id = '${vehicle}' AND policy_id = '${id}'`)).toBe(1);
    await db.query(`DELETE FROM policy_insured_vehicles WHERE plate IN ('QA 2', 'QA 3')`);
  });

  it('listar pólizas no se degrada con contactos repetidos', async () => {
    const [{ client_id: clientId, agent_id: agentId }] = await db.query('SELECT client_id, agent_id FROM policies LIMIT 1');
    const extra = (resource: string, id: string) =>
      call('patch', `/${resource}/${id}`, {
        emails: [1, 2, 3, 4].map(n => ({ account: `qa${n}.${id.slice(0, 8)}@example.com` })),
        phoneNumbers: [1, 2, 3, 4].map(n => ({ number: `114444000${n}` })),
      }).expect(200);
    await extra('clients', clientId);
    await extra('agents', agentId);

    const start = Date.now();
    await call('get', '/policies').expect(200);
    expect(Date.now() - start).toBeLessThan(5000);
  });

  it('quitar un nivel conserva el contrato', async () => {
    const contract = (await call('get', '/contracts')).body.find((c: any) => c.levels.length === 2);
    const [keep] = contract.levels;
    await call('patch', `/contracts/${contract.id}`, {
      levels: [{ levelName: keep.levelName, commissionPercentage: Number(keep.commissionPercentage) }],
    }).expect(200);
    expect((await call('get', `/contracts/${contract.id}`)).body.levels).toHaveLength(1);
  });
});
