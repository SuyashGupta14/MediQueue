import 'dotenv/config';
import { S3Client } from '@aws-sdk/client-s3';

/**
 * Reusable S3 client singleton.
 * Configured from env vars — one instance shared across all controllers.
 *
 * Required env:
 *   AWS_REGION          — e.g. 'eu-north-1'
 *   AWS_ACCESS_KEY_ID   — IAM user access key
 *   AWS_SECRET_ACCESS_KEY — IAM user secret key
 */
const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

export default s3Client;
