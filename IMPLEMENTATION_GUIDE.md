# MediQueue - Complete Implementation Guide

## 🎯 PROJECT OVERVIEW

**MediQueue** is a secure, multi-tenant, real-time healthcare queue management SaaS platform with the following architecture:
```
ADMIN (Platform) 
  ↓
CLINIC OWNER (Subscriber + Doctor)
  ↓
DOCTORS (Added by clinic owner)
  ↓
RECEPTIONISTS (Created by doctors)
  ↓
PATIENTS (Receive tracking link, no login required)
```
---
## 🔐 SECURITY & ACCESS HIERARCHY

### Level 1: ADMIN
**Authentication:** JWT with `role: "ADMIN"`  
**Access Scope:** Entire platform  

**Permissions:**
- ✅ View all clinics across the system
- ✅ Manage all users in all clinics
- ✅ Monitor system health & metrics
- ✅ Handle platform-level billing
- ✅ Manage subscription plans
- ❌ Cannot access patient tracking links (not needed)

**Database Queries:**
```javascript
// Can query across all clinics
const allClinics = await Clinic.find({});
const allUsers = await User.find({});
```
---
### Level 2: CLINIC OWNER (Doctor who subscribes)
**Authentication:** JWT with `role: "DOCTOR"`, `clinicId`, `isOwner: true`  
**Access Scope:** Own clinic only  

**Permissions:**
- ✅ Manage clinic settings (name, address, hours, branding)
- ✅ Add/remove other doctors to/from clinic
- ✅ View clinic-wide analytics
- ✅ Manage subscription & billing
- ✅ Create receptionists
- ✅ View all doctors' queues in their clinic
- ❌ Cannot access other clinics' data

**Database Queries:**
```javascript
// MUST filter by clinicId
const myClinic = await Clinic.findById(req.user.clinicId);
const myDoctors = await User.find({ 
  clinicId: req.user.clinicId, 
  role: 'DOCTOR' 
});
```

---

### Level 3: DOCTOR (Added by clinic owner)
**Authentication:** JWT with `role: "DOCTOR"`, `clinicId`, `doctorId`  
**Access Scope:** Own patients only  

**Permissions:**
- ✅ Create receptionists assigned to them
- ✅ View ONLY their patient queue
- ✅ START consultation (update token status)
- ✅ END consultation (update token status)
- ❌ Cannot see other doctors' patients
- ❌ Cannot modify other doctors' tokens
**Database Queries:**
```javascript
// MUST filter by clinicId AND doctorId
const myQueue = await Token.find({
  clinicId: req.user.clinicId,
  doctorId: req.user.id,  // ONLY their patients
  tokenDate: today
});
```

**Critical Actions:**
```javascript
// START CONSULTATION
await Token.findByIdAndUpdate(tokenId, {
  status: 'IN_PROGRESS',
  actualStartTime: new Date()
});
// → WebSocket broadcasts to patient's tracking link
// → Patient sees "Consultation started"

// END CONSULTATION  
await Token.findByIdAndUpdate(tokenId, {
  status: 'COMPLETED',
  actualEndTime: new Date()
});
// → WebSocket broadcasts to patient's tracking link
// → Patient sees "Consultation completed"
// → Queue recalculates for remaining patients
```

---

### Level 4: RECEPTIONIST (Created by doctor)
**Authentication:** JWT with `role: "RECEPTIONIST"`, `clinicId`, `assignedDoctors[]`  
**Access Scope:** Assigned doctors' queues only  

**Permissions:**
- ✅ Create token for patient
- ✅ Generate unique tracking link (cryptographically secure)
- ✅ Send link via WhatsApp/SMS for now email
- ✅ View assigned doctors' queues
- ✅ Reshuffle queue order (drag-drop)
- ✅ Cancel tokens (with reason)
- ✅ Edit patient information
- ✅ Chat with patients (1-to-1) for now hold 
- ❌ Cannot access other clinics

**Database Queries:**
```javascript
// MUST filter by clinicId AND assignedDoctors
const queues = await Token.find({
  clinicId: req.user.clinicId,
  doctorId: { $in: req.user.assignedDoctors },
  tokenDate: today
});
```

**Critical Action - Create Token:**
```javascript
// 1. Generate cryptographically secure tracking slug
import { nanoid } from 'nanoid';
const trackingSlug = nanoid(16); // "XyZ9pQr2mN4kL7wQ"

// 2. Calculate queue position
const lastToken = await Token.findOne({
  clinicId, doctorId, tokenDate: today
}).sort({ queuePosition: -1 });
const queuePosition = (lastToken?.queuePosition || 0) + 1;

// 3. Create token
const token = await Token.create({
  clinicId,
  doctorId,
  patientInfo: { name, phone, email, reason },
  tokenNumber: queuePosition,
  trackingSlug,
  trackingLink: `https://mediqueue.com/track/${trackingSlug}`,
  status: 'WAITING',
  queuePosition,
  tokenDate: today
});

