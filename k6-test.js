import http from 'k6/http';
import { sleep, check } from 'k6';

// 1. Configure options (Load profile scaling to 2500 VUs and thresholds)
export const options = {
  stages: [
    { duration: '2m', target: 2500 }, // Ramp-up: scale up to 2500 users over 2 minutes
    { duration: '5m', target: 2500 }, // Steady state: hold at 2500 users for 5 minutes
    { duration: '1m', target: 0 },    // Ramp-down: scale back down to 0 users
  ],
  thresholds: {
    // Stricter but realistic thresholds for high concurrency
    http_req_failed: ['rate<0.02'],     // Less than 2% request failures
    http_req_duration: ['p(95)<1500'], // 95% of requests must complete under 1.5 seconds
  },
  ext: {
    loadimpact: {
      projectID: 7816508,
      name: 'MediQueue 2500 VU Multi-Role Test'
    }
  }
};

// 2. Setup runs ONCE at the start to authenticate all 4 user roles and extract dynamic IDs
export function setup() {
  const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

  // Helper to log in a user and return their token
  const login = (email, password, endpoint, cookieName) => {
    const res = http.post(`${BASE_URL}${endpoint}`, JSON.stringify({ email, password }), {
      headers: { 'Content-Type': 'application/json' }
    });
    const success = check(res, {
      [`login success for ${email}`]: (r) => r.status === 200,
    });
    if (!success) {
      throw new Error(`Setup failed: Unable to log in as ${email}. Status: ${res.status}`);
    }
    const cookies = res.cookies[cookieName];
    if (!cookies || cookies.length === 0) {
      throw new Error(`Setup failed: Cookie ${cookieName} not found for ${email}`);
    }
    return cookies[0].value;
  };

  console.log('Authenticating testing roles...');
  const patientToken = login('alice@mediqueue.com', 'patient123', '/api/patient-auth/login', 'patient_token');
  const doctorToken = login('dr.jones@mediqueue.com', 'doctor123', '/api/users/login', 'token');
  const receptionistToken = login('receptionist1@mediqueue.com', 'receptionist123', '/api/users/login', 'token');
  const adminToken = login('admin@mediqueue.com', 'admin123', '/api/users/login', 'token');

  // Query a valid doctor ID dynamically using the receptionist token
  const usersRes = http.get(`${BASE_URL}/api/receptionist/users?role=DOCTOR`, {
    headers: { 'Cookie': `token=${receptionistToken}` }
  });
  
  let doctorId = '';
  const usersBody = usersRes.json();
  if (usersBody && usersBody.success && usersBody.data && usersBody.data.length > 0) {
    doctorId = usersBody.data[0]._id; // Select the first active doctor's ID
  }

  return {
    patientToken,
    doctorToken,
    receptionistToken,
    adminToken,
    doctorId
  };
}

// 3. User Scenario logic executed by each of the 2500 VUs
export default function (data) {
  const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
  const jar = http.cookieJar();

  // Partition VUs based on their unique ID (__VU)
  const vuGroup = __VU % 100;

  // Format today's date as YYYY-MM-DD
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;

  if (vuGroup === 0 || vuGroup === 1) {
    // ─── ADMIN ROLE (2%) ──────────────────────────────────────────────────────
    jar.set(BASE_URL, 'token', data.adminToken);

    // Get Admin Dashboard Overview
    const dashboardRes = http.get(`${BASE_URL}/api/admin/dashboard`);
    check(dashboardRes, { 'admin dashboard status is 200': (r) => r.status === 200 });

    sleep(2);

    const overviewRes = http.get(`${BASE_URL}/api/admin/dashboard/overview`);
    check(overviewRes, { 'admin overview status is 200': (r) => r.status === 200 });

    sleep(4);

  } else if (vuGroup >= 2 && vuGroup <= 9) {
    // ─── RECEPTIONIST ROLE (8%) ──────────────────────────────────────────────
    jar.set(BASE_URL, 'token', data.receptionistToken);

    // Get Receptionist Dashboard
    const dashboardRes = http.get(`${BASE_URL}/api/receptionist/dashboard`);
    check(dashboardRes, { 'receptionist dashboard status is 200': (r) => r.status === 200 });

    sleep(1.5);

    // Fetch users (doctors list) — passing role query parameter
    const usersRes = http.get(`${BASE_URL}/api/receptionist/users?role=DOCTOR`);
    check(usersRes, { 'receptionist get users status is 200': (r) => r.status === 200 });

    sleep(2);

    // Fetch live queue — passing doctorId and date
    const queueUrl = data.doctorId 
      ? `${BASE_URL}/api/receptionist/queue?doctorId=${data.doctorId}&date=${dateStr}`
      : `${BASE_URL}/api/receptionist/queue`;
    const queueRes = http.get(queueUrl);
    check(queueRes, { 'receptionist get queue status is 200': (r) => r.status === 200 });

    sleep(3);

    // Fetch appointment requests
    const requestsRes = http.get(`${BASE_URL}/api/receptionist/appointment-requests`);
    check(requestsRes, { 'receptionist get requests status is 200': (r) => r.status === 200 });

    sleep(4);

  } else if (vuGroup >= 10 && vuGroup <= 19) {
    // ─── DOCTOR ROLE (10%) ──────────────────────────────────────────────────
    jar.set(BASE_URL, 'token', data.doctorToken);

    // Get Doctor Dashboard
    const dashboardRes = http.get(`${BASE_URL}/api/doctor/dashboard`);
    check(dashboardRes, { 'doctor dashboard status is 200': (r) => r.status === 200 });

    sleep(2);

    // Get Doctor's Today Queue
    const queueRes = http.get(`${BASE_URL}/api/doctor/queue/today`);
    check(queueRes, { 'doctor get queue status is 200': (r) => r.status === 200 });

    sleep(4);

  } else {
    // ─── PATIENT ROLE (80%) ─────────────────────────────────────────────────
    jar.set(BASE_URL, 'patient_token', data.patientToken);

    // Health Check
    const healthRes = http.get(`${BASE_URL}/health`);
    check(healthRes, { 'patient health check status is 200': (r) => r.status === 200 });

    sleep(1);

    // Search Clinics (Discovery)
    const discoverRes = http.get(`${BASE_URL}/api/discover/clinics`);
    check(discoverRes, { 'patient discover clinics status is 200': (r) => r.status === 200 });

    sleep(1.5);

    // Fetch Treatments List
    const treatmentsRes = http.get(`${BASE_URL}/api/discover/treatments`);
    check(treatmentsRes, { 'patient discover treatments status is 200': (r) => r.status === 200 });

    sleep(1);

    // Fetch Cities List
    const citiesRes = http.get(`${BASE_URL}/api/discover/cities`);
    check(citiesRes, { 'patient discover cities status is 200': (r) => r.status === 200 });

    sleep(2);

    // Get My Appointment Requests
    const myRequestsRes = http.get(`${BASE_URL}/api/appointments/my-requests`);
    check(myRequestsRes, { 'patient get my requests status is 200': (r) => r.status === 200 });

    sleep(2);

    // Get active token (using the correct patient endpoint with patient_token validation)
    const myTokenRes = http.get(`${BASE_URL}/api/appointments/my-token`);
    check(myTokenRes, { 'patient get my token status is 200': (r) => r.status === 200 });

    sleep(3);
  }
}
