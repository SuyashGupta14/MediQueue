import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { checkSubscriptionLimits } from '../middlewares/checkSubscriptionLimits.js';
import {
    inviteDoctor,
    addReceptionist,
    getTeamMembers,
    updateMemberStatus,
    deleteMember
} from '../controllers/team/teamController.js';
import { getClinicQueueOverview, getClinicTokenRecords } from '../controllers/queue/clinicQueueController.js';

const router = express.Router();

// All routes require authentication
router.use(verifyToken);

// Get all team members
router.get('/members', getTeamMembers);

// Get clinic queue overview (for clinic owner dashboard - today only)
router.get('/queue-overview', getClinicQueueOverview);

// Get clinic token records (date-wise, any date, optional doctor filter)
router.get('/records', getClinicTokenRecords);

// Invite a doctor (with subscription limit check)
router.post('/invite-doctor', checkSubscriptionLimits('doctor'), inviteDoctor);

// Add a receptionist (with subscription limit check)
router.post('/add-receptionist', checkSubscriptionLimits('receptionist'), addReceptionist);

// Update team member status
router.put('/:userId/status', updateMemberStatus);

// Delete team member
router.delete('/:userId', deleteMember);

export default router;

