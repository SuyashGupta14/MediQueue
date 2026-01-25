# MediQ - Development Roadmap & Implementation Plan

## 📊 Current State Analysis

### ✅ What You Already Have (Working)

#### **Backend:**
```
✓ Node.js + Express server setup
✓ MongoDB connection (dbConfig.js)
✓ User authentication (JWT + cookies)
✓ Role-based access control (RBAC)
✓ User model with roles (ADMIN, DOCTOR, RECEPTIONIST, PATIENT)
✓ Token model (basic structure)
✓ Seeded test users (10 users across all roles)

Controllers (12):
✓ Auth: login, signup, logout, getUserProfile
✓ Queue: doctorQueue, patientQueue, receptionistQueue
✓ Tokens: createToken, cancelToken, startConsultation, endConsultation
✓ Users: getUsersByRole

Routes (5):
✓ authRoutes.js
✓ adminRoutes.js
✓ doctorRoutes.js
✓ patientRoutes.js
✓ receptionistRoutes.js

Middlewares (2):
✓ auth.js (JWT verification)
✓ roleAuth.js (role-based authorization)
```

#### **Frontend:**
```
✓ React 19 + Vite setup
✓ Tailwind CSS styling
✓ React Router DOM for navigation
✓ Authentication context (AuthContext.jsx)
✓ Protected routes with role checking

Pages (8):
✓ HomePage.jsx
✓ LoginPage.jsx
✓ SignupPage.jsx
✓ AdminDashboardPage.jsx
✓ DoctorDashboardPage.jsx
✓ PatientDashboardPage.jsx
✓ ReceptionistDashboardPage.jsx
✓ ProfilePage.jsx

Components (19):
✓ Layout components (Layout, Navbar)
✓ Common UI (Button, Card, Input, Modal, Badge, etc.)
✓ Queue components (QueueStats, QueueItem, TokenCard, etc.)
✓ ProtectedRoute

Services (4):
✓ authService.js
✓ queueService.js
✓ tokenService.js
✓ userService.js
```

---

## ❌ What's Missing (vs Production Requirements)

### **Critical Missing Features:**

#### 1. **Multi-Clinic (Multi-Tenancy)**
```
❌ Clinic model
❌ clinicId in User model
❌ clinicId in Token model
❌ Clinic registration/onboarding
❌ Subscription management
❌ Clinic isolation in all queries
❌ Usage limits enforcement
```

#### 2. **Token Tracking System**
```
❌ Public tracking link (no auth)
❌ Unique tracking slug generation
❌ trackingSlug field in Token model
❌ Public tracking API endpoint
❌ Patient tracking page (frontend)
❌ Link sharing via WhatsApp/SMS
```

#### 3. **WebSocket (Real-time)**
```
❌ Socket.io server setup
❌ WebSocket authentication
❌ Room-based broadcasting
❌ Real-time position updates
❌ Live queue recalculation
❌ Frontend WebSocket integration
❌ Connection management
```

#### 4. **Chat System**
```
❌ ChatMessage model
❌ 1-to-1 chat infrastructure
❌ Chat API endpoints
❌ Message persistence
❌ Patient chat UI
❌ Receptionist multi-chat dashboard
❌ Typing indicators
❌ Read receipts
```

#### 5. **Notification System**
```
❌ WhatsApp Business API integration
❌ SMS gateway integration
❌ Notification preferences in Token model
❌ Notification trigger system
❌ Delivery tracking
```

#### 6. **Queue Management Enhancements**
```
❌ Drag-and-drop queue reordering
❌ Real-time estimated time calculation
❌ Queue position broadcast
❌ Patient info in token (for non-registered)
```

#### 7. **Frontend Gaps**
```
❌ Public tracking page (no login)
❌ Real-time WebSocket hooks
❌ Chat components
❌ Notification preference UI
❌ Subscription/pricing page
❌ Clinic onboarding wizard
```

---

## 🗂️ Files That Need Modification

### **Backend Files to Modify:**

