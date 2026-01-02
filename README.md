# MediQ - Healthcare Queue Management System

> **Smart Health. Zero Time Waste.** - Revolutionizing healthcare with intelligent queue management to reduce waiting times and eliminate hassle in the healthcare system.

## 📋 Table of Contents
- [Project Overview](#project-overview)
- [Technology Stack](#technology-stack)
- [Project Architecture](#project-architecture)
- [Project Structure](#project-structure)
- [Dependencies Explained](#dependencies-explained)
- [Setup Instructions](#setup-instructions)
- [API Documentation](#api-documentation)
- [Authentication Flow](#authentication-flow)
- [Features Implemented](#features-implemented)
- [Environment Variables](#environment-variables)
- [Contact Information](#contact-information)

---

## 🎯 Project Overview

**MediQ** is a full-stack MERN (MongoDB, Express, React, Node.js) application designed to reduce patient waiting anxiety and optimize hospital/clinic operations through:
- Real-time queue tracking
- Digital check-in system
- Smart notifications
- Accurate wait time estimates
- Doctor availability scheduling

### Role-Based Access Control
The application implements comprehensive role-based access control with four distinct user roles:
- **ADMIN**: System administration and user management
- **RECEPTIONIST**: Patient check-in and queue management
- **DOCTOR**: Medical consultations and patient records
- **PATIENT**: Appointment booking and status tracking (read-only)

### Vision
Transform healthcare delivery by creating seamless, efficient systems with zero waiting anxiety and minimal waste, powered by intelligent technology.

---

## 🛠 Technology Stack

### Frontend
```
React 19.2.0        - UI Library
Vite 7.2.4          - Build tool & dev server
Tailwind CSS 4.1.18 - Utility-first CSS framework
React Router DOM    - Client-side routing
Axios               - HTTP client
React Hot Toast     - Toast notifications
```

### Backend
```
Node.js             - JavaScript runtime
Express 4.22.1      - Web framework
MongoDB             - NoSQL database
Mongoose 9.1.0      - MongoDB ODM
JWT                 - Authentication tokens
bcryptjs 3.0.3      - Password hashing
```

### Development Tools
```
Nodemon             - Auto-restart server
ESLint              - Code linting
Vite HMR            - Hot Module Replacement
```

---

## 🏗 Project Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT SIDE                              │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  React Application (Port 5173)                            │  │
│  │  ├─ Components (Home, Login, Signup, Dashboard, etc)     │  │
│  │  ├─ React Router (Client-side routing)                   │  │
│  │  ├─ Axios (HTTP requests)                                │  │
│  │  └─ Tailwind CSS (Styling)                               │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↕ HTTP + Cookies (JWT)
┌─────────────────────────────────────────────────────────────────┐
│                         SERVER SIDE                              │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  Express Server (Port 5000)                               │  │
│  │  ├─ Routes (Auth, Admin, Receptionist, Doctor, Patient)     │  │
│  │  ├─ Controllers (Business logic)                         │  │
│  │  ├─ Middlewares (Auth, Role-based authorization, CORS)     │  │
│  │  └─ Models (User schema)                                 │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↕ Mongoose ODM
┌─────────────────────────────────────────────────────────────────┐
│                    DATABASE LAYER                                │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  MongoDB (Cloud/Local)                                    │  │
│  │  └─ Collections: users (with role-based fields)          │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
MediQ/
├── frontend/                    # React frontend application
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── Home.jsx        # Landing page (public)
│   │   │   ├── Login.jsx       # Login page (public)
│   │   │   ├── Signup.jsx      # Signup page (public)
│   │   │   ├── Dashboard.jsx   # User dashboard (protected)
│   │   │   ├── UpdateProfile.jsx # Profile details (protected)
│   │   │   ├── ProtectedRoute.jsx # Route guard component
│   │   │   ├── Profile.jsx     # Legacy profile (deprecated)
│   │   │   ├── ProfileDetails.jsx # Legacy details (deprecated)
│   │   │   ├── AdminDashboard.jsx    # Admin dashboard (role-protected)
│   │   │   ├── ReceptionistDashboard.jsx # Receptionist dashboard (role-protected)
│   │   │   ├── DoctorDashboard.jsx    # Doctor dashboard (role-protected)
│   │   │   └── PatientDashboard.jsx   # Patient dashboard (role-protected)
│   │   ├── contexts/
│   │   │   └── UserContext.jsx       # User state management
│   │   ├── App.jsx             # Main app component with routing
│   │   ├── main.jsx            # React entry point
│   │   └── index.css           # Global styles
│   ├── public/                 # Static assets
│   ├── .env                    # Environment variables
│   ├── vite.config.js          # Vite configuration
│   ├── package.json            # Frontend dependencies
│   └── tailwind.config.js      # Tailwind CSS config (auto-generated)
│
├── backend/                    # Express backend application
│   ├── src/
│   │   ├── config/
│   │   │   └── dbConfig.js     # MongoDB connection setup
│   │   ├── controllers/
│   │   │   └── auth/           # Authentication controllers
│   │   │       ├── signupController.js
│   │   │       ├── loginController.js
│   │   │       ├── logoutController.js
│   │   │       └── getUserController.js
│   │   ├── middlewares/
│   │   │   ├── auth.js         # JWT verification middleware
│   │   │   └── roleAuth.js     # Role-based authorization middleware
│   │   ├── models/
│   │   │   └── userModel.js    # User schema definition
│   │   ├── routes/
│   │   │   ├── authRoutes.js   # Authentication routes
│   │   │   ├── adminRoutes.js  # Admin-only routes
│   │   │   ├── receptionistRoutes.js # Receptionist-only routes
│   │   │   ├── doctorRoutes.js # Doctor-only routes
│   │   │   └── patientRoutes.js # Patient-only routes
│   │   ├── utils/
│   │   │   └── roles.js        # Role definitions and constants
│   │   └── index.js            # Server entry point
│   ├── .env                    # Environment variables
│   └── package.json            # Backend dependencies
│
├── .gitignore                  # Git ignore rules
└── README.md                   # This file
```

---

## 📦 Dependencies Explained

### Frontend Dependencies

#### **Core Dependencies** (`dependencies`)

1. **react** (19.2.0) & **react-dom** (19.2.0)
   - **What**: JavaScript library for building user interfaces
   - **Why**: Component-based architecture, virtual DOM for performance, huge ecosystem
   - **Used for**: All UI components, state management, rendering

2. **react-router-dom** (7.11.0)
   - **What**: Routing library for React
   - **Why**: Enables client-side routing without page refreshes
   - **Used for**: Navigation between pages (`/`, `/login`, `/signup`, `/dashboard`, `/profile`)

3. **axios** (1.13.2)
   - **What**: Promise-based HTTP client
   - **Why**: Easier than fetch API, automatic JSON transformation, interceptors support
   - **Used for**: API calls to backend (login, signup, get user data)
   - **Configuration**: `withCredentials: true` for sending cookies

4. **react-hot-toast** (2.6.0)
   - **What**: Lightweight toast notification library
   - **Why**: Better UX for showing success/error messages
   - **Used for**: Login success, errors, logout notifications

#### **Dev Dependencies** (`devDependencies`)

5. **vite** (7.2.4) & **@vitejs/plugin-react** (5.1.1)
   - **What**: Next-generation build tool
   - **Why**: 
     - Lightning-fast Hot Module Replacement (HMR)
     - Faster cold starts than webpack
     - Optimized production builds
     - Native ES modules support
   - **Used for**: Development server, building production bundle

6. **tailwindcss** (4.1.18) & **@tailwindcss/vite** (4.1.18)
   - **What**: Utility-first CSS framework
   - **Why**:
     - Rapid UI development
     - Consistent design system
     - Smaller bundle size (purges unused CSS)
     - No need to write custom CSS
   - **Used for**: All styling (buttons, forms, layouts, gradients)

7. **eslint** & related plugins
   - **What**: JavaScript linting tool
   - **Why**: Code quality, catch errors, enforce standards
   - **Plugins**: React-specific rules, hooks rules

---

### Backend Dependencies

#### **Core Dependencies** (`dependencies`)

1. **express** (4.22.1)
   - **What**: Minimal and flexible Node.js web framework
   - **Why**: 
     - Simple routing
     - Middleware support
     - Large ecosystem
     - Industry standard
   - **Used for**: REST API, handling HTTP requests, routing

2. **mongoose** (9.1.0)
   - **What**: MongoDB Object Data Modeling (ODM) library
   - **Why**:
     - Schema-based data modeling
     - Built-in validation
     - Middleware (hooks)
     - Query building
   - **Used for**: 
     - Defining User schema
     - Database operations (CRUD)
     - Data validation

3. **bcryptjs** (3.0.3)
   - **What**: Password hashing library
   - **Why**:
     - **Security**: Never store plain-text passwords
     - One-way hashing (cannot reverse)
     - Salt rounds for complexity
   - **Used for**: 
     - Hashing passwords during signup
     - Comparing passwords during login
   - **Configuration**: 10 salt rounds

4. **jsonwebtoken** (9.0.3)
   - **What**: JSON Web Token implementation
   - **Why**:
     - **Stateless authentication** (no server-side sessions)
     - Secure (signed with secret key)
     - Contains user data (id, email, username)
     - Time-limited (expires in 24h)
   - **Used for**: Creating and verifying auth tokens

5. **cookie-parser** (1.4.7)
   - **What**: Parse Cookie header
   - **Why**: Access cookies in Express middleware
   - **Used for**: Reading JWT token from cookies

6. **cors** (2.8.5)
   - **What**: Cross-Origin Resource Sharing middleware
   - **Why**: 
     - Enable frontend (port 5173) to call backend (port 5000)
     - Security (only allow specific origins)
   - **Configuration**: 
     ```javascript
     origin: 'http://localhost:5173',
     credentials: true
     ```

7. **dotenv** (17.2.3)
   - **What**: Load environment variables from `.env` file
   - **Why**: 
     - Keep secrets out of code
     - Different configs for dev/prod
   - **Used for**: PORT, MONGO_URI, TOKEN_SECRET

#### **Dev Dependencies** (`devDependencies`)

8. **nodemon** (3.1.11)
   - **What**: Auto-restart server on file changes
   - **Why**: Better development experience
   - **Used for**: `npm run dev` command

---

## 🔧 Setup Instructions

### Prerequisites
```bash
Node.js 18+ installed
MongoDB installed or MongoDB Atlas account
Git installed
```

### 1. Clone Repository
```bash
git clone <your-repo-url>
cd MediQ
```

### 2. Backend Setup
```bash
cd backend
npm install

# Create .env file
echo "PORT=5000
MONGO_URI=your_mongodb_connection_string
TOKEN_SECRET=your_super_secret_key_here
NODE_ENV=development" > .env

# Start development server
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install

# Create .env file
echo "VITE_API_URL=http://localhost:5000/api" > .env

# Start development server
npm run dev
```

### 4. Access Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **API Test**: http://localhost:5000/api (should show "MERN Auth API is running!")

---

## 🔌 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Endpoints

#### 1. **User Signup**
```http
POST /users/signup
Content-Type: application/json

Request Body:
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123"
}

Response (201):
{
  "success": true,
  "message": "User created successfully",
  "user": {
    "id": "user_id",
    "username": "johndoe",
    "email": "john@example.com"
  }
}
```

#### 2. **User Login**
```http
POST /users/login
Content-Type: application/json

Request Body:
{
  "email": "john@example.com",
  "password": "password123"
}

Response (200):
{
  "success": true,
  "message": "Login successful",
  "user": {
    "id": "user_id",
    "username": "johndoe",
    "email": "john@example.com"
  }
}

Sets Cookie: token=<jwt_token>; HttpOnly; Path=/
```

#### 3. **Get User Profile** 🔒 (Protected)
```http
GET /users/me
Cookie: token=<jwt_token>

Response (200):
{
  "success": true,
  "data": {
    "_id": "user_id",
    "username": "johndoe",
    "email": "john@example.com",
    "isVerified": false,
    "isAdmin": false,
    "createdAt": "2025-12-30T10:00:00.000Z"
  }
}
```

#### 4. **User Logout**
```http
GET /users/logout

Response (200):
{
  "success": true,
  "message": "Logged out successfully"
}

Clears Cookie: token
```

#### 5. **Admin Dashboard** 🔒 (ADMIN only)
```http
GET /admin/dashboard
Cookie: token=<jwt_token>

Response (200):
{
  "success": true,
  "message": "Welcome to Admin Dashboard",
  "data": {
    "role": "ADMIN",
    "features": ["Manage Users", "System Settings", "Reports"]
  }
}
```

#### 6. **Receptionist Dashboard** 🔒 (RECEPTIONIST only)
```http
GET /receptionist/dashboard
Cookie: token=<jwt_token>

Response (200):
{
  "success": true,
  "message": "Welcome to Receptionist Dashboard",
  "data": {
    "role": "RECEPTIONIST",
    "features": ["Manage Appointments", "Patient Check-in", "Queue Management"]
  }
}
```

#### 7. **Doctor Dashboard** 🔒 (DOCTOR only)
```http
GET /doctor/dashboard
Cookie: token=<jwt_token>

Response (200):
{
  "success": true,
  "message": "Welcome to Doctor Dashboard",
  "data": {
    "role": "DOCTOR",
    "features": ["View Patients", "Medical Records", "Consultations"]
  }
}
```

#### 8. **Patient Dashboard** 🔒 (PATIENT only)
```http
GET /patient/dashboard
Cookie: token=<jwt_token>

Response (200):
{
  "success": true,
  "message": "Welcome to Patient Dashboard",
  "data": {
    "role": "PATIENT",
    "features": ["View Appointments", "Medical History", "Profile"]
  }
}
```

---

## 🔐 Authentication Flow

### How JWT Authentication Works

```
┌─────────────┐
│   Signup    │
└──────┬──────┘
       │
       ▼
1. User submits username, email, password
2. Backend validates inputs
3. Password hashed with bcrypt (10 salt rounds)
4. User saved to MongoDB
       │
       ▼
┌─────────────┐
│    Login    │
└──────┬──────┘
       │
       ▼
1. User submits email, password
2. Backend finds user by email
3. bcrypt.compare(password, hashedPassword)
4. If valid:
   ├─ Create JWT token:
   │  {
   │    id: user._id,
   │    email: user.email,
   │    username: user.username,
   │    role: user.role
   │  }
   ├─ Sign with TOKEN_SECRET
   ├─ Set expiry: 24 hours
   └─ Send token in httpOnly cookie
       │
       ▼
┌─────────────────┐
│ Protected Route │
└──────┬──────────┘
       │
       ▼
1. Frontend makes request with cookie
2. Middleware extracts token from cookie
3. jwt.verify(token, SECRET)
4. If valid:
   ├─ Attach user data to req.user
   └─ Allow access
5. If invalid/expired:
   └─ Return 401 Unauthorized
```

### Security Features

1. **Password Security**
   - Never stored in plain text
   - Hashed with bcryptjs
   - Salt rounds: 10 (2^10 iterations)

2. **Token Security**
   - Signed with secret key
   - Time-limited (24h expiry)
   - Stored in httpOnly cookies (prevents XSS)

3. **Cookie Security**
   ```javascript
   {
     httpOnly: true,          // No JS access (prevents XSS)
     secure: NODE_ENV === 'production',  // HTTPS only in prod
     sameSite: 'strict',      // CSRF protection
     maxAge: 24 * 60 * 60 * 1000  // 1 day
   }
   ```

4. **CORS Protection**
   - Only allows requests from `http://localhost:5173`
   - Credentials enabled for cookies

### Role-Based Access Control

The application implements comprehensive RBAC (Role-Based Access Control) with four user roles:

#### User Roles
- **ADMIN**: Full system access, user management, system settings
- **RECEPTIONIST**: Queue management, patient check-in, appointment scheduling
- **DOCTOR**: Medical consultations, patient records, treatment management
- **PATIENT**: Read-only access to personal appointments and medical history

#### Authorization Flow
```
┌─────────────────┐
│ Role Check      │
└──────┬──────────┘
       │
       ▼
1. Route protected with authorizeRoles(['ADMIN'])
2. Middleware extracts user.role from JWT
3. Check if user.role in allowedRoles array
4. If authorized:
   └─ Allow access to route
5. If unauthorized:
   └─ Return 403 Forbidden
```

#### Route Protection Examples
```javascript
// Admin only routes
app.use('/api/admin', verifyToken, authorizeRoles('ADMIN'));

// Multiple roles allowed
app.use('/api/reports', verifyToken, authorizeRoles('ADMIN', 'DOCTOR'));

// Patient read-only access
app.use('/api/patient', verifyToken, authorizeRoles('PATIENT'));
```

---

## ✨ Features Implemented

### 🌐 **Frontend Features**

#### Public Pages
- ✅ **Home Page** (`/`)
  - Modern landing page design with MediQ branding
  - Features showcase
  - Vision and impact sections
  - Contact form
  - Responsive navbar
  - Updated tagline: "Smart Health. Zero Time Waste."

- ✅ **Login Page** (`/login`)
  - MediQ logo with home link
  - Email + password authentication
  - Form validation
  - Error handling
  - Redirects to dashboard on success

- ✅ **Signup Page** (`/signup`)
  - MediQ logo with home link
  - Username + email + password registration
  - Client-side validation
  - Redirects to login on success

#### Protected Pages
- ✅ **Dashboard** (`/dashboard`)
  - MediQ branding in navbar
  - Navigation links (Dashboard, Queue, Appointments)
  - Profile dropdown menu (Profile Details, Logout)
  - User avatar with first letter
  - Logout redirects to home page

- ✅ **Role-Based Dashboards**
  - **AdminDashboard** (`/admin/dashboard`) - System management interface
  - **ReceptionistDashboard** (`/receptionist/dashboard`) - Queue management interface
  - **DoctorDashboard** (`/doctor/dashboard`) - Medical consultation interface
  - **PatientDashboard** (`/patient/dashboard`) - Appointment tracking interface

- ✅ **Profile Details** (`/profile`)
  - Display user information
  - Account status (verified/unverified)
  - Role indicator (Admin/Receptionist/Doctor/Patient)
  - Account actions (change password, settings, logout)

#### Components
- ✅ **ProtectedRoute**
  - Guards protected routes
  - Verifies authentication
  - Shows loading state
  - Redirects to login if unauthorized

- ✅ **RoleBasedRoute**
  - Guards role-specific routes
  - Checks user role permissions
  - Redirects unauthorized users to appropriate dashboard

- ✅ **UserContext**
  - Global user state management
  - Authentication status tracking
  - Role-based navigation logic

- ✅ **404 Handling**
  - Catch-all route for invalid URLs
  - Automatically redirects to home page
  - Redirects to login if unauthorized

### 🔧 **Backend Features**

#### Authentication System
- ✅ User registration with validation
- ✅ Login with JWT token generation
- ✅ Logout with cookie clearing
- ✅ Protected route middleware
- ✅ Password hashing with bcrypt

#### Role-Based Access Control
- ✅ **Role Definitions**: ADMIN, RECEPTIONIST, DOCTOR, PATIENT
- ✅ **User Model Extension**: Added `role` field with enum validation
- ✅ **Role Authorization Middleware**: `authorizeRoles(...allowedRoles)`
- ✅ **Role-Specific Routes**:
  - `/api/admin/*` - ADMIN only
  - `/api/receptionist/*` - RECEPTIONIST only
  - `/api/doctor/*` - DOCTOR only
  - `/api/patient/*` - PATIENT only (read-only)

#### Database
- ✅ MongoDB connection
- ✅ User model with schema validation
- ✅ Role-based user management
- ✅ Fields for future features:
  - `isVerified` - Email verification
  - `role` - User role (ADMIN/RECEPTIONIST/DOCTOR/PATIENT)
  - `verifyToken` - Email verification
  - `forgotPasswordToken` - Password reset

#### API Features
- ✅ RESTful API design
- ✅ Error handling
- ✅ CORS configuration
- ✅ Cookie-based auth
- ✅ Validation middleware
- ✅ Role-based route protection

---

## 🔧 Environment Variables

### Frontend (`.env`)
```env
VITE_API_URL=http://localhost:5000/api
```
- **Purpose**: Backend API URL
- **Usage**: `import.meta.env.VITE_API_URL`
- **Note**: Must start with `VITE_` to be exposed to client

### Backend (`.env`)
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/mediqueue
# OR for MongoDB Atlas:
# MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/mediqueue

TOKEN_SECRET=your_super_secret_key_min_32_characters
NODE_ENV=development
```

Variables explained:
- **PORT**: Server port number
- **MONGO_URI**: MongoDB connection string
- **TOKEN_SECRET**: Secret key for JWT signing (keep this secret!)
- **NODE_ENV**: Environment (development/production)

---

## 🎨 Design System

### Color Palette
```css
Primary Blue:    #2563eb (blue-600)
Purple:          #9333ea (purple-600)
Green:           #16a34a (green-600)
Red:             #dc2626 (red-600)
Gray Scale:      gray-50 to gray-900
```

### Typography
```
Font Family:     System fonts (optimized for each OS)
Headings:        font-bold
Body:            font-normal
Sizes:           text-sm, text-base, text-lg, text-xl, text-3xl
```

### Component Patterns
- **Cards**: `bg-white rounded-lg shadow p-6`
- **Buttons**: `px-6 py-2 rounded-lg font-semibold hover:* transition-colors`
- **Inputs**: `px-4 py-3 rounded-lg border focus:ring-2`
- **Gradients**: `bg-gradient-to-br from-* to-*`

---

## 📞 Contact Information

**Project**: MediQ Healthcare Queue Management  
**Email**: mediQavn23@gmail.com  
**Phone**: +91 9826728392  
**WhatsApp**: +91 9826728392

---

## 🚀 Future Enhancements

### Planned Features
- [ ] Real-time queue management
- [ ] Appointment booking system
- [ ] Doctor availability schedules
- [ ] Multi-channel notifications (Email, SMS, WhatsApp)
- [x] Role-based dashboards (Admin, Receptionist, Doctor, Patient)
- [ ] Patient history tracking
- [ ] QR code token generation
- [ ] Payment integration
- [ ] Multi-language support

### Technical Improvements
- [ ] Email verification system
- [ ] Password reset functionality
- [x] Role-based access control (RBAC)
- [ ] Rate limiting
- [ ] Input sanitization
- [ ] Request logging
- [ ] API documentation (Swagger)
- [ ] Unit & integration tests
- [ ] Docker containerization
- [ ] CI/CD pipeline

---

## 📝 License

This project is part of a healthcare innovation initiative.

---

## 🙏 Acknowledgments

Built with modern web technologies to revolutionize healthcare delivery and reduce patient waiting times.

**Made with ❤️ for better healthcare**
