import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// Setup Redis client with automatic reconnect strategy limits
export const client = createClient({
    url: redisUrl,
    socket: {
        reconnectStrategy: (retries) => {
            // Limit retries to prevent endless loops and noise
            if (retries > 3) {
                return new Error('Redis connection retry limit reached');
            }
            // Retry delay grows linearly: 1s, 2s, 3s
            return retries * 1000;
        }
    }
});

// Capture any connection errors without crashing the main application
client.on('error', (err) => {
    console.warn('Redis Client Warning:', err.message);
});

/**
 * Connects to Redis server on startup.
 * Fails gracefully if Redis is unavailable.
 */
export const connectRedis = async () => {
    if (process.env.DISABLE_REDIS === 'true') {
        console.log('Redis is disabled via environment variable. Falling back to MongoDB entirely.');
        return;
    }
    
    try {
        await client.connect();
        console.log('Redis connected successfully');
    } catch (error) {
        console.error('Failed to establish connection to Redis (caching disabled, falling back to MongoDB):', error.message);
    }
};

/**
 * Returns the Redis client if it is connected and ready.
 * Otherwise, returns null to trigger safe MongoDB fallbacks.
 */
export const getRedisClient = () => {
    if (client.isOpen && client.isReady) {
        return client;
    }
    return null;
};
