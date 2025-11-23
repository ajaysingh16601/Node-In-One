import { createClient } from 'redis';
import { config } from './env.js';

let pubClient;
let subClient;

export const initRedis = async () => {
  if (!config.redisUrl) {
    console.warn('Redis URL not provided, running without Redis (in-memory fallback)');
    return null;
  }

  try {
    pubClient = createClient({ 
      url: config.redisUrl,
      retry_unfulfilled_commands: true,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            console.error('Redis connection failed after 10 retries, giving up');
            return false;
          }
          return Math.min(retries * 100, 3000);
        }
      }
    });
    
    subClient = pubClient.duplicate();

    // Add error handlers
    pubClient.on('error', (err) => {
      console.error('Redis pubClient error:', err.message);
    });
    
    subClient.on('error', (err) => {
      console.error('Redis subClient error:', err.message);
    });

    await Promise.all([
      pubClient.connect(),
      subClient.connect(),
    ]);

    console.log('Redis connected successfully');
    return { pubClient, subClient };
    
  } catch (error) {
    console.warn('To fix this, make sure Redis is running or check the REDIS_URL in your .env file');
    return null;
  }
};

export const getRedisClient = () => {
  if (!pubClient) {
    console.warn('Redis client not available, using fallback behavior');
    return null;
  }
  return pubClient;
};

export const getSubClient = () => {
  if (!subClient) {
    console.warn('Redis sub client not available, using fallback behavior');
    return null;
  }
  return subClient;
};