// 4. Send notifications
await sendWhatsApp(phone, {
  message: `Your token #${queuePosition} created. Track: ${token.trackingLink}`
});

await sendSMS(phone, {
  message: `Token #${queuePosition} for Dr. ${doctorName}. Track: ${token.trackingLink}`
});

// 5. Return token data
return { token, trackingLink: token.trackingLink };
```

---

### Level 5: PATIENT (No login required - link-based access)
**Authentication:** NONE (public access via unique tracking link)  
**Access Scope:** Own token only  

**How They Access:**
```
1. Receptionist creates token
2. Patient receives WhatsApp/SMS with link:
   https://mediqueue.com/track/XyZ9pQr2mN4kL7wQ
3. Patient clicks link (no login needed)
4. Opens public tracking page
5. WebSocket auto-connects for real-time updates
```

**What They Can See:**
- ✅ ONLY their token status
- ✅ Their position in their specific doctor's queue
- ✅ Estimated wait time (real-time calculation)
- ✅ Doctor's name and clinic info
- ✅ Visual queue display (their position highlighted)
- ✅ Real-time updates via WebSocket
- ✅ Chat with receptionist for now hold
- ✅ Cancel their own appointment
- notification how much token before he want to be notified
- ❌ Cannot see other patients' data
- ❌ Cannot see other doctors' queues
- ❌ Cannot access clinic dashboard

**Security Guarantees:**
```javascript
// Backend validation on /api/public/track/:slug
const token = await Token.findOne({ trackingSlug: req.params.slug });

if (!token) {
  return res.status(404).json({ message: 'Invalid tracking link' });
}

// Return ONLY this token's data
// Patient CANNOT see other tokens even if they try
// Slug is unguessable (16 chars, 95 bits entropy)
// Would take billions of years to brute force
```

---

## 🔄 COMPLETE TOKEN STATUS FLOW

### Flow Diagram:
```
RECEPTIONIST CREATES TOKEN (Status: WAITING)
         ↓
Patient gets WhatsApp/SMS with tracking link
         ↓
PATIENT CLICKS LINK → Opens tracking page
         ↓
Sees: "Position 5 of 8, ~40 mins wait"
         ↓
[Queue moves - someone completes]
         ↓
WebSocket broadcasts position_changed
         ↓
PATIENT'S SCREEN UPDATES INSTANTLY
"Position 4 of 7, ~32 mins wait" ⬇️
         ↓
[Patient becomes next in line]
         ↓
PATIENT SEES: "YOU'RE NEXT! Please be ready"
         ↓
DOCTOR CLICKS "START CONSULTATION"
         ↓
Backend updates: status → IN_PROGRESS
         ↓
WebSocket broadcasts token_status_changed
         ↓
PATIENT'S SCREEN UPDATES INSTANTLY
"🟢 Consultation In Progress - Started 11:30 AM"
         ↓
[Consultation completes after 8 minutes]
         ↓
DOCTOR CLICKS "END CONSULTATION"
         ↓
Backend updates: status → COMPLETED
         ↓
WebSocket broadcasts token_status_changed
         ↓
PATIENT'S SCREEN UPDATES INSTANTLY
"✅ Consultation Completed - 11:30 to 11:38 AM"
         ↓
WhatsApp: "Thank you for visiting City Clinic!"
```

### Status States:
```javascript
WAITING      → Patient in queue, position updates in real-time
IN_PROGRESS  → Consultation started, patient notified
COMPLETED    → Consultation ended, thank you message
CANCELLED    → Token cancelled by patient or receptionist
```

---

## 🔌 WEBSOCKET REAL-TIME SYSTEM

### Architecture:
```
Socket.io Server
    ↓
Rooms (Channels):
- clinic_[clinicId]_queue → All queue updates for clinic
- token_[tokenId]         → Token-specific updates for patient
- chat_[tokenId]          → Patient-receptionist chat
```

### Event Flow:

**1. Patient Connects (Tracking Page Loads)**
```javascript
// Frontend
const socket = io(SOCKET_URL, {
  auth: { tokenId: 'tok_abc123' }  // No JWT needed for patients
});

socket.on('connect', () => {
  console.log('Connected to real-time updates');
});

// Backend
io.use((socket, next) => {
  const { tokenId } = socket.handshake.auth;
  socket.tokenId = tokenId;
  socket.join(`token_${tokenId}`);  // Join private room
  next();
});
```

**2. Queue Position Changes**
```javascript
// Backend (when someone completes/cancels)
const updatedQueue = await recalculateQueue(clinicId, doctorId);

