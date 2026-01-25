# MediQueue - Multi-Clinic SaaS Production Requirements

## 🏥 Core Business Model

### **Multi-Tenant SaaS Platform**

MediQueue is a **multi-clinic Software-as-a-Service (SaaS)** platform where:
- ✅ **Multiple independent clinics** can subscribe and use the service
- ✅ **Each clinic operates in complete isolation** (data privacy)
- ✅ **Each doctor in a clinic** has their own separate queue
- ✅ **Patients track their position** in their specific doctor's queue Only
- ✅ **Receptionist sends tracking link** to patient after creating token
- ✅ **Real-time updates** via WebSocket for all stakeholders

```
┌────────────────────────────────────────────────────────────┐
│              MEDIQUEUE PLATFORM (SaaS)                     │
└────────────────────────────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  CLINIC A    │    │  CLINIC B    │    │  CLINIC C    │
│  City Clinic │    │  Health Care │    │  Metro Clinic│
│              │    │              │    │              │
│ • Dr. Smith  │    │ • Dr. Patel  │    │ • Dr. Kumar  │
│ • Dr. Jones  │    │ • Dr. Shah   │    │ • Dr. Singh  │
│              │    │              │    │ • Dr. Gupta  │
│ 2 Recepts    │    │ 1 Recept     │    │ 3 Recepts    │
└──────────────┘    └──────────────┘    └──────────────┘
       │                   │                   │
  (isolated)          (isolated)          (isolated)
       │                   │                   │
  Own queue           Own queue           Own queue
  Own patients        Own patients        Own patients
  Own data            Own data            Own data
```

---

## 🔐 Multi-Clinic Isolation

### Data Isolation Rules

```javascript
// EVERY database query MUST include clinicId filter

// ❌ WRONG - Can see all doctors across all clinics
const doctors = await User.find({ role: 'DOCTOR' });

// ✅ CORRECT - Only doctors from THIS clinic
const doctors = await User.find({ 
  role: 'DOCTOR',
  clinicId: currentClinicId  // MANDATORY
});

// ❌ WRONG - Can see all tokens
const tokens = await Token.find({ doctorId: doctorId });

// ✅ CORRECT - Only tokens for this clinic's doctor
const tokens = await Token.find({ 
  doctorId: doctorId,
  clinicId: currentClinicId,  // MANDATORY
  tokenDate: today
});
```

### Clinic-Specific Features

**Each clinic has:**
- ✅ Unique subdomain: `cityclinic.mediqueue.com`
- ✅ Custom branding (logo, colors)
- ✅ Independent user base (doctors, receptionists)
- ✅ Separate patient queues per doctor
- ✅ Own subscription & billing
- ✅ Isolated analytics & reports

---

## 🎫 Token Creation & Link Sharing Flow

### Complete Flow: Receptionist Creates Token → Patient Tracks

```
STEP 1: RECEPTIONIST CREATES TOKEN
┌────────────────────────────────────────┐
│ RECEPTIONIST DASHBOARD                 │
│ (City Clinic - logged in as Sarah)    │
│                                        │
│ [Create New Token] ← Click             │
└────────────────────────────────────────┘
        ↓
┌────────────────────────────────────────┐
│ TOKEN CREATION FORM                    │
│                                        │
│ Patient Details:                       │
│ • Name: Alice Brown                    │
│ • Phone: +91 98765 43210               │
│ • Email: alice@email.com (optional)    │
│                                        │
│ Doctor Selection:                      │
│ • [Dropdown] Dr. Smith ✓               │
│   (Only shows doctors from City Clinic)│
│                                        │
│ Reason: General checkup                │
│ Priority: ○ Normal ● Urgent            │
│                                        │
│ Send Notifications:                    │
│ ☑ WhatsApp  ☑ SMS                      │
│                                        │
│ [Create Token & Send Link]             │
└────────────────────────────────────────┘
        ↓
SYSTEM CREATES TOKEN
{
  tokenId: "tok_abc123",
  tokenNumber: 5,  // 5th token for Dr. Smith today
  clinicId: "clinic_cityClinic",
  doctorId: "doc_smith_001",
  patientId: "pat_alice_001",
  status: "WAITING",
  tokenDate: "2026-01-10",
  queuePosition: 5,
  trackingLink: "https://mediqueue.com/track/tok_abc123"
}
        ↓
STEP 2: SYSTEM SENDS NOTIFICATIONS
┌────────────────────────────────────────┐
│ WhatsApp to +91 98765 43210:           │
│                                        │
│ 🏥 City Clinic                         │
│ Your Token: #5                         │
│ Doctor: Dr. Smith                      │
│ Status: WAITING (4 ahead of you)       │
│                                        │
│ Track live:                            │
│ https://mediqueue.com/track/tok_abc123 │
│                                        │
│ Estimated wait: ~32 minutes            │
└────────────────────────────────────────┘
        ↓
STEP 3: PATIENT CLICKS LINK
┌────────────────────────────────────────┐
│ Opens in browser (mobile/desktop)      │
│ NO LOGIN REQUIRED ✓                    │
│                                        │
│ URL: mediqueue.com/track/tok_abc123    │
│ → Extracts tokenId from URL            │
│ → Fetches token data from API          │
│ → Connects to WebSocket                │
│ → Shows LIVE tracking page             │
└────────────────────────────────────────┘
```

