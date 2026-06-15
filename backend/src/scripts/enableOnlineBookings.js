import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Clinic from '../models/clinicModel.js';

dotenv.config();

const enableOnlineBookings = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Update all clinics to accept online bookings with valid slots and high capacity
        const result = await Clinic.updateMany({}, {
            $set: {
                'bookingSettings': {
                    acceptOnlineBookings: true,
                    maxBookingsPerSlot: 10000, // High capacity for load testing
                    slots: [
                        { label: 'Morning', start: '09:00', end: '13:00' },
                        { label: 'Evening', start: '14:00', end: '18:00' }
                    ]
                }
            }
        });
        console.log(`Updated ${result.modifiedCount} clinics to accept online bookings with valid slots.`);

        console.log('Script execution complete!');
        process.exit(0);
    } catch (error) {
        console.error('Error enabling online bookings:', error);
        process.exit(1);
    }
};

enableOnlineBookings();
