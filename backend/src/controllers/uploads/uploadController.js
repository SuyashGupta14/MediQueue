import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import s3Client from '../../config/s3Client.js';
import Clinic from '../../models/clinicModel.js';

// ─── Constants ───────────────────────────────────────────────────────────────

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const PRESIGNED_URL_EXPIRY = 300;      // 5 minutes in seconds
const MAX_IMAGES_PER_CLINIC = 3;

// Map MIME → extension (avoids trusting user-supplied filenames)
const MIME_TO_EXT = {
    'image/jpeg': 'jpg',
    'image/png':  'png',
    'image/webp': 'webp',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a unique S3 object key scoped to the clinic.
 * Format: clinics/{clinicId}/{timestamp}-{random}.{ext}
 */
const buildS3Key = (clinicId, fileType) => {
    const ext = MIME_TO_EXT[fileType];
    const uniqueId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    return `clinics/${clinicId}/${uniqueId}.${ext}`;
};

/**
 * Build the permanent public URL for an S3 object.
 */
const buildPublicUrl = (key) => {
    const bucket = process.env.AWS_S3_BUCKET;
    const region = process.env.AWS_REGION;
    return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
};

// ─── Controllers ─────────────────────────────────────────────────────────────

/**
 * POST /api/uploads/presigned-url
 *
 * Generates a presigned PUT URL so the frontend can upload directly to S3.
 * The URL is valid for 5 minutes — after that, it returns 403 Forbidden.
 *
 * Body: { fileType: "image/jpeg" }
 * Returns: { uploadUrl, key, publicUrl }
 */
export const getPresignedUrl = async (req, res) => {
    try {
        const { fileType } = req.body;
        const clinicId = req.user.clinicId;

        // ── Validate inputs ─────────────────────────────────────────────
        if (!fileType) {
            return res.status(400).json({
                success: false,
                message: 'fileType is required (e.g. "image/jpeg")',
            });
        }

        if (!ALLOWED_MIME_TYPES.includes(fileType)) {
            return res.status(400).json({
                success: false,
                message: `Unsupported file type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
            });
        }

        if (!clinicId) {
            return res.status(403).json({
                success: false,
                message: 'No clinic associated with your account',
            });
        }

        // ── Check image count limit before generating URL ───────────────
        const clinic = await Clinic.findById(clinicId).select('images').lean();

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found',
            });
        }

        if (clinic.images && clinic.images.length >= MAX_IMAGES_PER_CLINIC) {
            return res.status(400).json({
                success: false,
                message: `Maximum ${MAX_IMAGES_PER_CLINIC} images allowed. Delete an existing image first.`,
            });
        }

        // ── Generate presigned URL ──────────────────────────────────────
        const key = buildS3Key(clinicId, fileType);

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET,
            Key: key,
            ContentType: fileType,
            // Note: ContentLength is NOT set here — it would enforce an EXACT
            // file size, not a maximum. Max size is validated client-side (5 MB).
        });

        const uploadUrl = await getSignedUrl(s3Client, command, {
            expiresIn: PRESIGNED_URL_EXPIRY,
        });

        const publicUrl = buildPublicUrl(key);

        return res.status(200).json({
            success: true,
            data: { uploadUrl, key, publicUrl },
        });
    } catch (error) {
        console.error('[Upload] Presigned URL generation failed:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate upload URL: ' + error.message,
        });
    }
};

/**
 * POST /api/uploads/confirm
 *
 * After the frontend successfully uploads to S3 using the presigned URL,
 * it calls this endpoint to save the image reference in the clinic document.
 *
 * Body: { key: "clinics/abc/123.jpg", url: "https://..." }
 */
export const confirmUpload = async (req, res) => {
    try {
        const { key, url } = req.body;
        const clinicId = req.user.clinicId;

        // ── Validate inputs ─────────────────────────────────────────────
        if (!key || !url) {
            return res.status(400).json({
                success: false,
                message: 'Both key and url are required',
            });
        }

        // Security: ensure key belongs to this clinic
        if (!key.startsWith(`clinics/${clinicId}/`)) {
            return res.status(403).json({
                success: false,
                message: 'Cannot save images for another clinic',
            });
        }

        // ── Push image to clinic.images[] ───────────────────────────────
        const clinic = await Clinic.findById(clinicId).select('images');

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found',
            });
        }

        if (clinic.images && clinic.images.length >= MAX_IMAGES_PER_CLINIC) {
            return res.status(400).json({
                success: false,
                message: `Maximum ${MAX_IMAGES_PER_CLINIC} images allowed`,
            });
        }

        // Prevent duplicate entries for the same key
        const alreadyExists = clinic.images.some(img => img.key === key);
        if (alreadyExists) {
            return res.status(409).json({
                success: false,
                message: 'Image already saved',
            });
        }

        clinic.images.push({ url, key });
        await clinic.save();

        return res.status(200).json({
            success: true,
            message: 'Image saved successfully',
            data: { images: clinic.images },
        });
    } catch (error) {
        console.error('[Upload] Confirm upload failed:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to save image',
        });
    }
};

/**
 * DELETE /api/uploads/:key(*)
 *
 * Deletes an image from S3 and removes it from the clinic document.
 * The :key param can contain slashes (e.g. "clinics/abc/123.jpg")
 * so the route uses a wildcard pattern.
 */
export const deleteImage = async (req, res) => {
    try {
        const key = req.params.key || req.params[0];
        const clinicId = req.user.clinicId;

        // ── Validate ────────────────────────────────────────────────────
        if (!key) {
            return res.status(400).json({
                success: false,
                message: 'Image key is required',
            });
        }

        // Security: ensure key belongs to this clinic
        if (!key.startsWith(`clinics/${clinicId}/`)) {
            return res.status(403).json({
                success: false,
                message: 'Cannot delete another clinic\'s image',
            });
        }

        // ── Delete from S3 ──────────────────────────────────────────────
        await s3Client.send(new DeleteObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET,
            Key: key,
        }));

        // ── Remove from clinic.images[] in MongoDB ──────────────────────
        const result = await Clinic.findByIdAndUpdate(
            clinicId,
            { $pull: { images: { key } } },
            { new: true, select: 'images' }
        );

        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found',
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Image deleted successfully',
            data: { images: result.images },
        });
    } catch (error) {
        console.error('[Upload] Delete image failed:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete image',
        });
    }
};
