# Auth + Admin Flow Implementation (Final)

Date: 2026-03-01

## What Was Implemented

- Mobile-first identity enforced for authentication.
- Email is secondary and optional.
- Public auth no longer accepts role/admin secret.
- Separate admin OTP endpoints added.
- SUPER_ADMIN public creation blocked.
- SUPER_ADMIN bootstrap script added (manual/script only).
- Clean RBAC path used (`authMiddleware` + `authorize(permission)`).
- Access/refresh token strategy aligned to 15m/7d.
- Refresh token invalidation improved with `tokenVersion`.
- First-login onboarding endpoint added: `POST /api/user/complete-profile`.
- Existing email OTP implementation kept and reused.
- WhatsApp OTP path structured as pluggable service stub.

---

## Updated Data Model

`User` now aligns to final structure:

```js
{
  mobile: { type: String, required: true, unique: true },
  email: { type: String, unique: true, sparse: true },
  name: { type: String },

  role: { type: ObjectId, ref: 'Role', required: true },

  isVerified: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },

  lastLoginAt: Date,

  otpHash: String,
  otpCreatedAt: Date,
  otpAttempts: { type: Number, default: 0 },
  otpLockedUntil: Date,

  tokenVersion: { type: Number, default: 0 }
}
```

---

## Final API Flow

## 1) Student OTP Request (Public)

### Endpoint
`POST /api/auth/request-otp`

### Request Object
```json
{
  "mobile": "9876543210",
  "email": "optional@gmail.com",
  "otpType": "mobile"
}
```

### Rules
- User lookup is **mobile only**.
- If user not found -> create user with `STUDENT` role.
- If email provided:
  - attach if empty,
  - reject if already set and different.
- If `otpType = email`, linked email must exist on account.
- No public role assignment.
- No admin secret in public API.

---

## 2) Student OTP Verify (Public)

### Endpoint
`POST /api/auth/verify-otp`

### Request Object
```json
{
  "mobile": "9876543210",
  "otp": "123456"
}
```

### Success Behavior
- Marks user verified.
- Updates `lastLoginAt`.
- Returns access token + refresh token.
- Sets cookies:
  - `accessToken`: httpOnly, 15 minutes
  - `refreshToken`: httpOnly, 7 days

---

## 3) Admin OTP Request (Public Admin Login)

### Endpoint
`POST /api/admin/request-otp`

### Request Object
```json
{
  "mobile": "9999999999"
}
```

### Rules
- Finds user by mobile.
- Rejects if user does not exist.
- Rejects if role is `STUDENT`.
- Sends mobile OTP flow.

---

## 4) Admin OTP Verify (Public Admin Login)

### Endpoint
`POST /api/admin/verify-otp`

### Request Object
```json
{
  "mobile": "9999999999",
  "otp": "123456"
}
```

### Success Behavior
- Role is returned in user payload.
- Token payload includes role for frontend redirects.

---

## 5) Admin Creation (SUPER_ADMIN Only)

### Endpoint
`POST /api/admin/users`

(Backward-compatible alias kept: `POST /api/admin/create`)

### Request Object
```json
{
  "mobile": "9999999999",
  "role": "COURSE_ADMIN"
}
```

### Rules
- Caller must be `SUPER_ADMIN`.
- `role` must exist.
- `role = SUPER_ADMIN` is blocked.
- New admin is created as:
  - `isVerified: false`
  - `isActive: true`
- No OTP sent at creation time.

---

## 6) Profile Completion (Post First Login)

### Endpoint
`POST /api/user/complete-profile`

### Request Object
```json
{
  "name": "John Student",
  "email": "john@example.com"
}
```

### Rules
- Auth required.
- Name can be set/updated.
- Email can be attached only if missing.
- If existing linked email is different -> reject.

---

## 7) Refresh + Logout

### Refresh Access Token
`POST /api/auth/refresh-token`

Body object (optional, if cookie not sent):
```json
{
  "refreshToken": "<token>"
}
```

- Uses refresh token from cookie first.
- Verifies `tokenVersion` to prevent stale token reuse.

### Logout
`POST /api/auth/logout`

- Increments user `tokenVersion`.
- Invalidates old refresh tokens.

---

## SUPER_ADMIN Creation (Manual/Script Only)

Public API creation is restricted.

### Bootstrap Script Added
`src/modules/admin/superAdmin.bootstrap.js`

### NPM Script
```bash
npm run bootstrap:super-admin
```

### Required Env Vars
```bash
SUPER_ADMIN_MOBILE=9876543210
SUPER_ADMIN_EMAIL=superadmin@example.com   # optional
SUPER_ADMIN_NAME=Platform Super Admin       # optional
```

### Safety
- Requires `SUPER_ADMIN` role to exist.
- Max 2 SUPER_ADMIN accounts enforced.
- Prevents creating SUPER_ADMIN on an existing non-super-admin mobile.

---

## Postman Testing Checklist

## Student Flow

1. Request OTP
```http
POST /api/auth/request-otp
```
Body:
```json
{
  "mobile": "9876543210",
  "otpType": "mobile"
}
```

2. Verify OTP
```http
POST /api/auth/verify-otp
```
Body:
```json
{
  "mobile": "9876543210",
  "otp": "123456"
}
```

3. Complete profile
```http
POST /api/user/complete-profile
Authorization: Bearer <accessToken>
```
Body:
```json
{
  "name": "Student One",
  "email": "student.one@example.com"
}
```

## Admin Flow

1. Create admin (as SUPER_ADMIN)
```http
POST /api/admin/users
Authorization: Bearer <superAdminAccessToken>
```
Body:
```json
{
  "mobile": "9999999999",
  "role": "COURSE_ADMIN"
}
```

2. Admin request OTP
```http
POST /api/admin/request-otp
```
Body:
```json
{
  "mobile": "9999999999"
}
```

3. Admin verify OTP
```http
POST /api/admin/verify-otp
```
Body:
```json
{
  "mobile": "9999999999",
  "otp": "123456"
}
```

---

## WhatsApp OTP Integration Note

Current mobile OTP path is intentionally abstracted in auth service (`sendMobileOTP`) and is ready for provider integration.

When business WhatsApp account keys are available, replace the internals of `sendMobileOTP(mobile, otp)` with your official provider SDK/API call.

No changes are required in route/controller contracts for this integration.
