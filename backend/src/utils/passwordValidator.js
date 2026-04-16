export const validatePasswordStrength = (password) => {
    const errors = [];

    if (password.length < 8) errors.push('At least 8 chracters');
    if (!/[A-Z]/.test(password))
        errors.push('At least one uppercase letter');
    if (!/[0-9]/.test(password))
        errors.push('At least one number');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password))
        errors.push('At least one special character');
    return {
        isValid: errors.length === 0,
        errors
    };
};