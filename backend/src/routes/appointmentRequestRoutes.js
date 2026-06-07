import express from 'express';
import {
    createRequest,
    markReady,
    cancelRequest,
    getMyRequests
} from '../controllers/discovery/appointmentRequestController.js';
import { getPatientMyToken } from '../controllers/queue/patientQueueController.js';
import { verifyPatient } from '../middlewares/patientAuth.js';

const router = express.Router();

// All routes require patient authentication (cookie-based)
router.use(verifyPatient);

router.post('/request', createRequest);
router.get('/my-requests', getMyRequests);
router.get('/my-token', getPatientMyToken);
router.patch('/:id/ready', markReady);
router.patch('/:id/cancel', cancelRequest);

export default router;
