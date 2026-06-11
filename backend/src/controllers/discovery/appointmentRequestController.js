import mongoose from 'mongoose';
import AppointmentRequest, { APPOINTMENT_STATUS } from '../../models/appointmentRequestModel.js';
import Clinic from '../../models/clinicModel.js';
import Token, { TOKEN_STATUS } from '../../models/tokenModel.js';
import User from '../../models/userModel.js';
import crypto from 'crypto';
import { getIO, notifyPatient, broadcastTokenCreated, broadcastMetricsUpdate } from '../../services/socket/socketService.js';
import { sendTrackingLinkEmail } from '../../services/email/emailService.js';
import { recalculateExpectedTimesForWaitingTokens } from '../../utils/queueTimeCalculator.js';
import { updateDoctorQueueCache } from '../../services/cache/queueCacheService.js';

// Valid statuses for query filtering
const VALID_STATUSES = Object.values(APPOINTMENT_STATUS);

// Helper: format Date to local YYYY-MM-DD string (avoids toISOString UTC shift)
const toLocalDateStr = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// Helper: safe socket notification that never throws
const safeNotifyPatient = (patientId, event, data) => {
    try {
        notifyPatient(patientId, event, data);
    } catch (err) {
        console.error('Socket notification error:', err.message);
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// PATIENT ROUTES
// ─────────────────────────────────────────────────────────────────────────────

export const createRequest = async (req, res) => {
    try {
        const { clinicId, doctorId, preferredDate, slot, reason } = req.body;
        const patientId = req.user.id;

        // 1. Validation
        if (!clinicId || !preferredDate || !slot || !slot.label) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }

        const clinic = await Clinic.findById(clinicId);
        if (!clinic) return res.status(404).json({ success: false, message: 'Clinic not found' });

        if (!clinic.bookingSettings?.acceptOnlineBookings) {
            return res.status(400).json({ success: false, message: 'This clinic does not accept online bookings' });
        }

        // Validate date (today or tomorrow)
        const today = new Date();
        const todayStr = toLocalDateStr(today);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = toLocalDateStr(tomorrow);

        // preferredDate comes as "YYYY-MM-DD" string from frontend
        if (preferredDate !== todayStr && preferredDate !== tomorrowStr) {
            return res.status(400).json({ success: false, message: 'Appointments can only be booked for today or tomorrow' });
        }

        // Build a proper local-midnight date object for DB storage
        const [year, month, day] = preferredDate.split('-').map(Number);
        const dateObj = new Date(year, month - 1, day, 0, 0, 0, 0);

        // Validate slot capacity
        const slotConfig = clinic.bookingSettings.slots.find(s => s.label === slot.label);
        if (!slotConfig) {
            return res.status(400).json({ success: false, message: 'Invalid slot label' });
        }

        // Reject past slots for today
        if (preferredDate === todayStr && slotConfig.end) {
            const now = new Date();
            const [endH, endM] = slotConfig.end.split(':').map(Number);
            const slotEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endH, endM, 0);
            if (now >= slotEnd) {
                return res.status(400).json({ success: false, message: `The ${slot.label} slot has already ended for today` });
            }
        }

        const capacityQuery = {
            clinicId,
            preferredDate: dateObj,
            'slot.label': slot.label,
            status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.APPROVED, APPOINTMENT_STATUS.READY, APPOINTMENT_STATUS.CONVERTED] }
        };

        const currentBookings = await AppointmentRequest.countDocuments(capacityQuery);

        if (currentBookings >= clinic.bookingSettings.maxBookingsPerSlot) {
            return res.status(400).json({ success: false, message: 'This slot is fully booked' });
        }

        // 2. Patient info snapshot
        const patient = await User.findById(patientId);

        // 3. Create request
        const request = new AppointmentRequest({
            clinicId,
            patientId,
            doctorId: doctorId || null,
            preferredDate: dateObj,
            slot: { label: slotConfig.label, start: slotConfig.start, end: slotConfig.end },
            reason,
            patientInfo: {
                name: patient.username,
                phone: patient.phone,
                email: patient.email
            },
            status: APPOINTMENT_STATUS.PENDING
        });

        await request.save();

        // Re-count after save to handle race condition (two patients booking simultaneously)
        const finalCount = await AppointmentRequest.countDocuments(capacityQuery);
        if (finalCount > clinic.bookingSettings.maxBookingsPerSlot) {
            await AppointmentRequest.deleteOne({ _id: request._id });
            return res.status(400).json({ success: false, message: 'This slot is fully booked' });
        }

        // 4. Notify clinic real-time
        try {
            getIO().to(`clinic:${clinicId}`).emit('appointment:newRequest', {
                type: 'NEW_APPOINTMENT_REQUEST',
                data: request
            });
        } catch (err) {
            console.error('Socket broadcast error:', err);
        }

        res.status(201).json({ success: true, message: 'Appointment requested successfully', data: request });
    } catch (error) {
        console.error('Create request error:', error);
        res.status(500).json({ success: false, message: 'Failed to create appointment request' });
    }
};

