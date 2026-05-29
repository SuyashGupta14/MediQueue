// backend/src/seeds/seedAnalytics.js

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/dbConfig.js';
import User from '../models/userModel.js';
import Clinic from '../models/clinicModel.js';
import Token, { TOKEN_STATUS } from '../models/tokenModel.js';
import Review from '../models/reviewModel.js';
import { ROLES } from '../utils/roles.js';

dotenv.config();

// Allow targeting a different clinic via env vars
const TARGET_CLINIC_SLUG = process.env.CLINIC_SLUG || 'city-clinic';
const TARGET_OWNER_EMAIL = process.env.CLINIC_OWNER_EMAIL || null;

const NAMES = [
    'Emma Watson', 'Liam Neeson', 'Olivia Wilde', 'Noah Centineo', 'Sophia Loren',
    'Jackson Pollock', 'Isabella Rossellini', 'Lucas Hedges', 'Mia Farrow', 'Ethan Hawke',
    'Charlotte Gainsbourg', 'Oliver Stone', 'Amelia Earhart', 'Elijah Wood', 'Harper Lee',
    'James Dean', 'Evelyn Waugh', 'Benjamin Franklin', 'Abigail Adams', 'Alexander Hamilton'
];

const CANCEL_REASONS = [
    'Patient did not show up',
    'Emergency conflict',
    'Patient requested reschedule',
    'Wait time was too long',
    'Duplicate booking error'
];

const REVIEWS = [
    { rating: 5, text: 'Excellent doctor and very helpful receptionist. Highly recommended!' },
    { rating: 5, text: 'Wait time was minimal today. Dr. Smith is very thorough and patient.' },
    { rating: 4, text: 'Great consultation. The clinic was clean and organized.' },
    { rating: 4, text: 'Friendly staff and good doctors. The queue moved pretty fast.' },
    { rating: 5, text: 'Amazing service! The digital token system makes tracking so easy.' },
    { rating: 3, text: 'Consultation was good, but had to wait for about 45 minutes.' },
    { rating: 4, text: 'Experienced doctors. Clean facilities.' },
    { rating: 2, text: 'The queue status updates were delayed. Doctor was okay.' },
    { rating: 5, text: 'Excellent! Very systematic process.' },
    { rating: 4, text: 'Good experience overall. Recommended.' }
];

