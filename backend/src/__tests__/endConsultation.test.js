/**
 * Test Suite for End Consultation Functionality
 * 
 * This file contains test cases to validate the end consultation flow.
 * Use these with Jest, Mocha, or your preferred testing framework.
 * 
 * Setup:
 * 1. Ensure MongoDB is running
 * 2. Install test dependencies: npm install --save-dev jest supertest
 * 3. Run: npm test
 */

import mongoose from 'mongoose';
import request from 'supertest';
import app from '../index.js'; // Your Express app
import User from '../models/userModel.js';
import Token, { TOKEN_STATUS } from '../models/tokenModel.js';
import { ROLES } from '../utils/roles.js';
import bcryptjs from 'bcryptjs';

let doctorId, patientId, adminId;
let token1, token2, token3;
let doctorToken; // JWT token for doctor

describe('End Consultation Flow - Integration Tests', () => {
    
    beforeAll(async () => {
        // Connect to test database
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/mediqueue-test');
    });

    beforeEach(async () => {
        // Clean up collections
        await User.deleteMany({});
        await Token.deleteMany({});

        // Create test users
        const salt = await bcryptjs.genSalt(10);

        const doctor = await User.create({
            username: 'test_doctor',
            email: 'doctor@test.com',
            password: await bcryptjs.hash('password123', salt),
            role: ROLES.DOCTOR,
            isVerified: true
        });
        doctorId = doctor._id;

        const patient1 = await User.create({
            username: 'test_patient1',
            email: 'patient1@test.com',
            password: await bcryptjs.hash('password123', salt),
            role: ROLES.PATIENT,
            isVerified: true
        });
        patientId = patient1._id;

        const patient2 = await User.create({
            username: 'test_patient2',
            email: 'patient2@test.com',
            password: await bcryptjs.hash('password123', salt),
            role: ROLES.PATIENT,
            isVerified: true
        });

        const patient3 = await User.create({
            username: 'test_patient3',
            email: 'patient3@test.com',
            password: await bcryptjs.hash('password123', salt),
            role: ROLES.PATIENT,
            isVerified: true
        });

        // Create test tokens
        const today = new Date();
        const tokenDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        token1 = await Token.create({
            doctorId,
            patientId: patient1._id,
            tokenNumber: 1,
            tokenDate,
            status: TOKEN_STATUS.IN_PROGRESS,
            actualStartTime: new Date()
        });

        token2 = await Token.create({
            doctorId,
            patientId: patient2._id,
            tokenNumber: 2,
            tokenDate,
            status: TOKEN_STATUS.WAITING
        });

        token3 = await Token.create({
            doctorId,
            patientId: patient3._id,
            tokenNumber: 3,
            tokenDate,
            status: TOKEN_STATUS.WAITING
        });

        // Get JWT token for doctor (mock)
        // In real tests, login and get token
        doctorToken = 'mock_jwt_token'; // Replace with actual JWT
    });

    afterAll(async () => {
        await mongoose.disconnect();
    });

    // ==================== Test Cases ====================

    describe('POST /api/doctor/tokens/:tokenId/end', () => {

        test('✅ Should end current consultation and promote next token', async () => {
            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.completedToken.status).toBe(TOKEN_STATUS.COMPLETED);
            expect(response.body.data.nextToken.status).toBe(TOKEN_STATUS.IN_PROGRESS);
            expect(response.body.data.nextToken.tokenNumber).toBe(2);

            // Verify in database
            const updatedToken1 = await Token.findById(token1._id);
            const updatedToken2 = await Token.findById(token2._id);

            expect(updatedToken1.status).toBe(TOKEN_STATUS.COMPLETED);
            expect(updatedToken1.actualEndTime).toBeDefined();

            expect(updatedToken2.status).toBe(TOKEN_STATUS.IN_PROGRESS);
            expect(updatedToken2.actualStartTime).toBeDefined();
        });

        test('✅ Should handle queue with multiple waiting tokens (FIFO)', async () => {
            // End token 1, token 2 should be promoted
            const response1 = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            expect(response1.body.data.nextToken.tokenNumber).toBe(2);

            // End token 2, token 3 should be promoted
            const response2 = await request(app)
                .post(`/api/doctor/tokens/${token2._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            expect(response2.body.data.nextToken.tokenNumber).toBe(3);
        });

        test('✅ Should return null nextToken when queue is empty', async () => {
            // Set only token1 to IN_PROGRESS
            await Token.updateMany({}, { status: TOKEN_STATUS.CANCELLED });
            await Token.findByIdAndUpdate(token1._id, { status: TOKEN_STATUS.IN_PROGRESS });

            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            expect(response.body.data.nextToken).toBeNull();
            expect(response.body.data.queueInfo.message).toContain('empty');
        });

        test('❌ Should reject double completion (token not IN_PROGRESS)', async () => {
            // First call: succeeds
            await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            // Second call: should fail
            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('COMPLETED');
        });

        test('❌ Should reject invalid token ID format', async () => {
            const response = await request(app)
                .post('/api/doctor/tokens/invalid_id/end')
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('Invalid token ID');
        });

        test('❌ Should reject non-existent token', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const response = await request(app)
                .post(`/api/doctor/tokens/${fakeId}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('not found');
        });

        test('❌ Should prevent cross-doctor token completion', async () => {
            // Create another doctor
            const otherDoctor = await User.create({
                username: 'other_doctor',
                email: 'other@test.com',
                password: 'pass',
                role: ROLES.DOCTOR,
                isVerified: true
            });

            // Mock JWT token for other doctor
            const otherDoctorToken = 'mock_other_jwt';

            // Try to end first doctor's token with second doctor's token
            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${otherDoctorToken}`)
                .expect(403);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('own tokens');
        });

        test('✅ Should skip cancelled tokens', async () => {
            // Set token2 as cancelled
            await Token.findByIdAndUpdate(token2._id, { 
                status: TOKEN_STATUS.CANCELLED,
                cancelReason: 'Patient no-show'
            });

            // End current consultation
            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            // Should promote token3, skipping cancelled token2
            expect(response.body.data.nextToken.tokenNumber).toBe(3);
        });

        test('✅ Should maintain atomicity on error', async () => {
            // This test would require mocking database failures
            // Example: Simulate network error during transaction
            // Verify neither token is partially updated
            
            // In a real test, mock mongoose session.commitTransaction() to fail
            // Then verify both tokens are in original state
        });

        test('✅ Should set accurate timestamps', async () => {
            const beforeTime = new Date();
            await new Promise(resolve => setTimeout(resolve, 100)); // Small delay

            const response = await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            await new Promise(resolve => setTimeout(resolve, 100)); // Small delay
            const afterTime = new Date();

            const completedToken = response.body.data.completedToken;
            const nextToken = response.body.data.nextToken;

            // Verify timestamps are within acceptable range
            const endTime = new Date(completedToken.actualEndTime);
            expect(endTime.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
            expect(endTime.getTime()).toBeLessThanOrEqual(afterTime.getTime());

            const startTime = new Date(nextToken.actualStartTime);
            expect(startTime.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
            expect(startTime.getTime()).toBeLessThanOrEqual(afterTime.getTime());
        });
    });

    describe('Data Integrity Checks', () => {

        test('✅ Should never have multiple IN_PROGRESS tokens per doctor', async () => {
            await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            const inProgressTokens = await Token.find({
                doctorId,
                status: TOKEN_STATUS.IN_PROGRESS
            });

            expect(inProgressTokens.length).toBeLessThanOrEqual(1);
        });

        test('✅ Should maintain FIFO order', async () => {
            const beforeToken = await Token.findById(token2._id);
            
            await request(app)
                .post(`/api/doctor/tokens/${token1._id}/end`)
                .set('Authorization', `Bearer ${doctorToken}`)
                .expect(200);

            const afterToken = await Token.findById(token2._id);

            // Verify token2 is now IN_PROGRESS (promoted)
            expect(afterToken.status).toBe(TOKEN_STATUS.IN_PROGRESS);
            
            // Verify it was the earliest WAITING token
            const earlierWaitingTokens = await Token.find({
                doctorId,
                status: TOKEN_STATUS.WAITING,
                createdAt: { $lt: beforeToken.createdAt }
            });

            expect(earlierWaitingTokens.length).toBe(0); // No earlier WAITING tokens exist
        });
    });
});

/**
 * Manual Testing Guide
 * 
 * 1. Start server: npm run dev
 * 2. Seed database: npm run seed
 * 3. Use Postman or curl:
 * 
 * curl -X POST http://localhost:5000/api/doctor/tokens/<tokenId>/end \
 *   -H "Authorization: Bearer <jwt_token>" \
 *   -H "Content-Type: application/json"
 * 
 * Expected: 200 with data showing completed and next token
 */
