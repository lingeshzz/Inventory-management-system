import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function runMigration() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '';
  const dbName = process.env.DB_NAME || 'inventory_management';

  console.log(`Connecting to MySQL server at ${host}:${port} as ${user}...`);
  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database: dbName,
    multipleStatements: true
  });

  console.log('Reading migration.sql...');
  const migrationPath = path.resolve(__dirname, '../../../database/migration.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');

  console.log('Executing migration.sql...');
  await connection.query(migrationSql);
  console.log('Migration executed successfully!');

  await connection.end();
}

runMigration().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
