import { Pool } from "pg";

const globalForPg = globalThis;

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Tambahkan connection string Neon PostgreSQL di file web/.env.local"
    );
  }
  if (!globalForPg.__plnPool) {
    globalForPg.__plnPool = new Pool({
      connectionString,
      ssl: connectionString.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    });
  }
  return globalForPg.__plnPool;
}

export async function query(text, params = []) {
  const pool = getPool();
  return pool.query(text, params);
}