export const markReady = async (req, res) => {
    try {
        const { id } = req.params;
        const patientId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid request ID' });
        }

        const request = await AppointmentRequest.findOne({ _id: id, patientId });
        if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

        if (request.status !== APPOINTMENT_STATUS.APPROVED) {
            return res.status(400).json({ success: false, message: 'Request is not in APPROVED state' });
        }

        // Check expiry (slot end time) — use local date to avoid UTC timezone shift
        const now = new Date();
        const requestDateStr = toLocalDateStr(request.preferredDate);
        const endDateTime = new Date(`${requestDateStr}T${request.slot.end}:00`);

        if (now > endDateTime) {
            request.status = APPOINTMENT_STATUS.EXPIRED;
            await request.save();
            return res.status(400).json({ success: false, message: 'Slot has expired. You cannot mark ready.' });
        }

        request.status = APPOINTMENT_STATUS.READY;
        request.readyAt = new Date();
        await request.save();

        // Notify clinic
        try {
            getIO().to(`clinic:${request.clinicId}`).emit('appointment:patientReady', {
                type: 'PATIENT_READY',
                data: request
            });
        } catch (err) {}

        res.status(200).json({ success: true, message: 'Marked as ready! Clinic notified.', data: request });
    } catch (error) {
        console.error('Mark ready error:', error);
        res.status(500).json({ success: false, message: 'Failed to mark ready' });
    }
};

export const cancelRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const patientId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid request ID' });
        }

        const request = await AppointmentRequest.findOne({ _id: id, patientId });
        if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

        if (![APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.APPROVED].includes(request.status)) {
            return res.status(400).json({ success: false, message: 'Cannot cancel request at this stage' });
        }

        request.status = APPOINTMENT_STATUS.CANCELLED;
        await request.save();

        // Notify clinic
        try {
            getIO().to(`clinic:${request.clinicId}`).emit('appointment:cancelled', {
                type: 'APPOINTMENT_CANCELLED',
                data: request
            });
        } catch (err) {}

        res.status(200).json({ success: true, message: 'Request cancelled', data: request });
    } catch (error) {
        console.error('Cancel request error:', error);
        res.status(500).json({ success: false, message: 'Failed to cancel request' });
    }
};

export const getMyRequests = async (req, res) => {
    try {
        const requests = await AppointmentRequest.find({ patientId: req.user.id })
            .populate('clinicId', 'name address.city contact')
            .populate('doctorId', 'username')
            .populate('tokenId', 'tokenNumber trackingSlug trackingLink status')
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, data: requests });
    } catch (error) {
        console.error('Get my requests error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch requests' });
    }
};


// ─────────────────────────────────────────────────────────────────────────────
// RECEPTIONIST ROUTES
// ─────────────────────────────────────────────────────────────────────────────

export const getClinicRequests = async (req, res) => {
    try {
        const { status, date, page = 1, limit = 50 } = req.query;
        const query = { clinicId: req.user.clinicId };

        // Validate status against enum
        if (status) {
            if (!VALID_STATUSES.includes(status)) {
                return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
            }
            query.status = status;
        }

        // Optional date filter — defaults to today if not provided
        if (date) {
            const filterDate = new Date(date);
            filterDate.setHours(0, 0, 0, 0);
            query.preferredDate = filterDate;
        }

        const safePage  = Math.max(1, parseInt(page) || 1);
        const safeLimit = Math.min(100, Math.max(1, parseInt(limit) || 50));
        const skip = (safePage - 1) * safeLimit;

        const [requests, total] = await Promise.all([
            AppointmentRequest.find(query)
                .populate('doctorId', 'username')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(safeLimit),
            AppointmentRequest.countDocuments(query)
        ]);

        res.status(200).json({
            success: true,
            data: {
                requests,
                pagination: { total, page: safePage, pages: Math.ceil(total / safeLimit) }
            }
        });
    } catch (error) {
        console.error('Get clinic requests error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch requests' });
    }
};

export const approveRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { clinicNotes, doctorId } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid request ID' });
        }

        const request = await AppointmentRequest.findOne({ _id: id, clinicId: req.user.clinicId });
        if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

        if (request.status !== APPOINTMENT_STATUS.PENDING) {
            return res.status(400).json({ success: false, message: 'Request is not PENDING' });
        }

        request.status = APPOINTMENT_STATUS.APPROVED;
        request.clinicNotes = clinicNotes;
        request.respondedBy = req.user.id;
        request.respondedAt = new Date();
        if (doctorId) request.doctorId = doctorId;

        await request.save();

        safeNotifyPatient(request.patientId.toString(), 'appointment:approved', { type: 'APPOINTMENT_APPROVED', data: request });

        res.status(200).json({ success: true, message: 'Request approved', data: request });
    } catch (error) {
        console.error('Approve request error:', error);
        res.status(500).json({ success: false, message: 'Failed to approve request' });
    }
};

