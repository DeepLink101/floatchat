const { createClient } = require('redis');
require('dotenv').config();

const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379/0';
const MAX_RETRIES = 5;
const RETRY_DELAY = 2000; // 2 seconds

async function checkRedis() {
  console.log('🔍 Checking Redis connection to:', REDIS_URL);

  const client = createClient({
    url: REDIS_URL,
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (retries) => {
        if (retries > MAX_RETRIES) {
          console.error('❌ Max retries reached. Could not connect to Redis.');
          return new Error('Max retries reached');
        }
        console.log(`⚠️ Redis connection attempt ${retries}/${MAX_RETRIES}...`);
        return RETRY_DELAY;
      }
    }
  });

  client.on('error', (err) => {
    console.error('❌ Redis error:', err.message);
  });

  try {
    await client.connect();
    const pingResponse = await client.ping();
    console.log('✅ Redis PING response:', pingResponse);

    const testKey = 'health:test';
    await client.set(testKey, Date.now());
    const value = await client.get(testKey);
    console.log('✅ Basic operations test:', value ? 'success' : 'failed');

    await client.del(testKey);
    return true;
  } catch (error) {
    console.error('❌ Redis health check failed:', error.message);
    return false;
  } finally {
    await client.quit();
  }
}

checkRedis()
  .then(success => process.exit(success ? 0 : 1))
  .catch(error => {
    console.error('❌ Error during Redis health check:', error);
    process.exit(1);
  });
