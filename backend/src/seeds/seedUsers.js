import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDB } from '../config/dbConfig.js';
import User from '../models/userModel.js';
import Clinic from '../models/clinicModel.js';
import { ROLES } from '../utils/roles.js';

dotenv.config();

const seedDatabase = async () => {
    try {
        console.log('🔌 Connecting to database...');
        await connectDB();

        // Clear existing data
        console.log('🗑️  Clearing existing data...');
        await User.deleteMany({});
        await Clinic.deleteMany({});
        console.log('✅ Data cleared\n');

        // ========================================
        // Step 1: Create Admin (Platform Owner)
        // ========================================
        console.log('👑 Creating Admin (Platform Owner)...');
        const admin = await User.create({
            username: 'admin',
            email: 'admin@mediqueue.com',
            password: await bcryptjs.hash('admin123', 10),
            role: ROLES.ADMIN,
            clinicId: null,
            isClinicOwner: false,
            status: 'ACTIVE',
            isVerified: true
        });
        console.log('  ✓ Admin created\n');

        // ========================================
        // Step 2: Create Clinic Owner (Dr. Smith)
        // ========================================
        console.log('🏥 Creating Clinic Owner (Dr. Smith)...');

        // First create the clinic owner user
        const drSmith = await User.create({
            username: 'Dr. Smith',
            email: 'vaibhavsinghtomar37@gmail.com',
            password: await bcryptjs.hash('doctor123', 10),
            role: ROLES.CLINIC_OWNER,
            clinicId: null, // Will update after clinic is created
            isClinicOwner: true,
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 98765 43210',
            specialty: 'General Physician',
            averageConsultationMinutes: 12
        });

        // Create the clinic with Dr. Smith as owner
        const cityClinic = await Clinic.create({
            name: 'City Clinic',
            slug: 'city-clinic',
            owner: drSmith._id,
            contact: {
                phone: '+91 98267 28392',
                email: 'contact@cityclinic.com'
            },
            address: {
                street: '123 Main Street',
                city: 'Delhi',
                state: 'Delhi',
                pincode: '110001'
            },
            subscription: {
                tier: 'PREMIUM',
                status: 'ACTIVE',
                startDate: new Date(),
                expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
                limits: {
                    maxDoctors: 10,
                    maxReceptionists: 15,
                    maxTokensPerMonth: 5000
                }
            },
            usage: {
                doctorsCount: 1,
                receptionistsCount: 0,
                tokensThisMonth: 0
            },
            isActive: true,
            isVerified: true
        });

        // Update Dr. Smith with clinic ID
        await User.findByIdAndUpdate(drSmith._id, { clinicId: cityClinic._id });
        console.log('  ✓ Clinic Owner (Dr. Smith) created');
        console.log('  ✓ City Clinic created\n');

        // ========================================
        // Step 3: Add Another Doctor (Added by Clinic Owner)
        // ========================================
        console.log('👨‍⚕️ Adding Doctor (Dr. Jones) to City Clinic...');
        const drJones = await User.create({
            username: 'Dr. Jones',
            email: 'dr.jones@mediqueue.com',
            password: await bcryptjs.hash('doctor123', 10),
            role: ROLES.DOCTOR,
            clinicId: cityClinic._id,
            isClinicOwner: false,
            createdBy: drSmith._id,
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 98765 11111',
            specialty: 'Cardiologist',
            averageConsultationMinutes: 15
        });

        // Update clinic usage
        await Clinic.findByIdAndUpdate(cityClinic._id, {
            $inc: { 'usage.doctorsCount': 1 }
        });
        console.log('  ✓ Dr. Jones added\n');

        // ========================================
        // Step 4: Add Receptionist (Added by Clinic Owner)
        // ========================================
        console.log('👩‍💼 Adding Receptionist (Sarah) to City Clinic...');
        const receptionistSarah = await User.create({
            username: 'Receptionist Sarah',
            email: 'receptionist1@mediqueue.com',
            password: await bcryptjs.hash('receptionist123', 10),
            role: ROLES.RECEPTIONIST,
            clinicId: cityClinic._id,
            isClinicOwner: false,
            createdBy: drSmith._id,
            assignedDoctors: [drSmith._id, drJones._id],
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 98765 22222'
        });

        // Update clinic usage
        await Clinic.findByIdAndUpdate(cityClinic._id, {
            $inc: { 'usage.receptionistsCount': 1 }
        });
        console.log('  ✓ Receptionist Sarah added\n');

        // ========================================
        // Step 5: Create Patients
        // ========================================
        console.log('👤 Creating Patients...');
        const alice = await User.create({
            username: 'Alice Brown',
            email: 'alice@mediqueue.com',
            password: await bcryptjs.hash('patient123', 10),
            role: ROLES.PATIENT,
            clinicId: null,
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 98765 33333'
        });

        const bob = await User.create({
            username: 'Bob Wilson',
            email: 'bob@mediqueue.com',
            password: await bcryptjs.hash('patient123', 10),
            role: ROLES.PATIENT,
            clinicId: null,
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 98765 44444'
        });

        const vaibhev = await User.create({
            username: 'Vaibhev S Tomar',
            email: 'vaibhev.s.tomar@gmail.com',
            password: await bcryptjs.hash('patient123', 10),
            role: ROLES.PATIENT,
            clinicId: null,
            status: 'ACTIVE',
            isVerified: true,
            phone: '+91 78802 88799'
        });
        console.log('  ✓ Alice, Bob, and Vaibhev created\n');

        // ========================================
        // Summary
        // ========================================
        console.log('✅ Database seeded successfully!\n');
        console.log('═══════════════════════════════════════════════════════');
        console.log('📋 TEST ACCOUNTS');
        console.log('═══════════════════════════════════════════════════════\n');

        console.log('👑 ADMIN (Platform Owner):');
        console.log('   Email: admin@mediqueue.com');
        console.log('   Password: admin123');
        console.log('   Role: Can manage entire platform\n');

        console.log('🏥 CLINIC OWNER (City Clinic):');
        console.log('   Email: vaibhavsinghtomar37@gmail.com');
        console.log('   Password: doctor123');
        console.log('   Role: Owns clinic, can add doctors/receptionists\n');

        console.log('👨‍⚕️ DOCTOR (Added by Clinic Owner):');
        console.log('   Email: dr.jones@mediqueue.com');
        console.log('   Password: doctor123');
        console.log('   Role: Can do consultations, update token status\n');

        console.log('👩‍💼 RECEPTIONIST:');
        console.log('   Email: receptionist1@mediqueue.com');
        console.log('   Password: receptionist123');
        console.log('   Role: Creates tokens, manages queue\n');

        console.log('👤 PATIENTS:');
        console.log('   alice@mediqueue.com / patient123');
        console.log('   bob@mediqueue.com / patient123');
        console.log('   vaibhev.s.tomar@gmail.com / patient123');
        console.log('   Note: Patients can also track via link without login\n');

        console.log('═══════════════════════════════════════════════════════');

    } catch (error) {
        console.error('❌ Error seeding database:', error.message);
        console.error(error.stack);
    } finally {
        await mongoose.connection.close();
        console.log('\n🔌 Database connection closed');
        process.exit();
    }
};

seedDatabase();
