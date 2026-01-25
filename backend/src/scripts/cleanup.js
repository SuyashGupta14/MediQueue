import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const cleanup = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Delete all clinics
        const clinicsResult = await mongoose.connection.db.collection('clinics').deleteMany({});
        console.log(`Deleted ${clinicsResult.deletedCount} clinics`);

        // Delete all non-admin users
        const usersResult = await mongoose.connection.db.collection('users').deleteMany({
            role: { $ne: 'ADMIN' }
        });
        console.log(`Deleted ${usersResult.deletedCount} non-admin users`);

        console.log('Cleanup complete!');
        process.exit(0);
    } catch (error) {
        console.error('Cleanup error:', error);
        process.exit(1);
    }
};

cleanup();
