# MediQueue Socket Implementation Guide

## Goal
Add WebSockets so queue updates, token status changes, and consultation events update instantly for doctors, receptionists, and patients.

## Step by Step

1. **Install Socket.io**
   - Backend: `socket.io`
   - Frontend: `socket.io-client`

2. **Create a socket server**
   - Attach Socket.io to the existing Express server in `backend/src/index.js`.
   - Export the `io` instance so controllers can emit events.

3. **Authenticate socket connections**
   - Read the JWT from the socket handshake.
   - Verify the user and store `userId`, `role`, and `clinicId` on the socket.

4. **Use rooms for isolation**
   - Join users to rooms like `clinic:{clinicId}`, `doctor:{doctorId}`, and `token:{tokenId}`.
   - This keeps updates scoped to the right clinic and patient.

5. **Emit events from token and queue actions**
   - `createToken` -> emit `token:created`
   - `cancelToken` -> emit `token:cancelled`
   - `startConsultation` -> emit `consultation:started`
   - `endConsultation` -> emit `consultation:ended`
   - Queue changes -> emit `queue:updated`

6. **Listen on the frontend**
   - Create a small socket client in `frontend/src/utils` or `frontend/src/services`.
   - Subscribe in dashboard and tracking pages.
   - Update React state when events arrive.

7. **Reconnect and cleanup**
   - Handle reconnects automatically.
   - Remove listeners on component unmount.

8. **Test the flow**
   - Create a token in one tab.
   - Verify the doctor dashboard and patient tracking page update without refresh.

## Best Places to Start
- `backend/src/index.js`
- `backend/src/controllers/tokens/*`
- `backend/src/controllers/queue/*`
- `frontend/src/pages/dashboard/*`
- `frontend/src/pages/tracking/TokenTrackingPage.jsx`

## Recommended Event Names
- `token:created`
- `token:cancelled`
- `consultation:started`
- `consultation:ended`
- `queue:updated`
