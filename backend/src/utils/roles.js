// Role definitions for the application
// Note: PATIENT is for internal tracking only - patients don't login/signup
export const ROLES = {
    ADMIN: 'ADMIN',
    CLINIC_OWNER: 'CLINIC_OWNER',
    DOCTOR: 'DOCTOR',
    RECEPTIONIST: 'RECEPTIONIST',
    PATIENT: 'PATIENT'  // Internal use - patients access via tracking links
};

// No default role - users must be explicitly assigned a role during invitation
export const DEFAULT_ROLE = null;