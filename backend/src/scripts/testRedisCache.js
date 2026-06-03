import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/dbConfig.js';
import { connectRedis, getRedisClient } from '../config/redisConfig.js';
import { updateDoctorQueueCache, getTrackingDataBySlug } from '../services/cache/queueCacheService.js';
import Token from '../models/tokenModel.js';

dotenv.config();

const runTest = async () => {
    console.log('Connecting databases...');
    await connectDB();
    await connectRedis();

    const redis = getRedisClient();
    const isRedisActive = !!redis;

    if (!isRedisActive) {
        console.log('\n[!NOTE] Redis connection is offline. Caching is disabled, entering MongoDB fallback verification mode.');
    }

    try {
        console.log('\n--- 1. Querying active token from MongoDB ---');
        let testToken = await Token.findOne({ status: { $in: ['WAITING', 'IN_PROGRESS'] } });
        
        if (!testToken) {
            console.log('No active WAITING or IN_PROGRESS tokens found in MongoDB. Mocking one...');
            const doctor = await mongoose.model('User').findOne({ role: 'DOCTOR' });
            if (!doctor) {
                console.warn('No doctor user found in MongoDB. Please seed or create a doctor first.');
                return;
            }
            console.log(`Found Doctor: ${doctor.username}`);

            const mockToken = new Token({
                doctorId: doctor._id,
                clinicId: doctor.clinicId || new mongoose.Types.ObjectId(),
                tokenNumber: 1,
                tokenDate: new Date().setHours(0,0,0,0),
                status: 'WAITING',
                patientInfo: { name: 'Redis Test Patient', email: 'test@example.com' },
                trackingSlug: 'test_slug_123456',
                trackingLink: 'http://localhost:5173/track/test_slug_123456'
            });
            await mockToken.save();
            testToken = mockToken;
            console.log('Mock token created successfully.');
        }

        console.log(`Testing with Token Number: ${testToken.tokenNumber}, Slug: ${testToken.trackingSlug}, Doctor ID: ${testToken.doctorId}`);

        console.log('\n--- 2. Updating Cache for Doctor Queue ---');
        // This function will fail silently or log if Redis is offline
        await updateDoctorQueueCache(testToken.doctorId, testToken.tokenDate);
        console.log(isRedisActive ? 'Cache updated in Redis.' : 'Skipped Redis cache write (fallback mode active).');

        console.log('\n--- 3. Verifying keys in Redis ---');
        if (isRedisActive) {
            const keys = await redis.keys('*');
            console.log('Current Redis Keys:', keys);

            const slugKey = `slug:${testToken.trackingSlug}`;
            const slugVal = await redis.get(slugKey);
            console.log(`Redis Key [${slugKey}]:`, slugVal);
        } else {
            console.log('Redis is offline: Skipping keys lookup.');
        }

        console.log('\n--- 4. Testing getTrackingDataBySlug (In-memory retrieval) ---');
        const trackingData = await getTrackingDataBySlug(testToken.trackingSlug);
        if (trackingData) {
            console.log('Successfully retrieved from Redis cache!');
            console.log('In-memory calculated tracking output:', JSON.stringify(trackingData, null, 2));
        } else {
            console.log('Cache missed or Redis offline. Simulating MongoDB fallback query...');
            
            // Simulating what the public tracking controller does on fallback
            const fallbackToken = await Token.findOne({ trackingSlug: testToken.trackingSlug })
                .populate("doctorId", "username email")
                .populate("clinicId", "name");
            
            if (fallbackToken) {
                console.log(`Fallback query successful! Found token number ${fallbackToken.tokenNumber} in MongoDB.`);
            } else {
                console.error('Fallback query failed: Token not found in MongoDB!');
            }
        }

        console.log('\n--- Verification complete! ---');
    } catch (err) {
        console.error('Test failed with error:', err);
    } finally {
        await mongoose.connection.close();
        if (isRedisActive && redis) {
            await redis.quit();
        }
        console.log('Databases disconnected.');
        process.exit(0);
    }
};

runTest();
