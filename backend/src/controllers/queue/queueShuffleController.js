import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import { getIO } from "../../services/socket/socketService.js";

/**
 * Helper to safely notify patients via socket
 */
const safeNotifyPatient = (trackingSlug, event, data) => {
    try {
        const io = getIO();
        io.to(`track:${trackingSlug}`).emit(event, data);
    } catch (err) {
        console.error(`Socket error while notifying patient ${trackingSlug}:`, err.message);
    }
};

/**
 * Helper: Parse date string to start/end of day (local time).
 * Reused by both reorder and reset handlers.
 */
const parseDateRange = (date) => {
    let parsedDate;
    const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
    const match = String(date).match(dateRegex);
    if (match) {
        const year = parseInt(match[1]);
        const month = parseInt(match[2]) - 1;
        const day = parseInt(match[3]);
        parsedDate = new Date(year, month, day);
    } else {
        parsedDate = new Date(date);
    }

    const tokenDateStart = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
    const tokenDateEnd = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate() + 1);

    return { parsedDate, tokenDateStart, tokenDateEnd };
};

/**
 * PATCH /api/receptionist/queue/reorder
 * 
 * Reorders a specific token within the WAITING queue for a given doctor/date.
 * Updates sortOrder for all WAITING tokens to reflect the new sequence.
 * 
 * Body: { tokenId, newPosition, doctorId, date }
 */
export const reorderQueue = async (req, res) => {
    try {
        const { tokenId, newPosition, doctorId, date } = req.body;
        const clinicId = req.user.clinicId;

        // ── Validate required fields ────────────────────────────────────
        if (!tokenId || newPosition === undefined || !doctorId || !date) {
            return res.status(400).json({ success: false, message: "Missing required fields: tokenId, newPosition, doctorId, date" });
        }

        if (!Number.isInteger(newPosition) || newPosition < 1) {
            return res.status(400).json({ success: false, message: "newPosition must be a positive integer" });
        }

        if (!mongoose.Types.ObjectId.isValid(tokenId)) {
            return res.status(400).json({ success: false, message: "Invalid tokenId format" });
        }

        if (!mongoose.Types.ObjectId.isValid(doctorId)) {
            return res.status(400).json({ success: false, message: "Invalid doctorId format" });
        }

        if (!clinicId) {
            return res.status(403).json({ success: false, message: "No clinic associated with your account" });
        }

        // ── Parse date ──────────────────────────────────────────────────
        const { parsedDate, tokenDateStart, tokenDateEnd } = parseDateRange(date);

        if (isNaN(parsedDate.getTime())) {
            return res.status(400).json({ success: false, message: "Invalid date format. Use YYYY-MM-DD" });
        }

        // ── Fetch all WAITING tokens for this doctor, date, and clinic ──
        // Sort by current display order: sortOrder first, then emergency, then creation time
        let waitingTokens = await Token.find({
            clinicId: new mongoose.Types.ObjectId(clinicId),
            doctorId: new mongoose.Types.ObjectId(doctorId),
            tokenDate: { $gte: tokenDateStart, $lt: tokenDateEnd },
            status: TOKEN_STATUS.WAITING
        }).sort({ sortOrder: 1, isEmergency: -1, createdAt: 1 });

        if (waitingTokens.length === 0) {
            return res.status(400).json({ success: false, message: "No waiting tokens found to reorder" });
        }

        // ── Find the target token in the array ──────────────────────────
        const targetIndex = waitingTokens.findIndex(t => t._id.toString() === tokenId);
        
        if (targetIndex === -1) {
            // Check if token exists but is not WAITING
            const tokenExists = await Token.findOne({
                _id: new mongoose.Types.ObjectId(tokenId),
                clinicId: new mongoose.Types.ObjectId(clinicId)
            });
            if (tokenExists) {
                return res.status(400).json({ 
                    success: false, 
                    message: `Cannot reorder token. Current status: ${tokenExists.status}` 
                });
            }
            return res.status(404).json({ success: false, message: "Token not found in this clinic" });
        }

        // ── Reorder the array ───────────────────────────────────────────
        // Clamp newPosition to valid bounds (1-indexed)
        let targetPos = Math.min(newPosition - 1, waitingTokens.length - 1);

        // Remove token from current position and insert at new position
        const [targetToken] = waitingTokens.splice(targetIndex, 1);
        waitingTokens.splice(targetPos, 0, targetToken);

        // ── Bulk update sortOrder in database ───────────────────────────
        const bulkOps = waitingTokens.map((token, index) => ({
            updateOne: {
                filter: { _id: token._id },
                update: { $set: { sortOrder: index + 1 } }
            }
        }));

        await Token.bulkWrite(bulkOps);

        // Update in-memory objects for socket broadcasts
        waitingTokens.forEach((token, index) => {
            token.sortOrder = index + 1;
        });

        // ── Broadcast updates ───────────────────────────────────────────
        try {
            const io = getIO();
            
            // 1. Notify clinic dashboard (clinic room)
            io.to(`clinic:${clinicId}`).emit("queue:reordered", {
                doctorId,
                date: parsedDate.toISOString().split('T')[0],
                message: "Queue order has been updated"
            });

            // 2. Notify patient tracking pages (individual tracking rooms)
            waitingTokens.forEach((token, index) => {
                if (token.trackingSlug) {
                    safeNotifyPatient(token.trackingSlug, "tracking:updated", {
                        position: index + 1,
                        message: "Your queue position has been updated by the clinic."
                    });
                }
            });
        } catch (err) {
            // Socket errors should never fail the HTTP response
            console.error("Socket error during queue shuffle:", err.message);
        }

        return res.status(200).json({
            success: true,
            message: "Queue reordered successfully",
            data: {
                reorderedCount: waitingTokens.length
            }
        });

    } catch (error) {
        console.error("Error reordering queue:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while reordering the queue",
        });
    }
};