```
📝 MODIFY: backend/src/models/userModel.js
   → Add: clinicId field
   → Add: createdBy field

📝 MODIFY: backend/src/models/tokenModel.js
   → Add: clinicId field
   → Add: trackingLink, trackingSlug
   → Add: patientInfo (name, phone, email)
   → Add: queuePosition
   → Add: notificationPreferences
   → Add: chatMessages, unreadMessages

📝 MODIFY: backend/src/controllers/users/getUsersByRoleController.js
   → Add: clinicId filtering (already started ✓)

📝 MODIFY: backend/src/controllers/tokens/createTokenController.js
   → Add: tracking link generation
   → Add: WhatsApp/SMS sending
   → Add: queue position calculation

📝 MODIFY: backend/package.json
   → Add: socket.io
   → Add: nanoid (for unique slugs)
   → Add: twilio (SMS)
   → Add: @green-api/whatsapp-api-client (WhatsApp)
```

### **Backend Files to CREATE:**

```
🆕 CREATE: backend/src/models/clinicModel.js
🆕 CREATE: backend/src/models/chatMessageModel.js
🆕 CREATE: backend/src/models/subscriptionPlanModel.js

🆕 CREATE: backend/src/controllers/clinic/createClinicController.js
🆕 CREATE: backend/src/controllers/clinic/getClinicController.js
🆕 CREATE: backend/src/controllers/clinic/updateClinicController.js

🆕 CREATE: backend/src/controllers/public/trackTokenController.js
🆕 CREATE: backend/src/controllers/chat/sendMessageController.js
🆕 CREATE: backend/src/controllers/chat/getChatHistoryController.js

🆕 CREATE: backend/src/routes/clinicRoutes.js
🆕 CREATE: backend/src/routes/publicRoutes.js

🆕 CREATE: backend/src/services/websocket/socketServer.js
🆕 CREATE: backend/src/services/websocket/queueHandlers.js
🆕 CREATE: backend/src/services/websocket/chatHandlers.js

🆕 CREATE: backend/src/services/notifications/whatsappService.js
🆕 CREATE: backend/src/services/notifications/smsService.js
🆕 CREATE: backend/src/services/notifications/notificationTriggers.js

🆕 CREATE: backend/src/utils/trackingLinkGenerator.js
🆕 CREATE: backend/src/utils/queueCalculator.js
```

---

## 📋 PHASED DEVELOPMENT PLAN

### 🟠 **PHASE 0: Clinic Owner Signup & User Management** (Week 0-1)
**Goal:** Enable clinic owners to signup, subscribe, and manage their team

#### **Step 0.1: Clinic Owner Signup Page**
```bash
File: frontend/src/pages/auth/ClinicSignupPage.jsx (NEW)

Tasks:
□ Create clinic signup form (separate from regular signup)
□ Fields: Clinic name, Owner name, Email, Phone, Password, Address
□ Form validation
□ Submit to /api/auth/clinic/signup endpoint
```

#### **Step 0.2: Clinic Signup Backend**
```bash
Files:
- backend/src/controllers/auth/clinicSignupController.js (NEW)
- backend/src/routes/authRoutes.js (MODIFY)

Tasks:
□ Create POST /api/auth/clinic/signup endpoint
□ Validate all clinic and owner data
□ Create Clinic record (status: PENDING_SUBSCRIPTION)
□ Create User record (role: DOCTOR, isOwner: true)
□ Hash password
□ Send verification email
□ Return success message
```

#### **Step 0.3: Email Verification**
```bash
Files:
- backend/src/services/email/emailService.js (NEW)
- backend/src/controllers/auth/verifyEmailController.js (NEW)

Tasks:
□ Setup email service (NodeMailer/SendGrid)
□ Create verification email template
□ Generate verification token
□ Send verification link
□ Create GET /api/auth/verify/:token endpoint
□ Mark user as verified
```

#### **Step 0.4: Subscription Plans Page**
```bash
Files:
- frontend/src/pages/subscription/PricingPage.jsx (NEW)
- backend/src/models/subscriptionPlanModel.js (NEW)

Tasks:
□ Create pricing cards UI (FREE_TRIAL, BASIC, PRO, ENTERPRISE)
□ Display feature comparison
□ Seed subscription plans in database
□ Create plan selection flow
□ Redirect to payment or activate free trial
```

#### **Step 0.5: Payment Gateway Integration (Razorpay)**
```bash
Files:
- backend/src/services/payment/razorpayService.js (NEW)
- backend/src/controllers/subscription/createSubscriptionController.js (NEW)
- frontend/src/pages/subscription/CheckoutPage.jsx (NEW)

Tasks:
□ Install razorpay package
□ Setup Razorpay API keys (TEST MODE first)
□ Create checkout page
□ Generate Razorpay order
□ Handle payment success/failure
□ Activate subscription on success
□ Update clinic status to ACTIVE
```