updatedQueue.forEach(token => {
  io.to(`token_${token.tokenId}`).emit('position_changed', {
    tokenId: token.tokenId,
    newPosition: token.queuePosition,
    estimatedWaitMinutes: token.estimatedWaitMinutes
  });
});

// Frontend (patient's tracking page)
socket.on('position_changed', (data) => {
  setPosition(data.newPosition);
  setEstimatedWait(data.estimatedWaitMinutes);
  showToast(`You're now #${data.newPosition} in queue!`);
});
```

**3. Doctor Updates Status**
```javascript
// Backend (doctor starts consultation)
await Token.findByIdAndUpdate(tokenId, {
  status: 'IN_PROGRESS',
  actualStartTime: new Date()
});

io.to(`token_${tokenId}`).emit('token_status_changed', {
  status: 'IN_PROGRESS',
  startTime: new Date()
});

// Frontend (patient's tracking page)
socket.on('token_status_changed', (data) => {
  setStatus(data.status);
  if (data.status === 'IN_PROGRESS') {
    showNotification('Your consultation has started!');
  }
});
```

---

## 🔒 TRACKING LINK SECURITY

### 1. Slug Generation (Cryptographically Secure)
```javascript
import { nanoid } from 'nanoid';

// Generate 16-character URL-safe slug
const trackingSlug = nanoid(16);
// Example: "XyZ9pQr2mN4kL7wQ"

// Security Properties:
// - 16 chars = 95 bits of entropy
// - URL-safe characters (A-Za-z0-9_-)
// - Collision probability: 1 in 10^28 (virtually impossible)
// - Brute force time: billions of years
// - Cannot guess pattern or predict next slug
```

### 2. No Sensitive Data in URL
```
❌ BAD:  /track?patientId=123&doctorId=456
   Problems: IDs exposed, easy to manipulate, predictable

✅ GOOD: /track/XyZ9pQr2mN4kL7wQ  
   Benefits: No IDs, unguessable, unique per token
```

### 3. Backend Validation
```javascript
router.get('/api/public/track/:slug', async (req, res) => {
  const { slug } = req.params;
  
  // Find token by slug (not by ID)
  const token = await Token.findOne({ trackingSlug: slug })
    .populate('doctorId', 'username specialty')
    .populate('clinicId', 'name address contact');
  
  if (!token) {
    return res.status(404).json({ 
      success: false,
      message: 'Invalid or expired tracking link' 
    });
  }
  
  // Return ONLY this token's data
  // Patient cannot access other tokens
  return res.json({
    success: true,
    data: {
      token: {
        tokenNumber: token.tokenNumber,
        status: token.status,
        queuePosition: token.queuePosition
      },
      doctor: {
        name: token.doctorId.username,
        specialty: token.doctorId.specialty
      },
      clinic: {
        name: token.clinicId.name,
        address: token.clinicId.address
      }
      // No sensitive data exposed
    }
  });
});
```

### 4. Rate Limiting (Prevent Brute Force)
```javascript
const rateLimit = require('express-rate-limit');

const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Max 100 requests per 15 minutes
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

router.get('/api/public/track/:slug', 
  trackingLimiter,  // Apply rate limiting
  trackToken
);
```

### 5. WebSocket Room Isolation
```javascript
// Patient connects
socket.join(`token_${socket.tokenId}`);

// Only receives broadcasts for THEIR token
// Cannot join other tokens' rooms
// Cannot eavesdrop on other patients

