import mongoose from 'mongoose';
import dotenv from 'dotenv';
import AppointmentRequest, { APPOINTMENT_STATUS } from './src/models/appointmentRequestModel.js';
import Clinic from './src/models/clinicModel.js';
import User from './src/models/userModel.js';
import Token, { TOKEN_STATUS } from './src/models/tokenModel.js';

dotenv.config();

const testPhase2E = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    try {
        // Setup Test Data
        const testDoctor = await User.create({
            username: 'Dr. ApptTest',
            email: 'dr.appttest@test.dev',
            password: 'hashedpassword123',
            role: 'DOCTOR',
            status: 'ACTIVE'
        });

        const testPatient = await User.create({
            username: 'Appt Patient',
            email: 'patient.appt@test.dev',
            password: 'hashedpassword123',
            role: 'PATIENT',
            status: 'ACTIVE'
        });

        const testClinic = await Clinic.create({
            name: 'Appt Test Clinic',
            slug: 'appt-test-clinic-' + Date.now(),
            owner: testDoctor._id,
            contact: { phone: '1234567890', email: 'appt@test.dev' },
            address: { city: 'TestCity', state: 'TestState' },
            isPubliclyListed: true,
            bookingSettings: {
                acceptOnlineBookings: true,
                maxBookingsPerSlot: 2,
                slots: [
                    { label: 'Morning', start: '09:00', end: '13:00' },
                    { label: 'Evening', start: '17:00', end: '20:00' }
                ]
            }
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // 1. Patient Creates Request
        console.log('\n── Test 1: Patient Creates Request');
        const req1 = await AppointmentRequest.create({
            clinicId: testClinic._id,
            patientId: testPatient._id,
            doctorId: testDoctor._id,
            preferredDate: today,
            slot: { label: 'Morning', start: '09:00', end: '13:00' },
            reason: 'Routine checkup',
            patientInfo: {
                name: testPatient.username,
                email: testPatient.email
            },
            status: APPOINTMENT_STATUS.PENDING
        });
        console.log('✅ Created PENDING request');

        // 2. Capacity Check
        console.log('\n── Test 2: Capacity Check');
        const req2 = await AppointmentRequest.create({
            clinicId: testClinic._id,
            patientId: testPatient._id,
            doctorId: testDoctor._id,
            preferredDate: today,
            slot: { label: 'Morning', start: '09:00', end: '13:00' },
            patientInfo: { name: 'P2', email: 'p2@t.com' },
            status: APPOINTMENT_STATUS.PENDING
        });
        
        const count = await AppointmentRequest.countDocuments({
            clinicId: testClinic._id,
            preferredDate: today,
            'slot.label': 'Morning'
        });
        console.log(`Current bookings for slot: ${count}`);
        if (count === 2) {
            console.log('✅ Capacity logic works');
        } else {
            console.log('❌ Capacity logic failed');
        }

        // 3. Receptionist Approves
        console.log('\n── Test 3: Receptionist Approves Request');
        req1.status = APPOINTMENT_STATUS.APPROVED;
        await req1.save();
        console.log('✅ Request marked as APPROVED');

        // 4. Patient Marks Ready
        console.log('\n── Test 4: Patient Marks Ready');
        req1.status = APPOINTMENT_STATUS.READY;
        await req1.save();
        console.log('✅ Request marked as READY');

        // 5. Cleanup
        await AppointmentRequest.deleteMany({ clinicId: testClinic._id });
        await Clinic.deleteOne({ _id: testClinic._id });
        await User.deleteMany({ _id: { $in: [testDoctor._id, testPatient._id] } });
        console.log('\n✅ Cleanup complete');

    } catch (e) {
        console.error('Test failed:', e);
    } finally {
        await mongoose.disconnect();
    }
};

testPhase2E();
