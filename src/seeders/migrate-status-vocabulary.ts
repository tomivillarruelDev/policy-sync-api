/**
 * Migracion puntual de vocabulario de estados.
 *
 * Unifica los estados guardados en codigos neutros, para que el dato no quede
 * atado a un idioma y el texto salga de i18n:
 *
 *   claims.status      PENDING | IN_REVIEW      -> IN_PROGRESS
 *                      APPROVED | REJECTED      -> COMPLETED
 *                      PAID | LIQUIDADO         -> SETTLED
 *   commissions.status LIQUIDADO                -> SETTLED
 *
 * Es idempotente: correrla dos veces no cambia nada la segunda vez.
 *
 * Uso:  npx ts-node -r tsconfig-paths/register src/seeders/migrate-status-vocabulary.ts
 */
import { DataSource } from 'typeorm';

const CLAIM_MAP: Record<string, string> = {
    PENDING: 'IN_PROGRESS',
    IN_REVIEW: 'IN_PROGRESS',
    'EN PROCESO': 'IN_PROGRESS',
    APPROVED: 'COMPLETED',
    REJECTED: 'COMPLETED',
    COMPLETADO: 'COMPLETED',
    PAID: 'SETTLED',
    LIQUIDADO: 'SETTLED',
};

const COMMISSION_MAP: Record<string, string> = {
    LIQUIDADO: 'SETTLED',
};

export async function migrateStatusVocabulary(ds: DataSource): Promise<void> {
    for (const [tabla, mapa] of [['claims', CLAIM_MAP], ['commissions', COMMISSION_MAP]] as const) {
        for (const [viejo, nuevo] of Object.entries(mapa)) {
            const r = await ds.query(
                `UPDATE ${tabla} SET status = $1 WHERE status = $2`,
                [nuevo, viejo],
            );
            const filas = Array.isArray(r) ? r[1] : r;
            if (filas) console.log(`  ${tabla}: ${viejo} -> ${nuevo} (${filas} filas)`);
        }
    }
}

if (require.main === module) {
    const ds = new DataSource({
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        username: process.env.DB_USERNAME || 'root',
        password: process.env.DB_PASSWORD || 'rootroot',
        database: process.env.DB_NAME || 'POLICY_SYNC_MASTER',
    });

    ds.initialize()
        .then(async () => {
            console.log('Migrando vocabulario de estados...');
            await migrateStatusVocabulary(ds);
            await ds.destroy();
            console.log('Listo.');
        })
        .catch((e) => {
            console.error('Fallo la migracion:', e.message);
            process.exit(1);
        });
}
