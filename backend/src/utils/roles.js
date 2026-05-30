// Role definitions for the application
export const ROLES = {
    ADMIN: 'ADMIN',
    CLINIC_OWNER: 'CLINIC_OWNER',
    DOCTOR: 'DOCTOR',
    RECEPTIONIST: 'RECEPTIONIST',
    PATIENT: 'PATIENT'  // Phase 2: patients signup/login via patient portal for booking
};

// No default role - users must be explicitly assigned a role during invitation
export const DEFAULT_ROLE = null;