const seedAnalytics = async () => {
    try {
        console.log('🔌 Connecting to database...');
        await connectDB();

        // 1. Find the target clinic (supports override via CLINIC_SLUG or CLINIC_OWNER_EMAIL)
        let clinic = await Clinic.findOne({ slug: TARGET_CLINIC_SLUG });
        if (!clinic && TARGET_OWNER_EMAIL) {
            // Try to locate clinic by owner email fallback
            const ownerCandidate = await User.findOne({ email: TARGET_OWNER_EMAIL, isClinicOwner: true });
            if (ownerCandidate && ownerCandidate.clinicId) {
                clinic = await Clinic.findById(ownerCandidate.clinicId);
            }
        }

        if (!clinic) {
            console.error(
                `❌ Could not find clinic with slug "${TARGET_CLINIC_SLUG}"${TARGET_OWNER_EMAIL ? ` or owner email ${TARGET_OWNER_EMAIL}` : ''}. Please run the main seed script (npm run seed) first or set CLINIC_SLUG/CLINIC_OWNER_EMAIL.`
            );
            process.exit(1);
        }

        console.log(`🏥 Found clinic: ${clinic.name} (${clinic._id})`);

        // Log clinic owner info when available
        let clinicOwner = null;
        if (clinic.owner) {
            clinicOwner = await User.findById(clinic.owner);
            if (clinicOwner) {
                console.log(`👤 Clinic owner: ${clinicOwner.username} (${clinicOwner.email})`);
            }
        }

        // 2. Find Doctors and Receptionists
        const doctors = await User.find({ clinicId: clinic._id, role: ROLES.DOCTOR });
        const receptionist = await User.findOne({ clinicId: clinic._id, role: ROLES.RECEPTIONIST });

        if (doctors.length === 0 || !receptionist) {
            console.error('❌ Missing active doctors or receptionist. Please seed users first.');
            process.exit(1);
        }
        console.log(`👨‍⚕️ Found ${doctors.length} doctors.`);
        console.log(`👩‍💼 Found receptionist: ${receptionist.username}`);

        // 3. Clear existing tokens and reviews to avoid duplicate unique indexes
        console.log('🗑️  Clearing existing tokens and reviews...');
        await Token.deleteMany({ clinicId: clinic._id });
        await Review.deleteMany({ clinicId: clinic._id });
        console.log('✅ Existing tokens and reviews cleared.\n');

        // 4. Generate historical data for the last 30 days
        console.log('📊 Generating historical data for the past 30 days...');
        
        const now = new Date();
        const tokensToInsert = [];
        const reviewsToInsert = [];

        // Loop over the last 30 days (from 30 days ago to today)
        for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
            const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOffset);
            
            // Set date to matching morning
            const dayString = currentDate.toISOString().split('T')[0];
            console.log(`  📅 Seeding day: ${dayString}...`);

            // For each doctor
            for (const doc of doctors) {
                // Decide how many appointments on this day (e.g. 4 to 12)
                // Weekends have fewer appointments (Saturday: half, Sunday: closed or very few)
                const dayOfWeek = currentDate.getDay();
                let appointmentsCount = Math.floor(Math.random() * 8) + 5; // 5-12
                if (dayOfWeek === 0) { // Sunday
                    appointmentsCount = Math.floor(Math.random() * 3); // 0-2
                } else if (dayOfWeek === 6) { // Saturday
                    appointmentsCount = Math.floor(Math.random() * 5) + 2; // 2-6
                }

                if (appointmentsCount === 0) continue;

                let tokenCounter = 1;

                for (let i = 0; i < appointmentsCount; i++) {
                    const statusRoll = Math.random();
                    let status = TOKEN_STATUS.COMPLETED;
                    
                    // On today (dayOffset === 0), let some tokens be WAITING or IN_PROGRESS
                    if (dayOffset === 0) {
                        if (statusRoll < 0.3) status = TOKEN_STATUS.WAITING;
                        else if (statusRoll < 0.4) status = TOKEN_STATUS.IN_PROGRESS;
                        else if (statusRoll < 0.9) status = TOKEN_STATUS.COMPLETED;
                        else status = TOKEN_STATUS.CANCELLED;
                    } else {
                        // Historically, mostly completed, some cancelled
                        if (statusRoll < 0.88) status = TOKEN_STATUS.COMPLETED;
                        else status = TOKEN_STATUS.CANCELLED;
                    }

                    const source = Math.random() < 0.35 ? 'ONLINE_BOOKING' : 'WALK_IN';
                    const isEmergency = Math.random() < 0.05; // 5% emergency rate

                    // Pick random patient info
                    const patientIndex = Math.floor(Math.random() * NAMES.length);
                    const patientName = NAMES[patientIndex];
                    const patientPhone = `+91 98765 ${String(10000 + Math.floor(Math.random() * 90000))}`;
                    const patientEmail = `${patientName.toLowerCase().replace(' ', '.')}@example.com`;

                    // Generate timestamps
                    // Clinic hours: 9 AM (09:00) to 6 PM (18:00)
                    // Spread appointments throughout the day
                    const hour = 9 + Math.floor((i / appointmentsCount) * 8) + (Math.random() < 0.5 ? 0 : 1);
                    const minute = Math.floor(Math.random() * 60);
                    
                    const createdAt = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), hour, minute);
                    
                    let actualStartTime = null;
                    let actualEndTime = null;
                    let waitTimeMinutes = 0;
                    let serviceTimeMinutes = 0;

                    if (status === TOKEN_STATUS.COMPLETED) {
                        // Wait time: 5 to 45 mins
                        waitTimeMinutes = Math.floor(Math.random() * 40) + 5;
                        // Service/Consultation time: 8 to 22 mins (Dr. Smith/Dr. Jones)
                        serviceTimeMinutes = doc.averageConsultationMinutes 
                            ? doc.averageConsultationMinutes + Math.floor(Math.random() * 7) - 3
                            : Math.floor(Math.random() * 15) + 8;
                        
                        // Ensure at least 5 mins service time
                        serviceTimeMinutes = Math.max(5, serviceTimeMinutes);

                        actualStartTime = new Date(createdAt.getTime() + waitTimeMinutes * 60000);
                        actualEndTime = new Date(actualStartTime.getTime() + serviceTimeMinutes * 60000);
                    }

                    const cancelReason = status === TOKEN_STATUS.CANCELLED 
                        ? CANCEL_REASONS[Math.floor(Math.random() * CANCEL_REASONS.length)] 
                        : null;

                    const trackingSlug = `tok_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;

                    const tokenDoc = {
                        _id: new mongoose.Types.ObjectId(),
                        doctorId: doc._id,
                        patientId: null, // walk-in format mostly for simplicity, uses patientInfo
                        clinicId: clinic._id,
                        patientInfo: {
                            name: patientName,
                            phone: patientPhone,
                            email: patientEmail
                        },
                        trackingSlug,
                        trackingLink: `http://localhost:5173/track/${trackingSlug}`,
                        queuePosition: tokenCounter,
                        createdBy: receptionist._id,
                        tokenNumber: tokenCounter,
                        tokenDate: new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate()),
                        status,
                        actualStartTime,
                        actualEndTime,
                        expectedWaitMinutes: waitTimeMinutes,
                        expectedStartTime: actualStartTime,
                        cancelReason,
                        isEmergency,
                        source,
                        createdAt,
                        updatedAt: actualEndTime || createdAt
                    };

                    tokensToInsert.push(tokenDoc);
                    tokenCounter++;

                    // Create a review for completed tokens (35% review rate)
                    if (status === TOKEN_STATUS.COMPLETED && Math.random() < 0.35) {
                        const reviewChoice = REVIEWS[Math.floor(Math.random() * REVIEWS.length)];
                        
                        reviewsToInsert.push({
                            clinicId: clinic._id,
                            tokenId: tokenDoc._id,
                            trackingSlug,
                            rating: reviewChoice.rating,
                            reviewText: Math.random() < 0.8 ? reviewChoice.text : null,
                            patientName,
                            createdAt: new Date(actualEndTime.getTime() + Math.floor(Math.random() * 120) * 60000), // reviewed within 2 hours of visit
                            updatedAt: new Date(actualEndTime.getTime() + Math.floor(Math.random() * 120) * 60000)
                        });
                    }
                }
            }
        }

        // Insert into DB
        console.log(`💾 Saving ${tokensToInsert.length} tokens to database...`);
        await Token.insertMany(tokensToInsert);
        console.log(`💾 Saving ${reviewsToInsert.length} reviews to database...`);
        await Review.insertMany(reviewsToInsert);

        // Update Clinic usage cache count
        const totalActiveTokensThisMonth = tokensToInsert.filter(t => {
            const tDate = new Date(t.createdAt);
            return tDate.getMonth() === now.getMonth() && tDate.getFullYear() === now.getFullYear();
        }).length;
        
        await Clinic.findByIdAndUpdate(clinic._id, {
            'usage.tokensThisMonth': totalActiveTokensThisMonth
        });

        console.log('\n🌟 Seeding Completed Successfully! 🌟');
        console.log(`   Total tokens created: ${tokensToInsert.length}`);
        console.log(`   Total reviews created: ${reviewsToInsert.length}`);
        console.log(`   Clinic monthly usage set to: ${totalActiveTokensThisMonth}`);

    } catch (error) {
        console.error('❌ Error seeding analytics database:', error.message);
        console.error(error.stack);
    } finally {
        await mongoose.connection.close();
        console.log('🔌 Database connection closed.');
        process.exit();
    }
};

seedAnalytics();
