/**
 * Da acceso de administrador a una cuenta existente, por si nadie puede entrar:
 *
 *   npm run user:admin -- correo@ejemplo.com
 */
const path = require('path');
const { Client } = require('pg');

process.loadEnvFile?.(path.join(__dirname, '..', '.env'));

(async () => {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error('Falta el correo: npm run user:admin -- correo@ejemplo.com');
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const { rowCount } = await db.query(
    `UPDATE users SET roles = '{admin}', is_active = true, agent_id = NULL WHERE email = $1`, [email]);
  await db.end();
  if (!rowCount) throw new Error(`No hay ninguna cuenta con el correo ${email}.`);
  console.log(`${email} ahora es administrador.`);
})().catch(error => {
  console.error(error.message);
  process.exit(1);
});
