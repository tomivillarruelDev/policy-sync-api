import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Workbook } from 'exceljs';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DATASETS } from '../src/modules/report-builder/datasets';

describe('Creador de reportes (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let token: string;
  const post = (url: string, body: object) =>
    request(app.getHttpServer()).post(`/api/report-builder${url}`).set('Authorization', `Bearer ${token}`).send(body);

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    const [{ current_database: name }] = await db.query('SELECT current_database()');
    if (name !== 'POLICY_SYNC_TEST') throw new Error(`Base inesperada: ${name}`);
    token = (await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'qa.admin@example.com', password: 'Tester123' })).body.token;
  });
  afterAll(() => app.close());

  it.each(Object.keys(DATASETS))('%s: todas sus columnas funcionan', async dataset => {
    const columns = Object.keys(DATASETS[dataset].columns);
    const { body } = await post('/preview', { dataset, columns }).expect(200 + 1);
    expect(body.rows.length).toBeGreaterThan(0);
    expect(body.rows[0]).toHaveLength(columns.length);
  });

  it('filtra por fechas, con los dos extremos incluidos, y baja lo mismo a Excel', async () => {
    const [{ day, n }] = await db.query(`SELECT to_char(issued_date, 'YYYY-MM-DD') AS day, count(*)::int AS n FROM policies WHERE deleted_at IS NULL AND issued_date IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
    const report = { dataset: 'policies', columns: ['issuedDate', 'policyNumber', 'totalPremium'], from: day, to: day };
    const { body } = await post('/preview', report).expect(201);
    expect(body.rows).toHaveLength(n);
    expect(new Set(body.rows.map((r: any) => r[0]))).toEqual(new Set([day]));

    const { body: file } = await post('/export', { ...report, titles: { issuedDate: 'Emisión', policyNumber: 'Póliza', totalPremium: 'Prima' } })
      .buffer(true).parse((res, done) => { const parts: Buffer[] = []; res.on('data', p => parts.push(p)); res.on('end', () => done(null, Buffer.concat(parts))); }).expect(201);
    const workbook = new Workbook();
    await workbook.xlsx.load(file);
    const sheet = workbook.worksheets[0];
    expect((sheet.getRow(1).values as any[]).slice(1)).toEqual(['Emisión', 'Póliza', 'Prima']);
    expect(sheet.rowCount).toBe(n + 1);
    expect((sheet.getRow(2).getCell(1).value as Date).toISOString().slice(0, 10)).toBe(day);
    expect(typeof sheet.getRow(2).getCell(3).value).toBe('number');
  });

  it('no acepta columnas ni datos que no estén en la lista', async () => {
    for (const column of ['password', 'constructor', '1; DROP TABLE users']) await post('/preview', { dataset: 'policies', columns: [column] }).expect(400);
    await post('/preview', { dataset: 'users', columns: ['email'] }).expect(400);
    await post('/preview', { dataset: 'policies', columns: [] }).expect(400);
  });

  it('se guardan y se borran', async () => {
    const { body } = await post('/saved', { name: 'Reporte QA', dataset: 'claims', columns: ['claimNumber', 'client'] }).expect(201);
    const saved = async () => (await request(app.getHttpServer()).get('/api/report-builder/saved').set('Authorization', `Bearer ${token}`).expect(200)).body;
    expect(await saved()).toContainEqual({ id: body.id, name: 'Reporte QA', dataset: 'claims', columns: ['claimNumber', 'client'] });
    await request(app.getHttpServer()).delete(`/api/report-builder/saved/${body.id}`).set('Authorization', `Bearer ${token}`).expect(200);
    expect((await saved()).some((r: any) => r.id === body.id)).toBe(false);
  });
});
