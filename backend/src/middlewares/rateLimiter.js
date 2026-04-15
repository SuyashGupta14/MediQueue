import rateLimit from 'express-rate-limit';

//Limit login attempts: 5 per 5 minutes per IP
export const loginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        success: false,
        message: 'Too many Login attempts. Please try again after 5 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});
// Limit signup attempts: 3 per hour per IP
export const signupRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3,
    message: {
        success: false,
        message: 'Too many signup attempts. Please try again after 1 hour.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});