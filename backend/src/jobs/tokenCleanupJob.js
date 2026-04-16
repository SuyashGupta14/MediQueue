import cron from 'node-cron';
import Token from '../models/tokenModel.js';

/**
 * Token Retention Policy: Delete all tokens older than 60 days
 * Runs every day at midnight (00:00)
 */
export const startTokenCleanupJob = () => {
    cron.schedule('0 0 * * *', async () => {
        try {
            const sixtyDaysAgo = new Date();
            sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

            const result = await Token.deleteMany({
                tokenDate: { $lt: sixtyDaysAgo }
            });

            console.log(`[Token Cleanup] Deleted ${result.deletedCount} tokens older than 60 days.`);
        } catch (error) {
            console.error('[Token Cleanup] Job failed:', error.message);
        }
    });

    console.log('[Token Cleanup] Job scheduled — runs daily at midnight.');
};