#### **Step 0.6: Add Doctor (Invite Flow)**
```bash
Files:
- backend/src/controllers/team/inviteDoctorController.js (NEW)
- frontend/src/pages/team/TeamManagementPage.jsx (NEW)

Tasks:
□ Create "Add Doctor" form in clinic dashboard
□ POST /api/clinic/team/invite-doctor endpoint
□ Generate temp password
□ Create User (status: PENDING, role: DOCTOR)
□ Send invitation email with credentials
□ Create activation link
□ Doctor changes password on first login
```

#### **Step 0.7: Add Receptionist (Direct Creation)**
```bash
Files:
- backend/src/controllers/team/createReceptionistController.js (NEW)
- frontend/src/components/team/AddReceptionistModal.jsx (NEW)

Tasks:
□ Create "Add Receptionist" form
□ POST /api/clinic/team/receptionist endpoint
□ Auto-generate or manual password
□ Assign to doctor(s)
□ Create User (role: RECEPTIONIST, status: ACTIVE)
□ Send credentials via email/SMS
□ Receptionist can login immediately
```

#### **Step 0.8: Team Management Dashboard**
```bash
File: frontend/src/pages/team/TeamManagementPage.jsx (EXPAND)

Tasks:
□ List all team members (doctors, receptionists)
□ Show status (active, pending, inactive)
□ Edit user details
□ Deactivate/reactivate users
□ Reassign receptionists to different doctors
□ View user activity logs
```

#### **Step 0.9: First Login & Password Change**
```bash
Files:
- frontend/src/pages/auth/FirstLoginPage.jsx (NEW)
- backend/src/controllers/auth/changePasswordController.js (NEW)

Tasks:
□ Detect first login (isFirstLogin flag)
□ Force password change modal
□ Validate new password strength
□ Update password in database
□ Mark isFirstLogin = false
□ Redirect to dashboard
```

#### **Step 0.10: Update Existing Login/Signup**
```bash
Files:
- frontend/src/pages/auth/LoginPage.jsx (MODIFY)
- frontend/src/pages/auth/SignupPage.jsx (MODIFY)

Tasks:
□ Add "Signup as Clinic Owner" link → /signup/clinic
□ Keep existing patient/staff signup
□ Handle first login redirection
□ Validate subscription status on login
□ Block access if subscription expired
```

**Expected Time:** 7-10 days  
**Priority:** CRITICAL (Entry point for clinic owners)

---

### 🔵 **PHASE 1: Multi-Clinic Foundation** (Week 1-2)
**Goal:** Add multi-tenancy support to existing codebase

#### **Step 1.1: Create Clinic Model**
```bash
File: backend/src/models/clinicModel.js
Status: NEW FILE

Tasks:
□ Define clinic schema (name, address, owner, subscription, limits)
□ Add indexes for slug and owner
□ Add clinic settings (working hours, branding)
□ Export model
```

#### **Step 1.2: Update User Model**
```bash
File: backend/src/models/userModel.js
Status: MODIFY EXISTING

Tasks:
□ Add clinicId field (ObjectId, ref: 'Clinic')
□ Add createdBy field (ObjectId, ref: 'User')
□ Add clinic field to index
□ Update user validation
```

#### **Step 1.3: Update Token Model**
```bash
File: backend/src/models/tokenModel.js
Status: MODIFY EXISTING

Tasks:
□ Add clinicId field (CRITICAL for isolation)
□ Add patientInfo object (name, phone, email, reason)
□ Add queuePosition field
□ Add indexes: (clinicId + doctorId + tokenDate)
□ Update existing indexes
```

#### **Step 1.4: Clinic Registration**
```bash
Files: 
- backend/src/controllers/clinic/createClinicController.js (NEW)
- backend/src/routes/clinicRoutes.js (NEW)

Tasks:
□ Create clinic registration endpoint
□ Validate clinic data
□ Create default subscription (FREE_TRIAL)
□ Assign owner
□ Return clinic data
```

#### **Step 1.5: Update Seed Script**
```bash
File: backend/src/seeds/seedUsers.js
Status: MODIFY

Tasks:
□ Create test clinics (City Clinic, Health Care)
□ Assign users to clinics
□ Update user seeds with clinicId
□ Seed tokens with clinicId
```

