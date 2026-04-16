import axiosInstance from '../utils/axios';

const getStoredUserRole = () => {
  try {
    return JSON.parse(localStorage.getItem('user'))?.role || null;
  } catch {
    return null;
  }
};

const resolveCancelTokenArgs = (roleOrReason, maybeCancelReason) => {
  const supportedRoles = new Set(['RECEPTIONIST', 'PATIENT', 'DOCTOR']);
  const storedRole = getStoredUserRole() || 'RECEPTIONIST';

  if (maybeCancelReason !== undefined) {
    return {
      role: supportedRoles.has(roleOrReason) ? roleOrReason : storedRole,
      cancelReason: maybeCancelReason || ''
    };
  }

  if (supportedRoles.has(roleOrReason)) {
    return {
      role: roleOrReason,
      cancelReason: ''
    };
  }

  return {
    role: storedRole,
    cancelReason: roleOrReason || ''
  };
};

export const tokenService = {
  // Create a new token for walk-in patient (receptionist only)
  createToken: async (doctorId, patientInfo) => {
    try {
      const requestBody = {
        doctorId,
        patientName: patientInfo?.name || patientInfo?.patientName || '',
        patientPhone: patientInfo?.phone || patientInfo?.patientPhone || '',
        patientEmail: patientInfo?.email || patientInfo?.patientEmail || ''
      };

      if (patientInfo?.patientId) {
        requestBody.patientId = patientInfo.patientId;
      }

      const response = await axiosInstance.post('/api/receptionist/tokens', {
        ...requestBody
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Start consultation (doctor only)
  startConsultation: async (tokenId) => {
    try {
      const response = await axiosInstance.post(`/api/doctor/tokens/${tokenId}/start`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // End consultation (doctor only)
  endConsultation: async (tokenId) => {
    try {
      const response = await axiosInstance.post(`/api/doctor/tokens/${tokenId}/end`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Cancel token (role-based)
  cancelToken: async (tokenId, role, cancelReason = '') => {
    try {
      const resolvedArgs = resolveCancelTokenArgs(role, cancelReason);
      const basePath =
        resolvedArgs.role === 'RECEPTIONIST'
          ? '/api/receptionist'
          : resolvedArgs.role === 'PATIENT'
          ? '/api/patient'
          : resolvedArgs.role === 'DOCTOR'
          ? '/api/doctor'
          : '/api/receptionist';

      const response = await axiosInstance.patch(
        `${basePath}/tokens/${tokenId}/cancel`,
        { cancelReason: resolvedArgs.cancelReason }
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};