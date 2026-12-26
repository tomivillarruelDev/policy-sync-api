import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Workbook } from 'exceljs';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Importador de pólizas (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let token: string;
  let options: any;
  const run = Date.now();
  const number = (n: number) => `QA-${run}-${n}`;
  const dni = (n: number) => `${run}${n}`;

  const HEADERS = ['Póliza', 'Asegurado', 'DNI', 'Vigencia desde', 'Prima neta', 'Impuestos', 'Cuotas', 'Patente'];
  const row = (n: number, extra: Record<string, any> = {}) => HEADERS.map(h => ({
    'Póliza': number(n), Asegurado: `Prueba Importada ${n}`, DNI: dni(n), 'Vigencia desde': new Date('2026-06-01'),
    'Prima neta': 1000, Impuestos: 210, Cuotas: 3, Patente: `QA${n}`, ...extra,
  } as any)[h]);
  const sheet = async (rows: any[][], headers = HEADERS, before: any[][] = []) => {
    const workbook = new Workbook();
    workbook.addWorksheet('Hoja').addRows([...before, headers, ...rows]);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  };
  const post = (url: string, file: Buffer | null, fields: Record<string, any> = {}, name = 'Pólizas Ñ.xlsx') => {
    let req = request(app.getHttpServer()).post(`/api/policy-imports${url}`).set('Authorization', `Bearer ${token}`);
    for (const [key, value] of Object.entries(fields)) req = req.field(key, typeof value === 'string' ? value : JSON.stringify(value));
    return file ? req.attach('file', file, { filename: name }) : req;
  };
  const get = async (url: string) => (await request(app.getHttpServer()).get(`/api${url}`).set('Authorization', `Bearer ${token}`).expect(200)).body;
  const mappingOf = async (file: Buffer) => (await post('/preview', file).expect(201)).body.mapping;
  const execute = async (file: Buffer, dryRun = false, extra = {}) =>
    (await post('', file, { mapping: await mappingOf(file), options: { ...options, ...extra }, dryRun: String(dryRun) }).expect(201)).body;
  const saved = (n: number) => db.query('SELECT * FROM policies WHERE insurer_policy_number = $1 AND deleted_at IS NULL', [number(n)]);

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    const [{ current_database: name }] = await db.query('SELECT current_database()');
    if (name !== 'POLICY_SYNC_TEST') throw new Error(`Base inesperada: ${name}`);
    token = (await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'qa.admin@example.com', password: 'Tester123' })).body.token;
    const [ids] = await db.query(`SELECT (SELECT id FROM plans LIMIT 1) AS "planId", (SELECT id FROM agents LIMIT 1) AS "agentId",
      (SELECT id FROM identification_type WHERE name = 'DNI') AS "identificationTypeId", (SELECT id FROM account_groups LIMIT 1) AS "groupId"`);
    options = { ...ids, personType: 'REAL', currency: 'ARS', dateFormat: 'DMY' };
  });

  afterAll(async () => {
    const policies = (await db.query(`SELECT id, client_id FROM policies WHERE insurer_policy_number LIKE 'QA-%'`));
    await db.query('DELETE FROM policies WHERE id = ANY($1)', [policies.map((p: any) => p.id)]);
    await db.query(`DELETE FROM clients WHERE id IN (SELECT c.id FROM clients c JOIN real_people r ON r.id = c.real_person_id WHERE r.last_name LIKE 'Importada %')`);
    await db.query(`DELETE FROM policy_imports WHERE file_name LIKE 'Pólizas Ñ%'`);
    await app.close();
  });

  it('reconoce los títulos aunque haya un encabezado arriba', async () => {
    const file = await sheet([row(1)], HEADERS, [['Aseguradora X'], []]);
    const { body } = await post('/preview', file).expect(201);
    expect(body).toMatchObject({ total: 1, options: null, mapping: { policyNumber: 0, fullName: 1, identification: 2, validityStart: 3, netPremium: 4, taxAmount: 5, installments: 6, plate: 7 } });
    expect(body.sample[0][3]).toBe('2026-06-01');
  });

  it('revisar no guarda nada; importar crea cliente, póliza, cuotas y vehículo', async () => {
    const file = await sheet([row(1)]);
    expect(await execute(file, true)).toMatchObject({ created: 1, failed: 0 });
    expect(await saved(1)).toHaveLength(0);

    expect(await execute(file)).toMatchObject({ created: 1, updated: 0, failed: 0, results: [{ line: 2, policyNumber: number(1), outcome: 'CREATED' }] });
    const [{ id }] = await saved(1);
    const policy = await get(`/policies/${id}`);
    expect(policy).toMatchObject({
      clientName: 'Prueba Importada 1', insurerPolicyNumber: number(1), netPremium: '1000.00', totalPremium: '1210.00', currency: 'ARS',
      validityStart: '2026-06-01', validityEnd: '2027-06-01', plate: 'QA1', policyCategoryName: 'Group', groupId: options.groupId,
    });
    expect(policy.installments.map((i: any) => [i.dueDate, i.amount])).toEqual([['2026-06-01', '403.33'], ['2026-07-01', '403.33'], ['2026-08-01', '403.34']]);

    // La próxima vez propone lo mismo, y repetirla no duplica.
    expect((await post('/preview', file).expect(201)).body.options).toMatchObject({ agentId: options.agentId });
    expect(await execute(file)).toMatchObject({ created: 0, unchanged: 1 });
    expect(await saved(1)).toHaveLength(1);
  });

  it('una póliza conocida actualiza sólo vigencia e importes', async () => {
    const file = await sheet([row(1, { 'Prima neta': 2000, Impuestos: 420, Asegurado: 'Otro Nombre', Cuotas: 12 })]);
    expect(await execute(file)).toMatchObject({ created: 0, updated: 1 });
    const policy = await get(`/policies/${(await saved(1))[0].id}`);
    expect(policy).toMatchObject({ totalPremium: '2420.00', clientName: 'Prueba Importada 1' });
    expect(policy.installments).toHaveLength(3);
  });

  it('el mismo documento, con o sin puntos, es el mismo cliente', async () => {
    const dotted = dni(1).replace(/(\d{3})(?=\d)/g, '$1.');
    expect(await execute(await sheet([row(2, { DNI: dotted })]))).toMatchObject({ created: 1 });
    expect((await saved(2))[0].client_id).toBe((await saved(1))[0].client_id);
  });

  it('las filas con error se informan y no frenan a las demás', async () => {
    const file = await sheet([
      row(10, { 'Prima neta': 'mil' }), row(11, { 'Vigencia desde': '31/02/2026' }), row(12, { DNI: null }), row(13), row(13), row(14, { Cuotas: 2.5 }),
    ]);
    const { results, ...summary } = await execute(file);
    expect(summary).toMatchObject({ created: 1, failed: 5 });
    expect(results.map((r: any) => r.message ?? r.outcome)).toEqual([
      'INVALID_NUMBER:netPremium', 'INVALID_DATE:validityStart', 'MISSING_VALUE:identification', 'CREATED', 'REPEATED_IN_FILE', 'INVALID_NUMBER:installments',
    ]);
    const [last] = await get('/policy-imports');
    expect(last).toMatchObject({ fileName: 'Pólizas Ñ.xlsx', created: 1, failed: 5 });
    expect(await get(`/policy-imports/${last.id}/results`)).toHaveLength(6);
  });

  it('acepta CSV con punto y coma y conserva los ceros', async () => {
    const file = Buffer.from(`\uFEFFPóliza;Asegurado;DNI;Vigencia desde;Prima total\n${number(20)};"Importada 20, Prueba";00${dni(20)};15/03/2026;1.500,50\n`);
    const mapping = (await post('/preview', file, {}, 'Pólizas Ñ.csv').expect(201)).body.mapping;
    const { body } = await post('', file, { mapping, options, dryRun: 'false' }, 'Pólizas Ñ.csv').expect(201);
    expect(body).toMatchObject({ created: 1 });
    const policy = await get(`/policies/${(await saved(20))[0].id}`);
    expect(policy).toMatchObject({ clientName: 'Prueba Importada 20', totalPremium: '1500.50', validityStart: '2026-03-15', installments: [] });
    expect((await db.query('SELECT 1 FROM identification WHERE value = $1', [`00${dni(20)}`]))).toHaveLength(1);
  });

  it('la plantilla se puede volver a subir', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/policy-imports/template').set('Authorization', `Bearer ${token}`)
      .buffer(true).parse((res, done) => { const parts: Buffer[] = []; res.on('data', p => parts.push(p)); res.on('end', () => done(null, Buffer.concat(parts))); }).expect(200);
    expect(Object.keys(await mappingOf(body))).toHaveLength(19);
    expect(await execute(body, true)).toMatchObject({ created: 1, failed: 0 });
  });

  it('rechaza lo que no se puede importar', async () => {
    const file = await sheet([row(30)]);
    const message = async (req: request.Test) => (await req.expect(400)).body.message;
    expect(await message(post('/preview', Buffer.from('x'), {}, 'a.pdf'))).toBe('IMPORT_FILE_TYPE');
    expect(await message(post('/preview', Buffer.from('no es excel')))).toBe('IMPORT_FILE_UNREADABLE');
    expect(await message(post('/preview', await sheet([])))).toBe('IMPORT_FILE_EMPTY');
    expect(await message(post('/preview', await sheet(Array.from({ length: 1001 }, (_, n) => row(n)))))).toBe('IMPORT_TOO_MANY_ROWS');
    expect(await message(post('', file, { mapping: { policyNumber: 0 }, options, dryRun: 'true' }))).toBe('IMPORT_MAPPING_INCOMPLETE');
    await message(post('', file, { mapping: await mappingOf(file), options: { ...options, planId: 'x' }, dryRun: 'true' }));
    await message(post('', file, { mapping: '{roto', options, dryRun: 'true' }));
  });
});