export const rejectRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { clinicNotes } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid request ID' });
        }

        const request = await AppointmentRequest.findOne({ _id: id, clinicId: req.user.clinicId });
        if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

        if (request.status !== APPOINTMENT_STATUS.PENDING) {
            return res.status(400).json({ success: false, message: 'Request is not PENDING' });
        }

        request.status = APPOINTMENT_STATUS.REJECTED;
        request.clinicNotes = clinicNotes;
        request.respondedBy = req.user.id;
        request.respondedAt = new Date();
        await request.save();

        safeNotifyPatient(request.patientId.toString(), 'appointment:rejected', { type: 'APPOINTMENT_REJECTED', data: request });

        res.status(200).json({ success: true, message: 'Request rejected', data: request });
    } catch (error) {
        console.error('Reject request error:', error);
        res.status(500).json({ success: false, message: 'Failed to reject request' });
    }
};

export const createTokenFromRequest = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        const { id } = req.params;
        const { doctorId } = req.body; // Can specify doctor if not specified earlier

        const request = await AppointmentRequest.findOne({ _id: id, clinicId: req.user.clinicId }).session(session);
        if (!request) {
            await session.abortTransaction();
            return res.status(404).json({ success: false, message: 'Request not found' });
        }

        if (request.status !== APPOINTMENT_STATUS.READY) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: 'Request must be READY to create token' });
        }

        const targetDoctorId = doctorId || request.doctorId;
        if (!targetDoctorId) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: 'Doctor ID is required' });
        }

        const doctor = await User.findById(targetDoctorId).session(session);

        const tokenDate = new Date();
        tokenDate.setHours(0,0,0,0);

        const lastToken = await Token.findOne({
            doctorId: targetDoctorId,
            tokenDate: tokenDate,
        }).sort({ tokenNumber: -1 }).session(session);

        const nextTokenNumber = (lastToken?.tokenNumber || 0) + 1;
        const trackingSlug = crypto.randomBytes(8).toString('hex');

        const newToken = new Token({
            doctorId: targetDoctorId,
            patientId: request.patientId,
            clinicId: request.clinicId,
            createdBy: req.user.id,
            patientInfo: request.patientInfo,
            tokenNumber: nextTokenNumber,
            tokenDate: tokenDate,
            status: TOKEN_STATUS.WAITING,
            isEmergency: false,
            trackingSlug: trackingSlug,
            trackingLink: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/track/${trackingSlug}`,
            source: 'ONLINE_BOOKING',
            appointmentRequestId: request._id
        });

        await newToken.save({ session });

        request.status = APPOINTMENT_STATUS.CONVERTED;
        request.tokenId = newToken._id;
        await request.save({ session });

        await recalculateExpectedTimesForWaitingTokens(
            targetDoctorId,
            tokenDate,
            doctor?.averageConsultationMinutes || 15,
            session
        );

        await session.commitTransaction();

        // Update active queue cache in Redis asynchronously
        updateDoctorQueueCache(targetDoctorId, tokenDate).catch(err => {
            console.error('[Redis Cache] Failed to update queue cache on online booking conversion:', err);
        });

        // Broadcasts
        try {
            const tokenData = {
                tokenId: newToken._id,
                tokenNumber: newToken.tokenNumber,
                patientName: newToken.patientInfo.name,
                patientPhone: newToken.patientInfo.phone,
                status: newToken.status,
                isEmergency: newToken.isEmergency,
                tokenDate: newToken.tokenDate,
                trackingSlug: newToken.trackingSlug,
                trackingLink: newToken.trackingLink,
                createdAt: newToken.createdAt,
            };
            broadcastTokenCreated(request.clinicId, targetDoctorId, tokenData);

            const todayTokens = await Token.countDocuments({
                clinicId: request.clinicId,
                tokenDate: tokenDate,
            });
            broadcastMetricsUpdate(request.clinicId, { totalTokensToday: todayTokens, event: "TOKEN_CREATED" });

            safeNotifyPatient(request.patientId.toString(), 'appointment:converted', { type: 'APPOINTMENT_CONVERTED', data: request, token: tokenData });
        } catch (err) {}

        // Send email if patient has email
        if (request.patientInfo.email) {
            const clinic = await Clinic.findById(request.clinicId);
            sendTrackingLinkEmail({
                to: request.patientInfo.email,
                patientName: request.patientInfo.name,
                tokenNumber: newToken.tokenNumber,
                trackingLink: newToken.trackingLink,
                clinicName: clinic?.name || 'Clinic',
                doctorName: doctor?.username || 'Doctor'
            }).catch(err => console.error('Tracking email error:', err));
        }

        res.status(201).json({ success: true, message: 'Token created successfully', data: newToken });
    } catch (error) {
        await session.abortTransaction();
        console.error('Create token from request error:', error);
        res.status(500).json({ success: false, message: 'Failed to create token from request' });
    } finally {
        await session.endSession();
    }
};