#### **Step 1.6: Add Clinic Filtering to ALL Queries**
```bash
Files: ALL CONTROLLERS
Status: MODIFY EXISTING

Tasks:
□ Update getUsersByRoleController.js (✓ already started)
□ Update all queue controllers (add clinicId filter)
□ Update token controllers (add clinicId filter)
□ Add middleware to extract clinicId from JWT
```

**Expected Time:** 5-7 days  
**Priority:** HIGH (Foundation for everything else)

---

### 🟢 **PHASE 2: Token Tracking & Link Sharing** (Week 2-3)
**Goal:** Enable receptionist to create tokens and send tracking links

#### **Step 2.1: Tracking Link System**
```bash
File: backend/src/utils/trackingLinkGenerator.js (NEW)

Tasks:
□ Create unique slug generator (using nanoid)
□ Generate full tracking URL
□ Ensure slug uniqueness
□ Export function
```

#### **Step 2.2: Update Token Creation**
```bash
File: backend/src/controllers/tokens/createTokenController.js
Status: MODIFY

Tasks:
□ Generate tracking link on token creation
□ Calculate initial queue position
□ Save trackingSlug to database
□ Return tracking link in response
```

#### **Step 2.3: Public Tracking API**
```bash
Files:
- backend/src/controllers/public/trackTokenController.js (NEW)
- backend/src/routes/publicRoutes.js (NEW)

Tasks:
□ Create GET /api/public/track/:slug endpoint
□ No authentication required
□ Fetch token by slug
□ Return token + doctor + clinic + queue data
□ Calculate current position
```

#### **Step 2.4: Patient Tracking Page (Frontend)**
```bash
File: frontend/src/pages/public/TrackingPage.jsx (NEW)

Tasks:
□ Create public tracking page component
□ Extract slug from URL params
□ Fetch token data from API
□ Display token status
□ Show doctor's queue (visual)
□ Show estimated time
□ Auto-refresh every 30 seconds
```

#### **Step 2.5: Update Frontend Routing**
```bash
File: frontend/src/App.jsx
Status: MODIFY

Tasks:
□ Add public route: /track/:slug
□ No auth required for this route
□ Import TrackingPage component
```

**Expected Time:** 4-6 days  
**Priority:** HIGH (Core feature)

---

### 🟡 **PHASE 3: WhatsApp/SMS Notifications** (Week 3-4)
**Goal:** Send tracking links to patients

#### **Step 3.1: WhatsApp Service**
```bash
File: backend/src/services/notifications/whatsappService.js (NEW)

Tasks:
□ Install @green-api/whatsapp-api-client
□ Setup WhatsApp Business API credentials
□ Create sendWhatsApp function
□ Handle message templates
□ Track delivery status
```

#### **Step 3.2: SMS Service**
```bash
File: backend/src/services/notifications/smsService.js (NEW)

Tasks:
□ Install twilio
□ Setup Twilio credentials
□ Create sendSMS function
□ Handle message formatting
□ Track delivery status
```

#### **Step 3.3: Integrate with Token Creation**
```bash
File: backend/src/controllers/tokens/createTokenController.js
Status: MODIFY (AGAIN)

Tasks:
□ After token created, send notifications
□ Format message with token number and link
□ Send WhatsApp if enabled
□ Send SMS if enabled
□ Log notification attempts
```

#### **Step 3.4: Notification Preferences**
```bash
File: backend/src/models/tokenModel.js
Status: MODIFY (AGAIN)

Tasks:
□ Add notificationPreferences object
□ Add triggers (tokensAway, minutesBefore, etc.)
□ Add methods (whatsapp, sms, email)
□ Add notificationsSent array
```

**Expected Time:** 3-5 days  
**Priority:** MEDIUM-HIGH

---

### 🟣 **PHASE 4: WebSocket Real-time System** (Week 4-5)
**Goal:** Live queue updates without page refresh

#### **Step 4.1: WebSocket Server Setup**
```bash
File: backend/src/services/websocket/socketServer.js (NEW)

Tasks:
□ Install socket.io
□ Initialize Socket.io server
□ Setup CORS for frontend
□ Create authentication middleware
□ Define rooms (clinic_queue, token_[id], chat_[id])
□ Export io instance
```

#### **Step 4.2: Queue Event Handlers**
```bash
File: backend/src/services/websocket/queueHandlers.js (NEW)

Tasks:
□ Handle 'update_queue' event
□ Recalculate all positions
□ Broadcast to affected tokens
□ Emit to receptionist dashboard
```

