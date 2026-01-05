/**
 * Quick Reference: End Consultation Implementation
 * 
 * This file contains practical examples and quick lookups for using
 * the End Consultation endpoint and related utilities.
 */

// ============================================================
// EXAMPLE 1: Basic Usage (Frontend - JavaScript/React)
// ============================================================

const endConsultation = async (tokenId, doctorJWT) => {
    try {
        const response = await fetch(
            `http://localhost:5000/api/doctor/tokens/${tokenId}/end`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${doctorJWT}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        // Success handling
        console.log('✅ Consultation ended');
        console.log(`   Completed: Token ${data.data.completedToken.tokenNumber}`);
        
        if (data.data.nextToken) {
            console.log(`   Next: Token ${data.data.nextToken.tokenNumber}`);
            // Update UI with next patient info
            updateDoctorDashboard(data.data.nextToken);
        } else {
            console.log('   Queue is empty');
            // Update UI to show empty queue
            showEmptyQueueMessage();
        }

        return data;

    } catch (error) {
        console.error('❌ Failed to end consultation:', error.message);
        showErrorNotification(error.message);
    }
};

// ============================================================
// EXAMPLE 2: Backend - Create Token Helper
// ============================================================

// In your token creation controller (not implemented yet)

import Token, { TOKEN_STATUS } from '../models/tokenModel.js';
import { getNextTokenNumber } from '../utils/queueHelpers.js';
import mongoose from 'mongoose';

export const createToken = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { doctorId, patientId } = req.body;
        
        const today = new Date();
        const tokenDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        // Get next token number for this doctor
        const tokenNumber = await getNextTokenNumber(doctorId, tokenDate, session);

        // Create token
        const token = await Token.create([{
            doctorId,
            patientId,
            tokenNumber,
            tokenDate,
            status: TOKEN_STATUS.WAITING
        }], { session });

        await session.commitTransaction();

        return res.status(201).json({
            success: true,
            data: token[0]
        });

    } catch (error) {
        await session.abortTransaction();
        return res.status(500).json({ success: false, message: error.message });
    } finally {
        session.endSession();
    }
};

// ============================================================
// EXAMPLE 3: Get Current Queue Status
// ============================================================

import { getDoctorQueueByDate, getQueueStats } from '../utils/queueHelpers.js';

export const getQueueStatus = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const doctorId = req.user.id;
        const today = new Date();

        const queueByStatus = await getDoctorQueueByDate(doctorId, today, session);
        const stats = await getQueueStats(doctorId, today, session);

        return res.status(200).json({
            success: true,
            data: {
                currentToken: queueByStatus.inProgress[0] || null,
                waitingTokens: queueByStatus.waiting,
                completedCount: queueByStatus.completed.length,
                cancelledCount: queueByStatus.cancelled.length,
                stats
            }
        });

    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    } finally {
        session.endSession();
    }
};

// ============================================================
// EXAMPLE 4: Race Condition Handling (Frontend)
// ============================================================

class DoctorQueueManager {
    constructor() {
        this.isProcessing = false; // Prevent double clicks
    }

    async endCurrentConsultation(tokenId) {
        // Prevent double clicks
        if (this.isProcessing) {
            console.warn('⚠️ Request already in progress');
            return;
        }

        this.isProcessing = true;
        try {
            const result = await endConsultation(tokenId, this.getJWT());
            
            // Update state
            this.currentToken = result.data.nextToken;
            this.refreshUI();

        } finally {
            this.isProcessing = false;
        }
    }

    getJWT() {
        // Get JWT from cookie or localStorage
        return localStorage.getItem('jwt_token');
    }

    refreshUI() {
        // Update dashboard with new queue state
    }
}

// Usage:
const queueManager = new DoctorQueueManager();
// Doctor clicks "End Consultation" button
document.getElementById('endBtn').addEventListener('click', () => {
    queueManager.endCurrentConsultation(currentTokenId);
});

// ============================================================
// EXAMPLE 5: Error Handling Scenarios
// ============================================================

const handleEndConsultationError = (error, statusCode) => {
    const errorMessages = {
        400: {
            'Invalid token ID': '❌ Token ID is malformed. Refresh and try again.',
            'COMPLETED': '❌ This consultation was already ended. Refresh the page.',
            'WAITING': '❌ This token is waiting. Start consultation first.',
            'CANCELLED': '❌ This token was cancelled.'
        },
        403: {
            'own tokens': '❌ You can only end your own consultations.'
        },
        404: {
            'not found': '❌ Token not found. It may have been deleted.'
        },
        500: {
            'error': '❌ Server error. Please try again or contact support.'
        }
    };

    const messages = errorMessages[statusCode];
    if (messages) {
        for (const [key, value] of Object.entries(messages)) {
            if (error.includes(key)) {
                return value;
            }
        }
    }

    return '❌ An unexpected error occurred.';
};

// ============================================================
// EXAMPLE 6: Verify Token Ownership (Backend Security)
// ============================================================

import { validateDoctorOwnership } from '../utils/queueHelpers.js';

// In your controller:
const token = await Token.findById(tokenId);

if (!validateDoctorOwnership(token, req.user.id)) {
    return res.status(403).json({
        success: false,
        message: 'Unauthorized: This token does not belong to you'
    });
}

// ============================================================
// EXAMPLE 7: Data Validation Checklist
// ============================================================

