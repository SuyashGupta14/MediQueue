import User from '../../models/userModel.js';
import Clinic from '../../models/clinicModel.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendInvitationEmail } from '../../services/email/emailService.js';

/**
 * Generate a random temporary password
 */
const generateTempPassword = () => {
    return crypto.randomBytes(4).toString('hex'); // 8 character password
};

/**
 * Invite a Doctor to the clinic
 * POST /api/team/invite-doctor
 * 
 * Body: { name, email, phone, specialty }
 */
export const inviteDoctor = async (req, res) => {
    try {
        const { name, email, phone, specialty } = req.body;
        const clinic = req.clinic; // Attached by checkSubscriptionLimits middleware
        const ownerId = req.user.id;

        // Validation
        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: 'Name and email are required'
            });
        }

        // Check if email already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'A user with this email already exists'
            });
        }

        // Generate temp password
        const tempPassword = generateTempPassword();
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(tempPassword, salt);

        // Create doctor user
        const doctor = new User({
            username: name,
            email,
            password: hashedPassword,
            phone,
            specialty,
            role: 'DOCTOR',
            clinicId: clinic._id,
            createdBy: ownerId,
            isFirstLogin: true,
            status: 'PENDING', // Will be ACTIVE after first login password change
            isVerified: true // No email verification for invited users
        });

        await doctor.save();

        // Increment clinic doctor count
        clinic.usage.doctorsCount += 1;
        await clinic.save();

        // Send invitation email
        const emailResult = await sendInvitationEmail({
            to: email,
            name,
            role: 'Doctor',
            clinicName: clinic.name,
            tempPassword,
            loginUrl: process.env.FRONTEND_URL || 'http://localhost:5173'
        });

        if (!emailResult.success) {
            console.warn('Failed to send invitation email:', emailResult.error);
        }

        res.status(201).json({
            success: true,
            message: 'Doctor invited successfully',
            data: {
                doctor: {
                    id: doctor._id,
                    name: doctor.username,
                    email: doctor.email,
                    status: doctor.status
                },
                tempPassword, // Show in response for development
                emailSent: emailResult.success
            }
        });

    } catch (error) {
        console.error('Invite doctor error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to invite doctor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Add a Receptionist to the clinic
 * POST /api/team/add-receptionist
 * 
 * Body: { name, email, phone, assignedDoctorIds }
 */
export const addReceptionist = async (req, res) => {
    try {
        const { name, email, phone, assignedDoctorIds } = req.body;
        const clinic = req.clinic;
        const ownerId = req.user.id;

        // Validation
        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: 'Name and email are required'
            });
        }

        // Check if email already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'A user with this email already exists'
            });
        }

        // Validate assigned doctors belong to this clinic
        if (assignedDoctorIds && assignedDoctorIds.length > 0) {
            const validDoctors = await User.find({
                _id: { $in: assignedDoctorIds },
                clinicId: clinic._id,
                role: 'DOCTOR'
            });

            if (validDoctors.length !== assignedDoctorIds.length) {
                return res.status(400).json({
                    success: false,
                    message: 'Some assigned doctors are invalid or do not belong to this clinic'
                });
            }
        }

        // Generate temp password
        const tempPassword = generateTempPassword();
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(tempPassword, salt);

        // Create receptionist user
        const receptionist = new User({
            username: name,
            email,
            password: hashedPassword,
            phone,
            role: 'RECEPTIONIST',
            clinicId: clinic._id,
            createdBy: ownerId,
            assignedDoctors: assignedDoctorIds || [],
            isFirstLogin: true,
            status: 'PENDING',
            isVerified: true
        });

        await receptionist.save();

        // Increment clinic receptionist count
        clinic.usage.receptionistsCount += 1;
        await clinic.save();

        // Send invitation email
        const emailResult = await sendInvitationEmail({
            to: email,
            name,
            role: 'Receptionist',
            clinicName: clinic.name,
            tempPassword,
            loginUrl: process.env.FRONTEND_URL || 'http://localhost:5173'
        });

        res.status(201).json({
            success: true,
            message: 'Receptionist added successfully',
            data: {
                receptionist: {
                    id: receptionist._id,
                    name: receptionist.username,
                    email: receptionist.email,
                    assignedDoctors: receptionist.assignedDoctors,
                    status: receptionist.status
                },
                tempPassword,
                emailSent: emailResult.success
            }
        });

    } catch (error) {
        console.error('Add receptionist error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to add receptionist',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get all team members for the clinic
 * GET /api/team/members
 */
export const getTeamMembers = async (req, res) => {
    try {
        const userId = req.user.id;

        // Find clinic where user is owner
        const clinic = await Clinic.findOne({ owner: userId });
        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Get all team members for this clinic
        const members = await User.find({
            clinicId: clinic._id,
            _id: { $ne: userId } // Exclude the owner
        })
            .select('-password -verifyToken -forgotPasswordToken')
            .populate('assignedDoctors', 'username email')
            .sort({ role: 1, createdAt: -1 });

        // Group by role
        const doctors = members.filter(m => m.role === 'DOCTOR');
        const receptionists = members.filter(m => m.role === 'RECEPTIONIST');

        res.json({
            success: true,
            data: {
                doctors,
                receptionists,
                counts: {
                    doctors: doctors.length,
                    receptionists: receptionists.length
                },
                limits: clinic.subscription.limits,
                usage: clinic.usage
            }
        });

    } catch (error) {
        console.error('Get team members error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch team members'
        });
    }
};

/**
 * Update team member status (activate/deactivate)
 * PUT /api/team/:userId/status
 */
export const updateMemberStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const { status } = req.body;
        const ownerId = req.user.id;

        if (!['ACTIVE', 'INACTIVE'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be ACTIVE or INACTIVE'
            });
        }

        // Find clinic
        const clinic = await Clinic.findOne({ owner: ownerId });
        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Find and update user
        const user = await User.findOne({
            _id: userId,
            clinicId: clinic._id
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Team member not found'
            });
        }

        user.status = status;
        await user.save();

        res.json({
            success: true,
            message: `Team member ${status === 'ACTIVE' ? 'activated' : 'deactivated'} successfully`,
            data: {
                id: user._id,
                name: user.username,
                status: user.status
            }
        });

    } catch (error) {
        console.error('Update member status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update team member status'
        });
    }
};

/**
 * Delete team member permanently
 * DELETE /api/team/:userId
 */
export const deleteMember = async (req, res) => {
    try {
        const { userId } = req.params;
        const ownerId = req.user.id;

        // Find clinic
        const clinic = await Clinic.findOne({ owner: ownerId });
        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Find user
        const user = await User.findOne({
            _id: userId,
            clinicId: clinic._id
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Team member not found'
            });
        }

        // Decrement usage count
        if (user.role === 'DOCTOR') {
            clinic.usage.doctorsCount = Math.max(0, clinic.usage.doctorsCount - 1);
        } else if (user.role === 'RECEPTIONIST') {
            clinic.usage.receptionistsCount = Math.max(0, clinic.usage.receptionistsCount - 1);
        }
        await clinic.save();

        // Delete user
        await User.findByIdAndDelete(userId);

        res.json({
            success: true,
            message: 'Team member removed successfully'
        });

    } catch (error) {
        console.error('Delete member error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to remove team member'
        });
    }
};