#### **Step 4.3: Connect WebSocket to Server**
```bash
File: backend/src/index.js
Status: MODIFY

Tasks:
□ Import socketServer
□ Initialize WebSocket with HTTP server
□ Start listening
```

#### **Step 4.4: Real-time Queue Calculator**
```bash
File: backend/src/utils/queueCalculator.js (NEW)

Tasks:
□ Calculate positions for all waiting tokens
□ Calculate estimated time per token
□ Consider average consultation time
□ Return updated queue array
```

#### **Step 4.5: Frontend WebSocket Hook**
```bash
File: frontend/src/hooks/useWebSocket.js (NEW)

Tasks:
□ Install socket.io-client
□ Create custom hook
□ Connect to WebSocket server
□ Handle authentication
□ Manage connection state
□ Provide event listeners
```

#### **Step 4.6: Integrate WebSocket in Tracking Page**
```bash
File: frontend/src/pages/public/TrackingPage.jsx
Status: MODIFY

Tasks:
□ Use useWebSocket hook
□ Listen for position_changed events
□ Update UI instantly
□ Show connection status
□ Handle reconnection
```

**Expected Time:** 5-7 days  
**Priority:** HIGH

---

### 🔴 **PHASE 5: Chat System** (Week 5-6)
**Goal:** 1-to-1 patient-receptionist messaging

#### **Step 5.1: Chat Message Model**
```bash
File: backend/src/models/chatMessageModel.js (NEW)

Tasks:
□ Define message schema
□ Add chatId, tokenId, sender, message
□ Add isRead, readAt
□ Add auto-expiry (7 days)
□ Create indexes
```

#### **Step 5.2: Chat API Endpoints**
```bash
Files:
- backend/src/controllers/chat/sendMessageController.js (NEW)
- backend/src/controllers/chat/getChatHistoryController.js (NEW)

Tasks:
□ POST /api/chat/:tokenId/message (send message)
□ GET /api/chat/:tokenId/history (get all messages)
□ PUT /api/chat/:tokenId/read (mark as read)
```

#### **Step 5.3: WebSocket Chat Handlers**
```bash
File: backend/src/services/websocket/chatHandlers.js (NEW)

Tasks:
□ Handle 'send_message' event
□ Save to database
□ Broadcast to chat room
□ Send notification if offline
□ Handle typing indicators
```

#### **Step 5.4: Patient Chat UI**
```bash
File: frontend/src/components/chat/PatientChat.jsx (NEW)

Tasks:
□ Create chat window component
□ Message input with typing indicator
□ Display message history
□ Show read receipts
□ Auto-scroll to bottom
```

#### **Step 5.5: Receptionist Multi-Chat Dashboard**
```bash
File: frontend/src/components/chat/ReceptionistChatPanel.jsx (NEW)

Tasks:
□ List all active chats
□ Show unread count per chat
□ Quick reply templates
□ Switch between chats
□ Real-time message updates
```

**Expected Time:** 5-7 days  
**Priority:** MEDIUM

---

### ⚪ **PHASE 6: Advanced Features** (Week 6-8)
**Goal:** Polish and production readiness

#### **Step 6.1: Subscription Management**
```bash
Files:
- backend/src/models/subscriptionPlanModel.js (NEW)
- backend/src/controllers/subscription/* (NEW)

Tasks:
□ Define subscription plans
□ Payment gateway integration (Razorpay/Stripe)
□ Usage limit enforcement
□ Billing cycle management
```

#### **Step 6.2: Analytics Dashboard**
```bash
Files:
- backend/src/controllers/analytics/* (NEW)
- frontend/src/pages/dashboard/AnalyticsDashboard.jsx (NEW)

Tasks:
□ Clinic statistics
□ Doctor performance metrics
□ Patient flow analysis
□ Revenue tracking (if applicable)
```

#### **Step 6.3: Mobile PWA**
```bash
Files:
- frontend/public/manifest.json (NEW)
- frontend/public/service-worker.js (NEW)

Tasks:
□ Add PWA manifest
□ Configure service worker
□ Install prompt
□ Offline support
```

**Expected Time:** 7-10 days  
**Priority:** LOW (nice to have)

---

## 🎯 Recommended Implementation Order

