import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/dbConfig.js';
import Clinic from '../models/clinicModel.js';
import User from '../models/userModel.js';
import { checkSubscriptionExpirations } from '../jobs/subscriptionExpiryJob.js';

dotenv.config();

const runTest = async () => {
    try {
        console.log('🔌 Connecting to database...');
        await connectDB();

        // 1. Create a test owner if not exists
        console.log('👤 Finding or creating test owner user...');
        let testOwner = await User.findOne({ email: 'testowner@mediqueue.com' });
        if (!testOwner) {
            testOwner = await User.create({
                username: 'Test Owner',
                email: 'testowner@mediqueue.com',
                password: 'password123',
                role: 'DOCTOR',
                isClinicOwner: true,
                status: 'ACTIVE',
                isVerified: true
            });
            console.log('  ✓ Test owner created.');
        } else {
            console.log('  ✓ Existing test owner found.');
        }

        // Clean up any existing test clinics to avoid duplicates
        await Clinic.deleteMany({ slug: { $in: ['expired-test-clinic', '3day-test-clinic', '1day-test-clinic'] } });

        console.log('🏥 Seeding test clinics...');

        // Clinic 1: Already expired
        const expiredDate = new Date();
        expiredDate.setDate(expiredDate.getDate() - 1); // 1 day ago
        const expiredClinic = await Clinic.create({
            name: 'Expired Test Clinic',
            slug: 'expired-test-clinic',
            owner: testOwner._id,
            contact: { phone: '+91 9999999991', email: 'testowner@mediqueue.com' },
            address: { street: 'Expired St', city: 'Delhi', state: 'Delhi', pincode: '110001' },
            subscription: {
                tier: 'PRO',
                status: 'ACTIVE',
                startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                expiryDate: expiredDate,
                notifiedThreeDays: false,
                notifiedOneDay: false
            },
            isActive: true,
            isVerified: true
        });
        console.log('  ✓ Created expired test clinic.');

        // Clinic 2: Expiring in 2.5 days (should trigger 3-day warning)
        const threeDayDate = new Date();
        threeDayDate.setDate(threeDayDate.getDate() + 2); // 2 days from now (within 1-3 day range)
        threeDayDate.setHours(threeDayDate.getHours() + 12); // 2.5 days
        const threeDayClinic = await Clinic.create({
            name: '3-Day Warning Test Clinic',
            slug: '3day-test-clinic',
            owner: testOwner._id,
            contact: { phone: '+91 9999999992', email: 'testowner@mediqueue.com' },
            address: { street: '3-Day St', city: 'Delhi', state: 'Delhi', pincode: '110001' },
            subscription: {
                tier: 'BASIC',
                status: 'ACTIVE',
                startDate: new Date(),
                expiryDate: threeDayDate,
                notifiedThreeDays: false,
                notifiedOneDay: false
            },
            isActive: true,
            isVerified: true
        });
        console.log('  ✓ Created 3-day warning test clinic.');

        // Clinic 3: Expiring in 18 hours (should trigger 1-day warning)
        const oneDayDate = new Date();
        oneDayDate.setHours(oneDayDate.getHours() + 18); // 18 hours from now
        const oneDayClinic = await Clinic.create({
            name: '1-Day Warning Test Clinic',
            slug: '1day-test-clinic',
            owner: testOwner._id,
            contact: { phone: '+91 9999999993', email: 'testowner@mediqueue.com' },
            address: { street: '1-Day St', city: 'Delhi', state: 'Delhi', pincode: '110001' },
            subscription: {
                tier: 'PREMIUM',
                status: 'ACTIVE',
                startDate: new Date(),
                expiryDate: oneDayDate,
                notifiedThreeDays: false,
                notifiedOneDay: false
            },
            isActive: true,
            isVerified: true
        });
        console.log('  ✓ Created 1-day warning test clinic.');

        console.log('\n🏃 Running checkSubscriptionExpirations()...');
        await checkSubscriptionExpirations();
        console.log('✓ Subscription check run complete.\n');

        console.log('🔍 Fetching updated clinics to verify results...');

        const updatedExpired = await Clinic.findById(expiredClinic._id);
        const updatedThreeDay = await Clinic.findById(threeDayClinic._id);
        const updatedOneDay = await Clinic.findById(oneDayClinic._id);

        console.log('\n📋 VERIFICATION RESULTS:');
        console.log('=======================');
        console.log(`Expired Clinic Status (Expected: EXPIRED): ${updatedExpired.subscription.status}`);
        console.log(`3-Day Clinic notifiedThreeDays (Expected: true): ${updatedThreeDay.subscription.notifiedThreeDays}`);
        console.log(`3-Day Clinic notifiedOneDay (Expected: false): ${updatedThreeDay.subscription.notifiedOneDay}`);
        console.log(`1-Day Clinic notifiedOneDay (Expected: true): ${updatedOneDay.subscription.notifiedOneDay}`);
        console.log(`1-Day Clinic notifiedThreeDays (Expected: false): ${updatedOneDay.subscription.notifiedThreeDays}`);

        // Cleanup
        console.log('\n🧹 Cleaning up test data...');
        await Clinic.deleteMany({ _id: { $in: [expiredClinic._id, threeDayClinic._id, oneDayClinic._id] } });
        console.log('✓ Cleanup complete.');

    } catch (error) {
        console.error('❌ Error during test run:', error);
    } finally {
        await mongoose.connection.close();
        console.log('🔌 Database connection closed');
    }
};

runTest();
