const { Pool } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from parent .env file
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set in .env file');
  process.exit(1);
}

// Parse the database URL
const dbUrl = new URL(process.env.DATABASE_URL);

// Database configuration from DATABASE_URL
const dbConfig = {
  user: dbUrl.username,
  password: dbUrl.password,
  host: dbUrl.hostname,
  port: dbUrl.port || 5432,
  database: dbUrl.pathname.replace(/^\//, ''),
  ssl: {
    rejectUnauthorized: false // Required for Supabase
  }
};

// Create a connection string for logging (without password)
const safeConnectionString = `postgresql://${dbConfig.user}@${dbConfig.host}:${dbConfig.port}${dbUrl.pathname}`;

async function checkSchema() {
  console.log(`Connecting to database: ${safeConnectionString}`);
  
  const pool = new Pool(dbConfig);
  
  // Test the connection first
  try {
    const client = await pool.connect();
    console.log('✅ Successfully connected to the database');
    client.release();
  } catch (error) {
    console.error('❌ Failed to connect to the database:', error.message);
    console.error('Connection details:', safeConnectionString);
    console.error('Make sure your database is running and the credentials in .env are correct');
    process.exit(1);
  }

  const client = await pool.connect();
  
  try {
    console.log('Connected to database successfully');
    
    // Check argo_floats table schema
    const res = await client.query(`
      SELECT column_name, data_type, character_maximum_length, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'argo_floats'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nargo_floats table schema:');
    console.table(res.rows);
    
    // Check constraints
    const constraints = await client.query(`
      SELECT conname, pg_get_constraintdef(oid) as definition 
      FROM pg_constraint 
      WHERE conrelid = 'argo_floats'::regclass;
    `);
    
    console.log('\nTable constraints:');
    console.table(constraints.rows);
    
  } catch (error) {
    console.error('Error checking schema:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

checkSchema().catch(console.error);
