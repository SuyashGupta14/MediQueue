import axios from 'axios';

const patientAxios = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
  withCredentials: true, // sends patient_token cookie automatically
});

export default patientAxios;