### **Week 1-2: Foundation**
```
Day 1-2:  Phase 1.1-1.3 (Models)
Day 3-4:  Phase 1.4-1.5 (Clinic registration + Seeds)
Day 5-7:  Phase 1.6 (Add clinic filtering everywhere)
Day 8-10: Testing & bug fixes
```

### **Week 2-3: Core Features**
```
Day 11-12: Phase 2.1-2.2 (Tracking links)
Day 13-14: Phase 2.3-2.4 (Public tracking page)
Day 15-16: Phase 3.1-3.3 (Notifications)
Day 17-18: Testing tracking + notifications
```

### **Week 3-4: Real-time**
```
Day 19-20: Phase 4.1-4.2 (WebSocket backend)
Day 21-22: Phase 4.3-4.4 (Queue calculator)
Day 23-24: Phase 4.5-4.6 (Frontend integration)
Day 25-26: Testing real-time updates
```

### **Week 4-5: Chat**
```
Day 27-28: Phase 5.1-5.2 (Chat backend)
Day 29-30: Phase 5.3 (WebSocket chat)
Day 31-32: Phase 5.4-5.5 (Chat UI)
Day 33-34: Testing chat system
```

### **Week 5+: Polish**
```
Day 35+: Phase 6 (Advanced features)
Testing, optimization, deployment prep
```

---

## ⚠️ Critical Rules to Follow

### **1. ALWAYS Filter by clinicId**
```javascript
// ❌ NEVER do this
const tokens = await Token.find({ doctorId });

// ✅ ALWAYS do this
const tokens = await Token.find({ 
  clinicId: req.user.clinicId,
  doctorId 
});
```

### **2. Test Isolation Thoroughly**
```
✓ User from Clinic A cannot see Clinic B data
✓ Receptionist can only manage their clinic's queue
✓ Doctor can only see their clinic's patients
✓ Patient can only see their own token
```

### **3. Implement Features Incrementally**
```
Don't build everything at once!
✓ Build Phase 1 completely → Test
✓ Build Phase 2 completely → Test
✓ Continue sequentially
```

### **4. Maintain Backward Compatibility**
```
When modifying existing files:
✓ Don't break existing functionality
✓ Add new fields with defaults
✓ Update migrations if needed
```

---

## 📦 New Dependencies Needed

### **Backend:**
```json
{
  "socket.io": "^4.6.0",
  "nanoid": "^5.0.4",
  "twilio": "^4.20.0",
  "@green-api/whatsapp-api-client": "^0.5.0",
  "stripe": "^14.0.0",  // or razorpay
  "bull": "^4.12.0",  // for background jobs
  "redis": "^4.6.0"  // for scaling WebSocket
}
```

### **Frontend:**
```json
{
  "socket.io-client": "^4.6.0",
  "react-toastify": "^10.0.0",  // for notifications
  "dnd-kit": "^6.0.0",  // for drag-drop queue
  "recharts": "^2.10.0"  // for analytics
}
```

---

## 🔄 Migration Strategy

### **For Existing Data:**
```javascript
// Migration script: backend/src/migrations/addClinicToExisting.js

// 1. Create a default clinic
const defaultClinic = await Clinic.create({
  name: 'Default Clinic',
  slug: 'default-clinic',
  owner: adminUser._id,
  // ...other fields
});

// 2. Update all existing users
await User.updateMany(
  { clinicId: { $exists: false } },
  { clinicId: defaultClinic._id }
);

// 3. Update all existing tokens
await Token.updateMany(
  { clinicId: { $exists: false } },
  { clinicId: defaultClinic._id }
);
```

---

## 📝 Next Immediate Steps (START HERE)

### **Right Now - Day 1:**

**1. Install Dependencies**
```bash
cd backend
npm install socket.io nanoid

cd ../frontend
npm install socket.io-client react-toastify
```

**2. Create Clinic Model**
```bash
# Create file: backend/src/models/clinicModel.js
# Copy schema from production_requirements.md
```

**3. Update User Model**
```bash
# Open: backend/src/models/userModel.js
# Add: clinicId field before role field
```

**4. Update Token Model**
```bash
# Open: backend/src/models/tokenModel.js
# Add: clinicId, trackingSlug, patientInfo, queuePosition
```

**5. Test Database Connection**
```bash
# Run seed script to test new models
cd backend
npm run seed
```

---

This is your complete roadmap. Start with Phase 1, complete it fully, test it, then move to Phase 2. Do NOT skip phases!
