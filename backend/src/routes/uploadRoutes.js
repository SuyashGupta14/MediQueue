import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import {
    getPresignedUrl,
    confirmUpload,
    deleteImage,
} from '../controllers/uploads/uploadController.js';

const router = express.Router();

// ─── All upload routes require auth + clinic staff role ──────────────────────
router.use(verifyToken);
router.use(authorizeRoles(ROLES.CLINIC_OWNER));

// POST /api/uploads/presigned-url  — Get a presigned S3 PUT URL
router.post('/presigned-url', getPresignedUrl);

// POST /api/uploads/confirm        — Save uploaded image reference to clinic
router.post('/confirm', confirmUpload);

// DELETE /api/uploads/*             — Delete image from S3 + clinic document
// Wildcard (*) allows slashes in S3 key (e.g. "clinics/abc/123.jpg")
router.delete('/*', deleteImage);

export default router;
