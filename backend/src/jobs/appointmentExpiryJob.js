import cron from 'node-cron';
import AppointmentRequest, { APPOINTMENT_STATUS } from '../models/appointmentRequestModel.js';

/**
 * Runs every hour to check for expired appointment requests.
 * A request is expired if its status is PENDING or APPROVED,
 * and the current time is past the slot end time on the preferred date.
 */
export const startAppointmentExpiryJob = () => {
    // Run at minute 0 past every hour
    cron.schedule('0 * * * *', async () => {
        try {
            const today = new Date();
            
            // Find all pending or approved requests for today or earlier
            const activeRequests = await AppointmentRequest.find({
                status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.APPROVED] },
                preferredDate: { $lte: today }
            });

            let expiredCount = 0;

            for (const request of activeRequests) {
                // Construct the end time using local date (avoids UTC timezone shift)
                const d = request.preferredDate;
                const requestDateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
                const endDateTime = new Date(`${requestDateStr}T${request.slot.end}:00`);
                
                // If the end time is in the past, expire it
                if (today > endDateTime) {
                    request.status = APPOINTMENT_STATUS.EXPIRED;
                    await request.save();
                    expiredCount++;
                }
            }

            if (expiredCount > 0) {
                console.log(`[Cron] Expired ${expiredCount} appointment requests.`);
            }

        } catch (error) {
            console.error('[Cron] Error running appointment expiry job:', error);
        }
    });

    console.log('[Cron] Appointment expiry job scheduled');
};
