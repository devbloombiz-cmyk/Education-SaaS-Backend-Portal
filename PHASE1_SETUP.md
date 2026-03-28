# Training Platform Backend - Phase 1 Setup Guide

## ✅ Phase 1: Completed Setup

This phase includes a production-ready backend with:

### 1. **Database Connection** (`src/config/db.js`)
- MongoDB connection with connection pooling
- Error handling and reconnection logic
- Connection state management

### 2. **Configuration Management** (`src/config/`)
- Environment variables validation (`env.js`)
- JWT token generation and verification (`jwt.js`)
- Razorpay initialization (`razorpay.js`)

### 3. **User & Authentication Module** (`src/modules/auth/`)

#### Database Schema (`user.schema.js`)
- User model with email/mobile verification
- OTP management with hashing and expiry
- Role-based access (admin/student)
- Login tracking and security fields
- Compound indexes for performance

#### Authentication Service (`auth.service.js`)
- OTP request with rate limiting
- OTP verification with attempt tracking
- JWT token generation (access + refresh)
- Token refresh with rotation
- User profile retrieval

#### API Endpoints (`auth.routes.js`)
```
POST   /api/auth/request-otp      → Request OTP (email/mobile)
POST   /api/auth/verify-otp       → Verify OTP and get tokens
POST   /api/auth/refresh-token    → Refresh access token
POST   /api/auth/logout           → Logout (protected)
GET    /api/auth/profile          → Get user profile (protected)
```

### 4. **Security Features**
- **Helmet** for HTTP security headers
- **Rate Limiting**: General (100 req/15min) + OTP-specific (5 req/5min)
- **OTP Security**: SHA-256 hashing, 5-minute expiry, 3 attempt limit
- **JWT Tokens**: 15-minute access, 7-day refresh, HTTP-only cookies
- **CORS**: Configured for specified origins
- **Input Validation**: Joi schema validation on all endpoints

### 5. **Middleware Stack**
- Authentication (`auth.middleware.js`) - JWT verification
- Role-based access control (`role.middleware.js`)
- Rate limiting (`rateLimit.middleware.js`)
- Request validation (`validate.middleware.js`)
- Global error handling (`error.middleware.js`)

### 6. **Utility Functions**
- OTP generation and hashing (`utils/otp.js`)
- Winston-based logging (`utils/logger.js`)
- API response formatting (`utils/response.js`)

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- npm/yarn

### Installation

1. **Install dependencies**
```bash
npm install
```

2. **Setup environment**
```bash
cp .env.example .env
```

Edit `.env` with your actual values:
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/training_platform
JWT_ACCESS_SECRET=your-secret-key
JWT_REFRESH_SECRET=your-refresh-secret
RAZORPAY_KEY_ID=your-razorpay-key
RAZORPAY_KEY_SECRET=your-razorpay-secret
CORS_ORIGIN=http://localhost:3000
```

3. **Create logs directory**
```bash
mkdir logs
```

4. **Start the server**
```bash
npm run dev
```

Server runs on `http://localhost:5000`

---

## 📋 API Testing (Postman)

### 1. Request OTP
```
POST http://localhost:5000/api/auth/request-otp

{
  "name": "John Doe",
  "email": "john@example.com"
}

OR

{
  "name": "John Doe",
  "mobile": "9876543210"
}
```

**Response (Success - 200):**
```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {
    "userId": "64f123abc",
    "message": "OTP sent successfully",
    "expiresIn": 300
  },
  "timestamp": "2024-02-09T10:30:00.000Z"
}
```

**In development**, OTP is logged to console.

---

### 2. Verify OTP
```
POST http://localhost:5000/api/auth/verify-otp

{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (Success - 200):**
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "user": {
      "id": "64f123abc",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "student",
      "isVerified": true
    },
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  },
  "timestamp": "2024-02-09T10:30:00.000Z"
}
```

**Note:** Tokens are also set in HTTP-only cookies.

---

### 3. Get User Profile
```
GET http://localhost:5000/api/auth/profile
Authorization: Bearer <accessToken>
Cookie: accessToken=<token>
```

---

### 4. Refresh Token
```
POST http://localhost:5000/api/auth/refresh-token

{
  "refreshToken": "eyJhbGc..."
}
```

---

### 5. Logout
```
POST http://localhost:5000/api/auth/logout
Authorization: Bearer <accessToken>
```

---

## 🔒 Security Implementation Details

### OTP Flow
1. User requests OTP → System generates 6-digit OTP
2. OTP hashed with SHA-256 before storage
3. Stored with timestamp, max 3 attempts allowed
4. Expires in 5 minutes
5. After 3 failed attempts, user locked for 15 minutes
6. Successful verification clears OTP and marks user verified

### JWT Security
- **Access Token**: Short-lived (15 min), used for API calls
- **Refresh Token**: Long-lived (7 days), used to get new access tokens
- **Token Storage**: HTTP-only cookies (prevent XSS)
- **Token Format**: JWT with userId and role claims

### Rate Limiting
- OTP endpoints: 5 requests per 5 minutes per email/mobile
- General API: 100 requests per 15 minutes per user/IP
- Configurable via environment variables

---

## 📂 Project Structure

```
Backend/
├── src/
│   ├── app.js                          # Express app setup
│   ├── server.js                       # Server entry point
│   ├── config/
│   │   ├── db.js                       # MongoDB connection
│   │   ├── env.js                      # Environment validation
│   │   ├── jwt.js                      # JWT utilities
│   │   └── razorpay.js                 # Razorpay config
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.controller.js      # Request handlers
│   │   │   ├── auth.service.js         # Business logic
│   │   │   ├── auth.routes.js          # API routes
│   │   │   └── auth.validation.js      # Joi schemas
│   │   └── user/
│   │       └── user.schema.js          # Mongoose schema
│   ├── middlewares/
│   │   ├── auth.middleware.js          # JWT verification
│   │   ├── role.middleware.js          # RBAC
│   │   ├── rateLimit.middleware.js     # Rate limiting
│   │   ├── validate.middleware.js      # Input validation
│   │   └── error.middleware.js         # Error handling
│   └── utils/
│       ├── logger.js                   # Winston logging
│       ├── otp.js                      # OTP utilities
│       └── response.js                 # API responses
├── .env.example                        # Environment template
├── .gitignore                          # Git ignore rules
├── package.json                        # Dependencies
└── README.md                           # This file
```

---

## ✨ Production-Ready Features

✅ Stateless API design  
✅ Security-first approach  
✅ Input validation on all endpoints  
✅ Rate limiting + DDoS protection  
✅ JWT-based authentication  
✅ OTP with hashing and expiry  
✅ Role-based access control  
✅ Centralized error handling  
✅ Winston logging  
✅ HTTP-only secure cookies  
✅ MongoDB with proper indexing  
✅ Graceful shutdown handling  

---

## 🔄 Next Phases (Awaiting Confirmation)

- **Phase 2**: Course & Video Management
- **Phase 3**: Payment & Enrollment (Razorpay)
- **Phase 4**: Progress Tracking
- **Phase 5**: Certificate Generation
- **Phase 6**: Admin functionality

---

**Status**: ✅ Phase 1 Complete and Ready for Testing

**Next Step**: Test the endpoints and say **"Proceed to next module as per plan"** to continue with Phase 2.