---

## 📱 Patient View: Doctor-Specific Queue Only

### What Patient Sees (Live Tracking Page)

```
┌─────────────────────────────────────────────────────────┐
│ 🏥 CITY CLINIC                                          │
│ 123 Main Street, Delhi - 110001                         │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                         │
│ 👨‍⚕️ DR. RAJESH SMITH - GENERAL PHYSICIAN                │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                         │
│ ┌─────────────────────────────────────────────────┐   │
│ │           YOUR TOKEN: #5                         │   │
│ │     ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━          │   │
│ │                                                  │   │
│ │  Status: 🟡 WAITING                              │   │
│ │  Your Position: 3 of 8                           │   │
│ │  ━━━━━━━━━━━━━━━━━                             │   │
│ │  3 patients ahead of you                         │   │
│ │  🔴 LIVE UPDATES                                 │   │
│ └─────────────────────────────────────────────────┘   │
│                                                         │
│ 📊 DR. SMITH'S QUEUE TODAY (Real-time)                  │
│ ┌─────────────────────────────────────────────────┐   │
│ │                                                  │   │
│ │  🟢 IN PROGRESS                                  │   │
│ │  ├─ Token #2 - Currently consulting (8 mins)    │   │
│ │                                                  │   │
│ │  🟡 WAITING                                      │   │
│ │  ├─ Token #3 - Next (You'll be after this)      │   │
│ │  ├─ Token #4 - 2nd in line                      │   │
│ │  ├─ Token #5 - YOU ARE HERE ← 👤                │   │
│ │  ├─ Token #6                                    │   │
│ │  ├─ Token #7                                    │   │
│ │  └─ Token #8                                    │   │
│ │                                                  │   │
│ │  ✓ COMPLETED TODAY: 15 patients                 │   │
│ │                                                  │   │
│ └─────────────────────────────────────────────────┘   │
│                                                         │
│ ⏰ YOUR ESTIMATED TIME                                  │
│ ┌─────────────────────────────────────────────────┐   │
│ │  Wait time: ~24 minutes 🔄                       │   │
│ │  Expected at: 11:35 AM                           │   │
│ │                                                  │   │
│ │  Calculation:                                    │   │
│ │  • Current: #2 finishing in ~8 mins             │   │
│ │  • Token #3: ~8 mins                            │   │
│ │  • Token #4: ~8 mins                            │   │
│ │  • Then YOU: Token #5                           │   │
│ │                                                  │   │
│ │  Updates automatically every 30 seconds         │   │
│ └─────────────────────────────────────────────────┘   │
│                                                         │
│ 💬 CHAT WITH CLINIC                          🔴 1      │
│ [Chat interface here - specific to this token]         │
│                                                         │
│ 🔔 NOTIFICATION PREFERENCES                             │
│ [Notification settings here]                            │
└─────────────────────────────────────────────────────────┘
```

### Key Points:

