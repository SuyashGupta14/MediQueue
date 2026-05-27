import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/dbConfig.js';
import Clinic from '../models/clinicModel.js';
import Token from '../models/tokenModel.js';

dotenv.config();

const run = async () => {
    try {
        console.log('🔌 Connecting to database...');
        await connectDB();

        const clinics = await Clinic.find({});
        console.log(`🏥 Found ${clinics.length} clinics in database.`);

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        console.log(`📅 Recalculating tokens created since: ${startOfMonth.toISOString()}`);

        for (const clinic of clinics) {
            const count = await Token.countDocuments({
                clinicId: clinic._id,
                createdAt: { $gte: startOfMonth }
            });

            console.log(`   ✓ Clinic: "${clinic.name}" | Current month tokens: ${count}`);
            clinic.usage.tokensThisMonth = count;
            clinic.usage.lastResetDate = now;
            await clinic.save();
        }

        console.log('\n✨ Successfully updated monthly token counts for all clinics!');
    } catch (error) {
        console.error('❌ Error recalculating token counts:', error);
    } finally {
        await mongoose.connection.close();
        console.log('🔌 Database connection closed');
        process.exit(0);
    }
};

run();
