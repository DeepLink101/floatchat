const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { logger } = require('../utils/logger');

// Load environment variables from parent .env file
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set in .env file');
  process.exit(1);
}

// Parse the database URL
const dbUrl = new URL(process.env.DATABASE_URL);

// Database configuration from DATABASE_URL
const pool = new Pool({
  user: dbUrl.username,
  password: dbUrl.password,
  host: dbUrl.hostname,
  port: dbUrl.port || 5432,
  database: dbUrl.pathname.replace(/^\//, ''),
  ssl: {
    rejectUnauthorized: false // Required for Supabase
  }
});

// Create a connection string for logging (without password)
const safeConnectionString = `postgresql://${dbUrl.username}@${dbUrl.hostname}:${dbUrl.port}${dbUrl.pathname}`;
console.log(`Connecting to database: ${safeConnectionString}`);

async function runMigration() {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Read and execute the migration file
    const migrationPath = path.join(__dirname, '../migrations/20240921_update_argo_schema.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    logger.info('Running database migration...');
    await client.query(migrationSQL);
    
    await client.query('COMMIT');
    logger.info('Migration completed successfully');
    
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Migration failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run the migration
runMigration()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
