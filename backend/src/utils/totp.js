import crypto from 'crypto';

// Time step in seconds (5 minutes for email delivery tolerance)
const TIME_STEP = 300;

/**
 * Generate a cryptographically secure random secret buffer (20 bytes)
 * @returns {Buffer}
 */
export const generateSecret = () => {
    return crypto.randomBytes(20);
};

/**
 * Generate HOTP (HMAC-based One-Time Password) - RFC 4226
 * @param {Buffer} secret - The shared secret buffer
 * @param {number} counter - The step counter
 * @returns {string} - 6-digit OTP code
 */
export const generateHOTP = (secret, counter) => {
    const buffer = Buffer.alloc(8);
    // Write 64-bit counter value in big-endian format
    buffer.writeBigInt64BE(BigInt(counter));

    // HMAC-SHA1
    const hmac = crypto.createHmac('sha1', secret);
    hmac.update(buffer);
    const hmacResult = hmac.digest();

    // Dynamic Truncation
    const offset = hmacResult[hmacResult.length - 1] & 0xf;
    const binCode = (
        ((hmacResult[offset] & 0x7f) << 24) |
        ((hmacResult[offset + 1] & 0xff) << 16) |
        ((hmacResult[offset + 2] & 0xff) << 8) |
        (hmacResult[offset + 3] & 0xff)
    ) % 1000000;

    return binCode.toString().padStart(6, '0');
};

/**
 * Generate TOTP (Time-based One-Time Password) - RFC 6238
 * @param {Buffer} secret - Shared secret buffer
 * @returns {string} - 6-digit OTP code
 */
export const generateTOTP = (secret) => {
    const counter = Math.floor(Date.now() / 1000 / TIME_STEP);
    return generateHOTP(secret, counter);
};

/**
 * Verify a TOTP code against a shared secret within a given tolerance window
 * @param {Buffer} secret - Shared secret buffer
 * @param {string} code - The user-provided OTP code
 * @param {number} window - Tolerance window (default: 1, checks -1, 0, and +1 intervals)
 * @returns {boolean}
 */
export const verifyTOTP = (secret, code, window = 1) => {
    if (!secret || !code) return false;
    
    const counter = Math.floor(Date.now() / 1000 / TIME_STEP);
    
    for (let i = -window; i <= window; i++) {
        const calculatedCode = generateHOTP(secret, counter + i);
        if (calculatedCode === code) {
            return true;
        }
    }
    
    return false;
};