/**
 * PATCH /api/receptionist/queue/reset-order
 * 
 * Resets the sortOrder of all WAITING tokens for a given doctor/date to null,
 * reverting the queue back to its original emergency-first + FIFO sequence.
 * 
 * Body: { doctorId, date }
 */
export const resetQueueOrder = async (req, res) => {
    try {
        const { doctorId, date } = req.body;
        const clinicId = req.user.clinicId;

        // ── Validate ────────────────────────────────────────────────────
        if (!doctorId || !date) {
            return res.status(400).json({ success: false, message: "Missing required fields: doctorId, date" });
        }

        if (!mongoose.Types.ObjectId.isValid(doctorId)) {
            return res.status(400).json({ success: false, message: "Invalid doctorId format" });
        }

        if (!clinicId) {
            return res.status(403).json({ success: false, message: "No clinic associated with your account" });
        }

        // ── Parse date ──────────────────────────────────────────────────
        const { parsedDate, tokenDateStart, tokenDateEnd } = parseDateRange(date);

        if (isNaN(parsedDate.getTime())) {
            return res.status(400).json({ success: false, message: "Invalid date format. Use YYYY-MM-DD" });
        }

        // ── Reset sortOrder to null for all WAITING tokens ──────────────
        const updateResult = await Token.updateMany(
            {
                clinicId: new mongoose.Types.ObjectId(clinicId),
                doctorId: new mongoose.Types.ObjectId(doctorId),
                tokenDate: { $gte: tokenDateStart, $lt: tokenDateEnd },
                status: TOKEN_STATUS.WAITING
            },
            { $set: { sortOrder: null } }
        );

        // ── Broadcast updates ───────────────────────────────────────────
        try {
            const io = getIO();
            io.to(`clinic:${clinicId}`).emit("queue:reordered", {
                doctorId,
                date: parsedDate.toISOString().split('T')[0],
                message: "Queue order has been reset to original sequence"
            });

            // Notify patients with their new (original) positions
            const waitingTokens = await Token.find({
                clinicId: new mongoose.Types.ObjectId(clinicId),
                doctorId: new mongoose.Types.ObjectId(doctorId),
                tokenDate: { $gte: tokenDateStart, $lt: tokenDateEnd },
                status: TOKEN_STATUS.WAITING
            }).sort({ isEmergency: -1, createdAt: 1 });

            waitingTokens.forEach((token, index) => {
                if (token.trackingSlug) {
                    safeNotifyPatient(token.trackingSlug, "tracking:updated", {
                        position: index + 1,
                        message: "Queue order has been reset."
                    });
                }
            });

        } catch (err) {
            console.error("Socket error during queue reset:", err.message);
        }

        return res.status(200).json({
            success: true,
            message: "Queue order reset successfully",
            data: {
                modifiedCount: updateResult.modifiedCount
            }
        });

    } catch (error) {
        console.error("Error resetting queue order:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while resetting the queue order",
        });
    }
};
