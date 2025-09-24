const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.POSTGRES_USER || 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  database: process.env.POSTGRES_DB || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  port: process.env.POSTGRES_PORT || 5432,
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function checkPostGIS() {
  try {
    const res = await pool.query(
      `SELECT extname, extversion 
       FROM pg_extension 
       WHERE extname = 'postgis'`
    );
    
    if (res.rows.length > 0) {
      console.log(`✅ PostGIS extension is installed (version: ${res.rows[0].extversion})`);
      return true;
    } else {
      console.warn('⚠️ PostGIS extension is not installed');
      return false;
    }
  } catch (error) {
    console.error('❌ Error checking PostGIS:', error.message);
    return false;
  }
}

async function checkDatabase() {
  console.log('🔍 Checking database connection and extensions...');
  
  try {
    // Basic connection check
    await pool.query('SELECT NOW()');
    console.log('✅ Connected to PostgreSQL database');
    
    // Check PostGIS
    await checkPostGIS();
    
    // Check for required tables
    const tables = ['argo_floats', 'chat_sessions', 'chat_messages'];
    for (const table of tables) {
      try {
        await pool.query(`SELECT 1 FROM ${table} LIMIT 1`);
        console.log(`✅ Table exists: ${table}`);
      } catch (e) {
        console.warn(`⚠️ Table does not exist or is not accessible: ${table}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the checks
checkDatabase().catch(console.error);
