import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDB } from '../config/dbConfig.js';
import User from '../models/userModel.js';
import { ROLES } from '../utils/roles.js';

dotenv.config();

const sampleUsers = [
    // Admin users
    {
        username: 'admin_john',
        email: 'admin@mediqueue.com',
        password: 'admin123',
        role: ROLES.ADMIN
    },
    // Receptionist users
    {
        username: 'receptionist_sarah',
        email: 'receptionist1@mediqueue.com',
        password: 'receptionist123',
        role: ROLES.RECEPTIONIST
    },
    {
        username: 'receptionist_mike',
        email: 'receptionist2@mediqueue.com',
        password: 'receptionist123',
        role: ROLES.RECEPTIONIST
    },
    // Doctor users
    {
        username: 'doctor_smith',
        email: 'dr.smith@mediqueue.com',
        password: 'doctor123',
        role: ROLES.DOCTOR
    },
    {
        username: 'doctor_jones',
        email: 'dr.jones@mediqueue.com',
        password: 'doctor123',
        role: ROLES.DOCTOR
    },
    {
        username: 'doctor_wilson',
        email: 'dr.wilson@mediqueue.com',
        password: 'doctor123',
        role: ROLES.DOCTOR
    },
    // Patient users
    {
        username: 'patient_alice',
        email: 'alice@mediqueue.com',
        password: 'patient123',
        role: ROLES.PATIENT
    },
    {
        username: 'patient_bob',
        email: 'bob@mediqueue.com',
        password: 'patient123',
        role: ROLES.PATIENT
    },
    {
        username: 'patient_carol',
        email: 'carol@mediqueue.com',
        password: 'patient123',
        role: ROLES.PATIENT
    },
    {
        username: 'patient_david',
        email: 'david@mediqueue.com',
        password: 'patient123',
        role: ROLES.PATIENT
    }
];

const seedDatabase = async () => {
    try {
        await connectDB();
        console.log('Connected to MongoDB');

        // Clear existing users
        await User.deleteMany({});
        console.log('Cleared existing users');

        // Hash passwords and create users
        const hashedUsers = await Promise.all(
            sampleUsers.map(async (user) => {
                const salt = await bcryptjs.genSalt(10);
                const hashedPassword = await bcryptjs.hash(user.password, salt);
                return {
                    ...user,
                    password: hashedPassword,
                    isVerified: true // Mark as verified for testing
                };
            })
        );

        // Insert users
        const createdUsers = await User.insertMany(hashedUsers);
        console.log(`\n✅ Successfully created ${createdUsers.length} users:\n`);

        // Display created users
        createdUsers.forEach((user) => {
            console.log(`${user.role.padEnd(12)} | ${user.username.padEnd(20)} | ${user.email}`);
        });

        console.log('\n📝 Sample Credentials for Testing:');
        console.log('=====================================');
        sampleUsers.forEach((user) => {
            console.log(`\nRole: ${user.role}`);
            console.log(`  Email: ${user.email}`);
            console.log(`  Password: ${user.password}`);
        });

        console.log('\n✅ Database seeding completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
};

seedDatabase();
