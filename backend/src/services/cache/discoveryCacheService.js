import { getRedisClient } from '../../config/redisConfig.js';

/**
 * Clears the patient discovery caches from Redis.
 * Uses a non-blocking SCAN strategy to delete search query keys without freezing the server.
 */
export const clearDiscoveryCache = async () => {
    const redis = getRedisClient();
    if (!redis) return; // Redis offline, fail silently

    try {
        console.log('🧹 Clearing discovery cache...');
        
        // 1. Delete distinct enum collections
        await redis.del('discovery:treatments');
        await redis.del('discovery:cities');

        // 2. Scan and delete all query-specific search result keys
        let cursor = 0;
        do {
            const reply = await redis.scan(cursor, {
                MATCH: 'discovery:search:*',
                COUNT: 100
            });
            cursor = reply.cursor;
            if (reply.keys.length > 0) {
                await redis.del(reply.keys);
                console.log(`  Deleted ${reply.keys.length} cached search query keys.`);
            }
        } while (cursor !== 0);

        console.log('✅ Discovery cache cleared successfully.');
    } catch (error) {
        console.error('⚠️ Failed to clear discovery cache:', error.message);
    }
};