/*
Before calling endConsultation(), verify:

✅ Token ID exists and is valid MongoDB ObjectId
✅ Token exists in database
✅ Token status is IN_PROGRESS
✅ Doctor is the owner of the token
✅ Network connection is stable

After endConsultation(), verify:
✅ Previous token status changed to COMPLETED
✅ Next token status changed to IN_PROGRESS (or null if queue empty)
✅ actualEndTime is set on completed token
✅ actualStartTime is set on next token
✅ No multiple IN_PROGRESS tokens for this doctor
*/

// ============================================================
// EXAMPLE 8: Timing Considerations
// ============================================================

/*
Token Timing Flow:

1. Token Created (createdAt = now, actualStartTime = null)
   Status: WAITING

2. Token Called to Consultation (actualStartTime = now)
   Status: IN_PROGRESS

3. Consultation Ended (actualEndTime = now)
   Status: COMPLETED
   Duration = actualEndTime - actualStartTime

4. Next Token Called (actualStartTime = now)
   Status: IN_PROGRESS

Calculation Example:
- Token 1 Created: 10:00
- Token 1 Started: 10:05 (Wait time = 5 min)
- Token 1 Ended: 10:25 (Consultation time = 20 min)
- Token 2 Started: 10:26 (Queue time for Token 2 = 26 min)
*/

const calculateWaitTime = (token) => {
    if (!token.actualStartTime) return null;
    return (new Date(token.actualStartTime) - new Date(token.createdAt)) / 60000; // minutes
};

const calculateConsultationTime = (token) => {
    if (!token.actualStartTime || !token.actualEndTime) return null;
    return (new Date(token.actualEndTime) - new Date(token.actualStartTime)) / 60000; // minutes
};

// ============================================================
// EXAMPLE 9: Transaction Safety Pattern
// ============================================================

/*
The endConsultation endpoint uses MongoDB transactions to ensure safety:

ATOMIC OPERATION (all or nothing):
1. Update current token → COMPLETED
2. Find next WAITING token
3. Update next token → IN_PROGRESS

SAFETY GUARANTEES:
- If step 1 succeeds but step 3 fails: ROLLBACK (both reverted)
- If step 2 finds no token: Still succeeds (no next token case)
- If two concurrent requests: Second request fails early (token already COMPLETED)

RESULT:
- No orphaned states
- No double-completion
- Perfect consistency
*/

// ============================================================
// EXAMPLE 10: Monitoring & Logging
// ============================================================

// Add to endConsultation controller for debugging:

console.log(`[${new Date().toISOString()}] End Consultation Request`);
console.log(`  Doctor ID: ${doctorId}`);
console.log(`  Token ID: ${tokenId}`);
console.log(`  Current Status: ${currentToken.status}`);

// ... operation ...

console.log(`[${new Date().toISOString()}] End Consultation Success`);
console.log(`  Completed Token: ${completedToken.tokenNumber}`);
console.log(`  Next Token: ${nextToken?.tokenNumber || 'none'}`);
console.log(`  Response Time: ${Date.now() - startTime}ms`);

// ============================================================
// QUICK LOOKUP: HTTP Status Codes
// ============================================================

/*
200 OK
- Consultation ended successfully
- Response includes completed token and next token (if any)

400 Bad Request
- Invalid token ID format
- Token is not IN_PROGRESS
- Other validation error

403 Forbidden
- Doctor trying to end another doctor's token
- Authorization failed

404 Not Found
- Token ID doesn't exist in database

500 Internal Server Error
- Database connection error
- Transaction failure
- Unexpected server error
*/

// ============================================================
// QUICK LOOKUP: Database Queries
// ============================================================

// Get all tokens for a doctor today
db.tokens.find({
    doctorId: ObjectId("..."),
    tokenDate: new Date("2026-01-03T00:00:00Z")
});

// Get next WAITING token (FIFO)
db.tokens.findOne({
    doctorId: ObjectId("..."),
    status: "WAITING",
    tokenDate: new Date("2026-01-03T00:00:00Z")
}).sort({ createdAt: 1 });

// Get current IN_PROGRESS token
db.tokens.findOne({
    doctorId: ObjectId("..."),
    status: "IN_PROGRESS"
});

// Get completed tokens with timings
db.tokens.find({
    doctorId: ObjectId("..."),
    status: "COMPLETED",
    tokenDate: new Date("2026-01-03T00:00:00Z")
}).projection({
    tokenNumber: 1,
    actualStartTime: 1,
    actualEndTime: 1
});

// ============================================================
// TROUBLESHOOTING GUIDE
// ============================================================

/*
Issue: "Token status is IN_PROGRESS. Only IN_PROGRESS tokens can be completed."
Fix: Token is not IN_PROGRESS. Check token status first.

Issue: "You can only end consultations for your own tokens"
Fix: Verify JWT token belongs to the correct doctor. Check authentication.

Issue: "Transaction rollback - duplicate IN_PROGRESS token detected"
Fix: Data integrity issue. Check if any cleanup needed. Contact DBA.

Issue: Double click creates transaction conflicts
Fix: Frontend should disable button during request. Use isProcessing flag.

Issue: Stale JWT token
Fix: Refresh token and retry. Check token expiration time.

Issue: MongoDB connection timeout
Fix: Verify MongoDB is running and connection string is correct.
*/

export {
    endConsultation,
    createToken,
    getQueueStatus,
    DoctorQueueManager,
    handleEndConsultationError,
    calculateWaitTime,
    calculateConsultationTime
};
