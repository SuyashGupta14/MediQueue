import cron from 'node-cron';
import Clinic from '../models/clinicModel.js';
import { sendSubscriptionExpiredEmail, sendSubscriptionExpiringSoonEmail } from '../services/email/emailService.js';

/**
 * Core logic to check for subscription expirations and warnings.
 * Exported separately to enable manual triggering and testing.
 */
export const checkSubscriptionExpirations = async () => {
    try {
        const today = new Date();

        // 1. Process Expired Subscriptions
        const expiredClinics = await Clinic.find({
            'subscription.status': 'ACTIVE',
            'subscription.expiryDate': { $lte: today }
        }).populate('owner');

        for (const clinic of expiredClinics) {
            clinic.subscription.status = 'EXPIRED';
            await clinic.save();
            console.log(`[Subscription Expiry Job] Updated clinic "${clinic.name}" (${clinic._id}) status to EXPIRED.`);

            if (clinic.owner && clinic.owner.email) {
                await sendSubscriptionExpiredEmail(
                    clinic.owner.email,
                    clinic.owner.username,
                    clinic.name
                );
            }
        }

        // 2. Process 3-Day Warnings
        const oneDayFromNow = new Date();
        oneDayFromNow.setDate(today.getDate() + 1);

        const threeDaysFromNow = new Date();
        threeDaysFromNow.setDate(today.getDate() + 3);

        const clinicsExpiringInThreeDays = await Clinic.find({
            'subscription.status': 'ACTIVE',
            'subscription.expiryDate': { $gt: oneDayFromNow, $lte: threeDaysFromNow },
            'subscription.notifiedThreeDays': { $ne: true }
        }).populate('owner');

        for (const clinic of clinicsExpiringInThreeDays) {
            clinic.subscription.notifiedThreeDays = true;
            await clinic.save();
            console.log(`[Subscription Expiry Job] Sent 3-day warning to clinic "${clinic.name}" (${clinic._id}).`);

            if (clinic.owner && clinic.owner.email) {
                await sendSubscriptionExpiringSoonEmail(
                    clinic.owner.email,
                    clinic.owner.username,
                    clinic.name,
                    3,
                    clinic.subscription.expiryDate
                );
            }
        }

        // 3. Process 1-Day Warnings
        const clinicsExpiringInOneDay = await Clinic.find({
            'subscription.status': 'ACTIVE',
            'subscription.expiryDate': { $gt: today, $lte: oneDayFromNow },
            'subscription.notifiedOneDay': { $ne: true }
        }).populate('owner');

        for (const clinic of clinicsExpiringInOneDay) {
            clinic.subscription.notifiedOneDay = true;
            await clinic.save();
            console.log(`[Subscription Expiry Job] Sent 1-day warning to clinic "${clinic.name}" (${clinic._id}).`);

            if (clinic.owner && clinic.owner.email) {
                await sendSubscriptionExpiringSoonEmail(
                    clinic.owner.email,
                    clinic.owner.username,
                    clinic.name,
                    1,
                    clinic.subscription.expiryDate
                );
            }
        }

    } catch (error) {
        console.error('[Subscription Expiry Job] Error running job:', error);
    }
};

/**
 * Starts the subscription expiry check cron scheduler.
 */
export const startSubscriptionExpiryJob = () => {
    // Schedule to run daily at midnight
    cron.schedule('0 0 * * *', async () => {
        console.log('[Subscription Expiry Job] Running scheduled daily subscription check...');
        await checkSubscriptionExpirations();
    });

    console.log('[Subscription Expiry Job] Job scheduled — runs daily at midnight.');
};
