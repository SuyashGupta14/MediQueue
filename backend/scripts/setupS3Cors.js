/**
 * One-time script to configure S3 bucket CORS rules.
 * 
 * Run once: node scripts/setupS3Cors.js
 * 
 * This allows the frontend (localhost:5173 in dev, your domain in prod)
 * to upload files directly to S3 via presigned PUT URLs.
 */

import 'dotenv/config';
import { S3Client, PutBucketCorsCommand } from '@aws-sdk/client-s3';

const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const corsConfig = {
    Bucket: process.env.AWS_S3_BUCKET,
    CORSConfiguration: {
        CORSRules: [
            {
                AllowedOrigins: [
                    'http://localhost:5173',   // Vite dev server
                    'http://localhost:3000',   // Alternate dev port
                    // Add your production domain here when deploying:
                    // 'https://yourdomain.com',
                ],
                AllowedMethods: ['PUT', 'GET', 'HEAD', 'DELETE'],
                AllowedHeaders: ['*'],
                ExposeHeaders: ['ETag'],
                MaxAgeSeconds: 3600,
            },
        ],
    },
};

async function setupCors() {
    try {
        console.log(`Setting CORS on bucket: ${process.env.AWS_S3_BUCKET}`);
        console.log(`Region: ${process.env.AWS_REGION}`);
        
        await s3Client.send(new PutBucketCorsCommand(corsConfig));
        
        console.log('✅ S3 CORS configured successfully!');
        console.log('Allowed origins:', corsConfig.CORSConfiguration.CORSRules[0].AllowedOrigins);
        console.log('Allowed methods:', corsConfig.CORSConfiguration.CORSRules[0].AllowedMethods);
    } catch (error) {
        console.error('❌ Failed to set S3 CORS:', error.message);
        process.exit(1);
    }
}

setupCors();
