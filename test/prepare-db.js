/**
 * Prepara la base de pruebas: levanta Postgres si hace falta, crea
 * POLICY_SYNC_TEST y la carga con los seeders. Nunca toca la base de desarrollo.
 *
 *   npm run test:db            la crea si falta
 *   npm run test:db -- --fresh vuelve a correr el super seeder
 */
const { execSync } = require('child_process');
const path = require('path');
const bcrypt = require('bcrypt');
const { Client } = require('pg');

process.loadEnvFile?.(path.join(__dirname, '..', '.env'));
const DB_NAME = 'POLICY_SYNC_TEST';
const run = command =>
  execSync(command, {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
    env: { ...process.env, DB_NAME, SEED_NUM_POLICIES: process.env.SEED_NUM_POLICIES || '300' },
  });

async function connect(database) {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || 'rootroot',
    database,
  });
  await client.connect();
  return client;
}

async function connectOrStart() {
  try {
    return await connect('postgres');
  } catch {
    run('docker compose up -d postgres');
    for (let i = 0; i < 30; i++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      try {
        return await connect('postgres');
      } catch { /* todavía arrancando */ }
    }
    throw new Error('Postgres no respondió. ¿Está abierto Docker Desktop?');
  }
}

async function count(client, table) {
  const { rows } = await client.query('SELECT to_regclass($1) AS t', [`public.${table}`]);
  if (!rows[0].t) return 0;
  return (await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
}

(async () => {
  const admin = await connectOrStart();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${DB_NAME}"`);
  await admin.end();

  const db = await connect(DB_NAME);
  const cities = await count(db, 'city');
  const policies = await count(db, 'policies');
  await db.end();

  if (!cities) run('npm run -s seed:location');
  if (!policies || process.argv.includes('--fresh')) run('npm run -s seed:super');

  // Los tests entran con esta cuenta.
  const users = await connect(DB_NAME);
  await users.query(
    `INSERT INTO users (email, password, full_name, roles) VALUES ($1, $2, 'Tester Web', '{admin}')
     ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, roles = EXCLUDED.roles, is_active = true`,
    ['qa.admin@example.com', await bcrypt.hash('Tester123', 10)],
  );
  await users.end();
  console.log(`Base ${DB_NAME} lista.`);
})().catch(error => {
  console.error(error.message);
  process.exit(1);
});