1. **Patient ONLY sees:**
   - ✅ Their own token (#5)
   - ✅ Their specific doctor's queue (Dr. Smith only)
   - ✅ How many patients ahead of them
   - ✅ Real-time position in THIS doctor's queue
   - ❌ **NOT other doctors' queues in the same clinic**
   - ❌ **NOT other clinics' data**

2. **Real-time Updates:**
   - When Token #2 completes → Position changes: 3→2
   - When Token #3 starts → Position updates automatically
   - All via WebSocket (no page refresh needed)

3. **Clinic Branding:**
   - Shows clinic name and address
   - Shows doctor's name and specialty
   - Clinic logo (if uploaded)

---

## 🔄 Updated Database Schema (Multi-Clinic)

### Token Model (Enhanced)

```javascript
const tokenSchema = new mongoose.Schema({
  // ============================================
  // MULTI-CLINIC IDENTIFICATION
  // ============================================
  clinicId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Clinic',
    required: true,
    index: true  // CRITICAL for isolation
  },

  // ============================================
  // CORE IDENTIFIERS
  // ============================================
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false  // Can be null if patient not registered
  },

  // ============================================
  // TOKEN NUMBERING (per doctor per day)
  // ============================================
  tokenNumber: {
    type: Number,
    required: true
    // E.g., Dr. Smith's tokens today: 1, 2, 3, 4, 5...
    // Dr. Jones' tokens today: 1, 2, 3... (separate numbering)
  },

  // ============================================
  // TOKEN DATE (for daily reset)
  // ============================================
  tokenDate: {
    type: Date,
    required: true,
    default: () => {
      const today = new Date();
      return new Date(today.getFullYear(), today.getMonth(), today.getDate());
    }
  },

  // ============================================
  // PATIENT INFORMATION (if not registered user)
  // ============================================
  patientInfo: {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    reasonForVisit: { type: String }
  },

  // ============================================
  // STATUS & QUEUE POSITION
  // ============================================
  status: {
    type: String,
    enum: ['WAITING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    default: 'WAITING'
  },

  queuePosition: {
    type: Number,
    // Position in THIS doctor's queue for TODAY
    // E.g., 1 = next, 2 = second, 3 = third, etc.
  },

  // ============================================
  // TRACKING LINK
  // ============================================
  trackingLink: {
    type: String,
    unique: true,
    required: true
    // Format: https://mediqueue.com/track/[unique-hash]
    // This link is sent to patient via WhatsApp/SMS
  },

  trackingSlug: {
    type: String,
    unique: true,
    index: true
    // Short unique identifier for URL
    // E.g., "abc123xyz" → mediqueue.com/track/abc123xyz
  },

  // ============================================
  // TIME TRACKING
  // ============================================
  expectedWaitMinutes: {
    type: Number,
    // Calculated based on queue position and avg consultation time
  },

  expectedStartTime: {
    type: Date,
    // When this patient is expected to be called
  },

  actualStartTime: {
    type: Date,
    // When consultation actually started
  },

  actualEndTime: {
    type: Date,
    // When consultation actually ended
  },

  // ============================================
  // NOTIFICATIONS
  // ============================================
  notificationPreferences: {
    whatsapp: { type: Boolean, default: true },
    sms: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    
    triggers: {
      tokensAway: { type: Number, default: 2 },  // Notify when 2 tokens away
      minutesBefore: { type: Number, default: 15 }, // Notify 15 mins before
      nextInLine: { type: Boolean, default: true },
      statusChanges: { type: Boolean, default: true }
    }
  },

  notificationsSent: [{
    type: { type: String }, // 'CREATED', 'POSITION_CHANGED', 'NEXT_UP', etc.
    method: { type: String }, // 'WHATSAPP', 'SMS', 'EMAIL'
    status: { type: String }, // 'SENT', 'DELIVERED', 'FAILED'
    sentAt: { type: Date }
  }],

  // ============================================
  // CHAT
  // ============================================
  chatMessages: {
    type: Number,
    default: 0
  },

  lastMessageAt: Date,

  unreadMessages: {
    type: Number,
    default: 0
  },

  // ============================================
  // CANCELLATION
  // ============================================
  cancelReason: String,
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  // ============================================
  // METADATA
  // ============================================
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',  // Receptionist who created this token
    required: true
  },

  priority: {
    type: String,
    enum: ['NORMAL', 'URGENT'],
    default: 'NORMAL'
  }

}, { 
  timestamps: true 
});

// ============================================
// INDEXES (Critical for Performance)
// ============================================

// Get all tokens for a specific doctor on a specific date in a specific clinic
tokenSchema.index({ 
  clinicId: 1, 
  doctorId: 1, 
  tokenDate: 1, 
  createdAt: 1 
});

// Find next WAITING token efficiently
tokenSchema.index({ 
  clinicId: 1,
  doctorId: 1, 
  status: 1, 
  queuePosition: 1 
});

// Unique token number per doctor per day per clinic
tokenSchema.index({ 
  clinicId: 1,
  doctorId: 1, 
  tokenDate: 1, 
  tokenNumber: 1 
}, { 
  unique: true 
});

// Fast tracking link lookup (public access)
tokenSchema.index({ trackingSlug: 1 }, { unique: true });

// Clinic isolation - EVERY query must filter by clinicId
tokenSchema.index({ clinicId: 1 });
```

### Clinic Model

```javascript
const clinicSchema = new mongoose.Schema({
  // ============================================
  // CLINIC IDENTIFICATION
  // ============================================
  clinicId: {
    type: String,
    unique: true,
    required: true
    // E.g., "clinic_cityClinic_delhi"
  },

  // ============================================
  // BASIC INFORMATION
  // ============================================
  name: {
    type: String,
    required: true
    // E.g., "City Clinic"
  },

  slug: {
    type: String,
    unique: true,
    required: true
    // E.g., "city-clinic" → cityclinic.mediqueue.com
  },

  // ============================================
  // CONTACT & ADDRESS
  // ============================================
  contact: {
    phone: { type: String, required: true },
    email: { type: String, required: true },
    website: String
  },

  address: {
    street: String,
    city: { type: String, required: true },
    state: { type: String, required: true },
    country: { type: String, default: 'India' },
    pincode: String
  },

  // ============================================
  // OWNERSHIP
  // ============================================
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
    // First doctor who subscribed (clinic owner)
  },

  // ============================================
  // SUBSCRIPTION
  // ============================================
  subscriptionTier: {
    type: String,
    enum: ['FREE_TRIAL', 'BASIC', 'PRO', 'ENTERPRISE'],
    default: 'FREE_TRIAL'
  },

  subscriptionStatus: {
    type: String,
    enum: ['ACTIVE', 'EXPIRED', 'CANCELLED', 'SUSPENDED'],
    default: 'ACTIVE'
  },

  subscriptionStartDate: Date,
  subscriptionExpiryDate: Date,

  // ============================================
  // LIMITS (based on subscription tier)
  // ============================================
  limits: {
    maxDoctors: { type: Number, default: 1 },
    maxReceptionists: { type: Number, default: 2 },
    maxTokensPerMonth: { type: Number, default: 50 },
    smsNotifications: { type: Number, default: 100 },
    whatsappNotifications: { type: Number, default: 100 }
  },

  // Current usage (tracked monthly)
  usage: {
    doctors: { type: Number, default: 0 },
    receptionists: { type: Number, default: 0 },
    tokensThisMonth: { type: Number, default: 0 },
    smsThisMonth: { type: Number, default: 0 },
    whatsappThisMonth: { type: Number, default: 0 }
  },

  // ============================================
  // SETTINGS
  // ============================================
  settings: {
    workingHours: {
      monday: { open: '09:00', close: '18:00', closed: false },
      tuesday: { open: '09:00', close: '18:00', closed: false },
      wednesday: { open: '09:00', close: '18:00', closed: false },
      thursday: { open: '09:00', close: '18:00', closed: false },
      friday: { open: '09:00', close: '18:00', closed: false },
      saturday: { open: '09:00', close: '14:00', closed: false },
      sunday: { closed: true }
    },
    
    servicesOffered: [String],
    
    defaultConsultationMinutes: {
      type: Number,
      default: 10
    }
  },

  // ============================================
  // BRANDING
  // ============================================
  branding: {
    logo: String,  // URL to uploaded logo
    primaryColor: { type: String, default: '#0891b2' },
    secondaryColor: { type: String, default: '#3b82f6' }
  },

  // ============================================
  // STATUS
  // ============================================
  isActive: {
    type: Boolean,
    default: true
  },

  isVerified: {
    type: Boolean,
    default: false
  }

}, { timestamps: true });

// ============================================
// INDEXES
// ============================================
clinicSchema.index({ slug: 1 }, { unique: true });
clinicSchema.index({ owner: 1 });
clinicSchema.index({ subscriptionStatus: 1 });
```

---

## 🔐 Clinic Isolation in Practice

### Backend API Example

```javascript
// ============================================
// GET TOKENS FOR A DOCTOR (Receptionist API)
// ============================================
router.get('/api/receptionist/queue/:doctorId', verifyToken, async (req, res) => {
  try {
    const { doctorId } = req.params;
    const receptionistClinicId = req.user.clinicId;  // From JWT

    // Verify doctor belongs to same clinic
    const doctor = await User.findOne({
      _id: doctorId,
      clinicId: receptionistClinicId,  // CRITICAL: Clinic isolation
      role: 'DOCTOR'
    });

    if (!doctor) {
      return res.status(403).json({ 
        message: 'Access denied: Doctor not in your clinic' 
      });
    }

    // Get today's tokens for THIS doctor in THIS clinic
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tokens = await Token.find({
      clinicId: receptionistClinicId,  // MANDATORY
      doctorId: doctorId,
      tokenDate: { $gte: today }
    }).populate('patientId', 'username email phone')
      .sort({ queuePosition: 1 });

    res.json({
      success: true,
      data: {
        doctor: {
          name: doctor.username,
          specialty: doctor.specialty
        },
        queue: {
          waiting: tokens.filter(t => t.status === 'WAITING'),
          inProgress: tokens.filter(t => t.status === 'IN_PROGRESS'),
          completed: tokens.filter(t => t.status === 'COMPLETED'),
          cancelled: tokens.filter(t => t.status === 'CANCELLED')
        }
      }
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ============================================
// PATIENT TRACKING (Public API - No Auth)
// ============================================
router.get('/api/public/track/:trackingSlug', async (req, res) => {
  try {
    const { trackingSlug } = req.params;

    // Find token by tracking slug
    const token = await Token.findOne({ trackingSlug })
      .populate('doctorId', 'username specialty averageConsultationMinutes')
      .populate('clinicId', 'name address contact branding');

    if (!token) {
      return res.status(404).json({ message: 'Token not found' });
    }

    // Get ALL tokens for THIS doctor TODAY (for queue view)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const doctorQueue = await Token.find({
      clinicId: token.clinicId,  // Same clinic
      doctorId: token.doctorId,  // Same doctor
      tokenDate: { $gte: today },
      status: { $in: ['WAITING', 'IN_PROGRESS'] }
    }).sort({ queuePosition: 1 });

    // Calculate position
    const myPosition = doctorQueue.findIndex(
      t => t._id.toString() === token._id.toString()
    ) + 1;

    res.json({
      success: true,
      data: {
        token: {
          tokenNumber: token.tokenNumber,
          status: token.status,
          queuePosition: myPosition,
          totalInQueue: doctorQueue.length
        },
        doctor: {
          name: token.doctorId.username,
          specialty: token.doctorId.specialty,
          avgConsultationMinutes: token.doctorId.averageConsultationMinutes
        },
        clinic: {
          name: token.clinicId.name,
          address: token.clinicId.address,
          phone: token.clinicId.contact.phone,
          logo: token.clinicId.branding.logo
        },
        queue: {
          ahead: myPosition - 1,
          total: doctorQueue.length,
          completedToday: await Token.countDocuments({
            clinicId: token.clinicId,
            doctorId: token.doctorId,
            tokenDate: { $gte: today },
            status: 'COMPLETED'
          }),
          // Show queue positions (for transparency)
          positions: doctorQueue.map((t, index) => ({
            position: index + 1,
            tokenNumber: t.tokenNumber,
            status: t.status,
            isYou: t._id.toString() === token._id.toString()
          }))
        }
      }
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});
```

---

## 🚀 Implementation Priority (Updated)

### Phase 1: Multi-Clinic Foundation (Week 1-2)
- [ ] Clinic registration & onboarding
- [ ] Clinic data model
- [ ] Clinic-based user isolation
- [ ] Subdomain/slug routing
- [ ] Subscription tier system
- [ ] Usage limits enforcement

### Phase 2: Token System with Tracking Links (Week 2-3)
- [ ] Enhanced token model (with tracking links)
- [ ] Token creation by receptionist
- [ ] Unique tracking slug generation
- [ ] Public tracking page (no auth)
- [ ] Link sharing via WhatsApp/SMS
- [ ] Doctor-specific queue display

### Phase 3: WebSocket Real-time Updates (Week 3-4)
- [ ] Socket.io server setup
- [ ] Clinic/doctor room isolation
- [ ] Real-time position updates
- [ ] Live queue recalculation
- [ ] Patient tracking page WebSocket integration

### Phase 4: Chat System (Week 4-5)
- [ ] 1-to-1 patient-receptionist chat
- [ ] Message persistence
- [ ] Quick replies
- [ ] Typing indicators
- [ ] Read receipts

### Phase 5: Notifications (Week 5-6)
- [ ] WhatsApp Business API
- [ ] SMS gateway
- [ ] Notification preferences
- [ ] Triggered notifications

### Phase 6: Production Deployment (Week 6-8)
- [ ] Performance optimization
- [ ] Security hardening
- [ ] Monitoring & logging
- [ ] Backup & disaster recovery
- [ ] Load testing

---

This document now clearly reflects the **multi-clinic SaaS architecture** where:
1. ✅ Many clinics can subscribe to the service
2. ✅ Each clinic operates in complete isolation
3. ✅ Receptionist creates token and sends tracking link
4. ✅ Patient sees only their doctor's queue in real-time
5. ✅ Complete data privacy and security
