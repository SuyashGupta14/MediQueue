import React, { createContext, useContext, useState, useEffect } from 'react';
import patientAxios from '../utils/axios';

const PatientAuthContext = createContext(null);

export const PatientAuthProvider = ({ children }) => {
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check if patient is already logged in via cookie
  useEffect(() => {
    const fetchMe = async () => {
      try {
        const { data } = await patientAxios.get('/api/patient-auth/me');
        if (data.success) setPatient(data.data);
      } catch {
        setPatient(null);
      } finally {
        setLoading(false);
      }
    };
    fetchMe();
  }, []);

  const login = async (email, password) => {
    const { data } = await patientAxios.post('/api/patient-auth/login', { email, password });
    if (data.success) setPatient(data.data);
    return data;
  };

  const logout = async () => {
    try {
      await patientAxios.get('/api/patient-auth/logout');
    } finally {
      setPatient(null);
    }
  };

  return (
    <PatientAuthContext.Provider value={{ patient, loading, login, logout, setPatient }}>
      {children}
    </PatientAuthContext.Provider>
  );
};

export const usePatientAuth = () => {
  const ctx = useContext(PatientAuthContext);
  if (!ctx) throw new Error('usePatientAuth must be used inside PatientAuthProvider');
  return ctx;
};