// Verify ownership before allowing actions
socket.on('send_message', async (data) => {
  if (data.tokenId !== socket.tokenId) {
    return socket.emit('error', { message: 'Unauthorized' });
  }
  // Process message...
});
```

### 6. Link Expiry (Optional)
```javascript
// After consultation completes
if (token.status === 'COMPLETED') {
  const hoursSinceCompletion = 
    (Date.now() - token.actualEndTime) / (1000 * 60 * 60);
  
  if (hoursSinceCompletion > 24) {
    // Link expires after 24 hours
    return res.json({
      success: true,
      message: 'Consultation completed',
      expired: true,
      readonly: true
    });
  }
}
```

---

## ✅ IMPLEMENTATION GUARANTEES

### Phase 1: Multi-Clinic Foundation
**What I'll ensure:**
- ✅ Clinic model with all required fields
- ✅ clinicId added to User and Token models
- ✅ ALL queries filtered by clinicId (no data leaks)
- ✅ Test: Users from Clinic A cannot see Clinic B data
- ✅ Migration script for existing data

### Phase 2: Token Tracking
**What I'll ensure:**
- ✅ Secure slug generation (nanoid)
- ✅ Unique tracking links
- ✅ Public API endpoint (no auth)
- ✅ Patient sees ONLY their token
- ✅ Test: Cannot guess other patients' links
- ✅ Beautiful tracking page UI

### Phase 3: Notifications
**What I'll ensure:**
- ✅ WhatsApp Business API integration
- ✅ SMS gateway integration (Twilio)
- ✅ Message templates
- ✅ Delivery tracking
- ✅ Test mode first (sandbox)
- ✅ Error handling and retries

### Phase 4: WebSocket Real-time
**What I'll ensure:**
- ✅ Socket.io server setup
- ✅ Proper authentication
- ✅ Room-based isolation
- ✅ Real-time position updates
- ✅ Connection/reconnection handling
- ✅ Test: Updates go to correct patient only
- ✅ Performance optimization

### Phase 5: Doctor Status Updates
**What I'll ensure:**
- ✅ Start consultation updates token + broadcasts
- ✅ End consultation updates token + broadcasts
- ✅ Patient receives instant updates
- ✅ Queue recalculates automatically
- ✅ Proper error handling
- ✅ Test: Status changes reflect immediately

### Phase 6: Chat System
**What I'll ensure:**
- ✅ 1-to-1 patient-receptionist chat
- ✅ Real-time message delivery
- ✅ Message persistence
- ✅ Read receipts
- ✅ Typing indicators
- ✅ Test: Privacy maintained

### Phase 7: Payment Gateway
**What I'll ensure:**
- ✅ Razorpay/Stripe integration
- ✅ Test mode first (NO real money)
- ✅ Subscription plans
- ✅ Payment verification
- ✅ Webhook handling
- ✅ Test: Complete payment flow in sandbox
- ✅ Only then go live

---

## 🧪 TESTING CHECKLIST

### Security Testing:
```
□ Try accessing another patient's tracking link (should fail)
□ Try manipulating slug in URL (should 404)
□ Try accessing other clinic's data (should be filtered)
□ Try brute forcing slugs (should be rate limited)
□ Verify WebSocket room isolation
□ Check CORS configuration
□ Validate all inputs (prevent XSS, SQL injection)
```

### Flow Testing:
```
□ Create token as receptionist
□ Verify patient receives WhatsApp/SMS
□ Click tracking link → page loads
□ Verify correct data displayed
□ Start consultation as doctor
□ Verify patient sees status change instantly
□ End consultation as doctor
□ Verify patient sees completion message
□ Test queue recalculation
□ Test multiple simultaneous patients
```

### Real-time Testing:
```
□ Open 3 patient tracking pages
□ Cancel one token
□ Verify other two update positions
□ Start consultation for one
□ Verify that patient sees update
□ Test WebSocket disconnection/reconnection
□ Test offline mode
```

---

## 📝 CODING STANDARDS

### 1. Always Filter by clinicId:
```javascript
// ❌ NEVER
const users = await User.find({ role: 'DOCTOR' });

// ✅ ALWAYS
const users = await User.find({ 
  clinicId: req.user.clinicId,
  role: 'DOCTOR' 
});
```

### 2. Error Handling:
```javascript
try {
  // Operation
} catch (error) {
  console.error('Error description:', error);
  res.status(500).json({ 
    success: false,
    message: 'User-friendly message',
    error: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
}
```

### 3. Input Validation:
```javascript
const { name, phone } = req.body;

if (!name || !phone) {
  return res.status(400).json({
    success: false,
    message: 'Name and phone are required'
  });
}

// Sanitize inputs
const sanitizedName = name.trim();
const sanitizedPhone = phone.replace(/[^0-9+]/g, '');
```

### 4. WebSocket Events:
```javascript
// Always verify ownership
socket.on('some_action', async (data) => {
  // Verify this user can perform this action
  if (socket.userRole !== 'DOCTOR') {
    return socket.emit('error', { message: 'Unauthorized' });
  }
  
  // Verify clinicId matches
  if (data.clinicId !== socket.clinicId) {
    return socket.emit('error', { message: 'Access denied' });
  }
  
  // Process action...
});
```

---

## 🚀 DEVELOPMENT APPROACH

### Step-by-Step Process:
```
1. Explain what we're building
2. Show the code
3. You review it
4. Implement together
5. Test immediately
6. Confirm it works
7. Move to next step
8. NEVER skip testing
```

### If Something Breaks:
```
1. Stop immediately
2. Debug together
3. Fix the issue
4. Test again
5. Only then continue
```

### For Complex Features:
```
1. Break into smaller sub-steps
2. Build incrementally
3. Test each sub-step
4. Use sandbox/test mode
5. Only move to production when 100% tested
```

---

This document is my complete reference. When you say "ready to start", I'll guide you through Phase 1, Step 1, following all these principles and guarantees.
