import express from 'express';
import {
    createRequest,
    markReady,
    cancelRequest,
    getMyRequests
} from '../controllers/discovery/appointmentRequestController.js';
import { verifyPatient } from '../middlewares/patientAuth.js';

const router = express.Router();

// All routes require patient authentication
router.use(verifyPatient);

router.post('/request', createRequest);
router.get('/my-requests', getMyRequests);
router.patch('/:id/ready', markReady);
router.patch('/:id/cancel', cancelRequest);

export default router;
