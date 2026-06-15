import rateLimit from 'express-rate-limit';

//Limit login attempts: 5 per 2 minutes per IP
export const loginRateLimiter = rateLimit({
    windowMs: 2 * 60 * 1000,
    max: 5,
    message: {
        success: false,
        message: 'Too many Login attempts. Please try again after 2 minutes.'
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

// General API rate limiter for standard endpoints: 200 requests per 15 minutes per IP
export const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    message: {
        success: false,
        message: 'Too many requests from this IP. Please try again after 15 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});