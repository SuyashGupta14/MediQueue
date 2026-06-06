import User from '../../models/userModel.js';
import Clinic from '../../models/clinicModel.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendVerificationEmail } from '../../services/email/emailService.js';
import { validatePasswordStrength } from '../../utils/passwordValidator.js';
import { geocodeAddress } from '../../services/geocodingService.js';
/**
 * Clinic Owner Signup
 * Creates both a clinic and the owner user in one transaction
 * POST /api/auth/clinic/signup
 */
export const clinicSignup = async (req, res) => {
    try {
        const {
            // Owner details
            ownerName,
            email,
            password,
            phone,
            // Clinic details
            clinicName,
            clinicPhone,
            clinicEmail,
            address,
            latitude,
            longitude
        } = req.body;

        // Validation
        if (!ownerName || !email || !password || !clinicName) {
            return res.status(400).json({
                success: false,
                message: 'Please provide owner name, email, password, and clinic name'
            });
        }
        //Password Strength validation 
        const { isValid, errors } = validatePasswordStrength(password);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: `Weak password: ${errors.join(', ')}`
            });
        }

        // Latitude and Longitude validation (optional, but if provided, both must be valid)
        let coordinates = null;
        if ((latitude !== undefined && latitude !== null) || (longitude !== undefined && longitude !== null)) {
            if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
                return res.status(400).json({
                    success: false,
                    message: 'Both latitude and longitude must be provided together'
                });
            }
            const lat = Number(latitude);
            const lng = Number(longitude);
            if (isNaN(lat) || lat < -90 || lat > 90) {
                return res.status(400).json({
                    success: false,
                    message: 'Latitude must be a valid number between -90 and 90'
                });
            }
            if (isNaN(lng) || lng < -180 || lng > 180) {
                return res.status(400).json({
                    success: false,
                    message: 'Longitude must be a valid number between -180 and 180'
                });
            }
            coordinates = [lng, lat];
        }

        // Resolve coordinates from address if not explicitly provided
        if (!coordinates) {
            coordinates = await geocodeAddress(address);
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'Email already registered'
            });
        }

        // Check if clinic name already exists
        const existingClinic = await Clinic.findOne({
            slug: clinicName.toLowerCase().replace(/\s+/g, '-')
        });
        if (existingClinic) {
            return res.status(400).json({
                success: false,
                message: 'A clinic with this name already exists'
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Generate email verification token
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        // Create owner user first (without clinicId)
        const owner = new User({
            username: ownerName,
            email,
            password: hashedPassword,
            phone: phone || clinicPhone,
            role: 'CLINIC_OWNER', // Clinic owner role
            isClinicOwner: true,
            isFirstLogin: false, // Clinic owners don't need first login redirect
            isVerified: false,
            verifyToken: verificationToken,
            verifyTokenExpiry: verificationTokenExpiry,
            status: 'PENDING' // Until email verified and subscribed
        });

        const savedOwner = await owner.save();

        // Create clinic with owner reference
        const clinic = new Clinic({
            name: clinicName,
            slug: clinicName.toLowerCase().replace(/\s+/g, '-'),
            owner: savedOwner._id,
            contact: {
                phone: clinicPhone || phone,
                email: clinicEmail || email
            },
            address: address || {
                city: 'Not specified',
                state: 'Not specified'
            },
            location: {
                type: 'Point',
                coordinates: coordinates || [0, 0]
            },
            subscription: {
                tier: 'FREE_TRIAL',
                status: 'PENDING', // Until email verified
                startDate: new Date(),
                expiryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14 days trial
            }
        });

        const savedClinic = await clinic.save();

        // Update owner with clinicId
        savedOwner.clinicId = savedClinic._id;
        await savedOwner.save();

        // Send verification email
        const emailResult = await sendVerificationEmail(email, verificationToken, ownerName);
        if (!emailResult.success) {
            console.warn('Failed to send verification email:', emailResult.error);
        }

        res.status(201).json({
            success: true,
            message: 'Clinic registered successfully. Please check your email to verify your account.',
            data: {
                clinic: {
                    id: savedClinic._id,
                    name: savedClinic.name,
                    slug: savedClinic.slug
                },
                owner: {
                    id: savedOwner._id,
                    username: savedOwner.username,
                    email: savedOwner.email
                },
                // For development - remove in production
                verificationToken: process.env.NODE_ENV === 'development' ? verificationToken : undefined
            }
        });

    } catch (error) {
        console.error('Clinic signup error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to register clinic',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Verify Email
 * GET /api/auth/verify/:token
 */
export const verifyEmail = async (req, res) => {
    try {
        const { token } = req.params;

        const user = await User.findOne({
            verifyToken: token,
            verifyTokenExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired verification link'
            });
        }

        // Mark user as verified
        user.isVerified = true;
        user.verifyToken = undefined;
        user.verifyTokenExpiry = undefined;
        user.status = 'ACTIVE';
        await user.save();

        // Also activate the clinic subscription
        if (user.clinicId) {
            await Clinic.findByIdAndUpdate(user.clinicId, {
                'subscription.status': 'ACTIVE'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Email verified successfully. You can now login.'
        });

    } catch (error) {
        console.error('Email verification error:', error);
        res.status(500).json({
            success: false,
            message: 'Verification failed'
        });
    }
};
