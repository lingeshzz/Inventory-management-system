import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function initializeDatabase() {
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
    multipleStatements: true
  });

  console.log(`Creating database "${dbName}" if it does not exist...`);
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
  await connection.query(`USE \`${dbName}\`;`);

  console.log('Reading schema.sql...');
  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  console.log('Executing schema.sql...');
  await connection.query(schemaSql);
  console.log('Database tables, indexes, and constraints created successfully.');

  console.log('Reading seed.sql...');
  const seedPath = path.resolve(__dirname, '../../../database/seed.sql');
  const seedSql = fs.readFileSync(seedPath, 'utf8');

  console.log('Executing seed.sql...');
  await connection.query(seedSql);
  console.log('Default seed data inserted.');

  console.log('Generating secure bcrypt hashes for seed users...');
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const managerHash = await bcrypt.hash('Manager@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);

  console.log('Updating user passwords with generated hashes...');
  await connection.query('UPDATE users SET password_hash = ? WHERE id = 1', [adminHash]);
  await connection.query('UPDATE users SET password_hash = ? WHERE id = 2', [managerHash]);
  await connection.query('UPDATE users SET password_hash = ? WHERE id = 3', [staffHash]);
  console.log('Seed user passwords updated.');

  await connection.end();
  console.log('Database setup completed successfully!');
}

initializeDatabase().catch((err) => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});
