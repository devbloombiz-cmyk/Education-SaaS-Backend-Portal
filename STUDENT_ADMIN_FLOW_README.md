# Student + Admin Flow README (Production Model)

## 1) Purpose

This document defines the **structured, scalable, and frontend-ready flow** for:
- Student journey (browse → buy → enroll → learn → progress → certificate)
- Admin/Account team journey (monitor students, payments, progress, receipts)
- Permission/restriction model and API contract

It also includes the major data-model change in `User` collection for reliable enrollment/dashboard status.

---

## 2) What Changed (Backend)

### Newly Available APIs

#### Student
- `GET /api/student/dashboard`
  - Unified dashboard payload:
    - profile
    - enrolled course list
    - progress summary
    - latest payments
    - receipt links
    - certificate status

- `GET /api/student/courses/:courseId/learning-state`
  - Learning engine state:
    - current unlocked video
    - last watched timestamp
    - completion eligibility

- `GET /api/student/courses/:courseId/access-state`
  - Frontend CTA decision endpoint:
    - `isEnrolled`
    - `hasAccess`
    - `showDashboard`
    - `cta.action` (`BUY_NOW`, `START_LEARNING`, `RESUME_ENROLLMENT`, `VIEW_CERTIFICATE_OR_REVISIT`)

#### Admin / Account / Support (permission-based)
- `GET /api/admin/students/:studentId/360`
  - Full student profile view:
    - enrollments
    - payments
    - progress summary
    - certificates

- `GET /api/admin/courses/:courseId/students`
  - Course-wise students with filters:
    - `status`
    - `progressMin`
    - `progressMax`
    - `fromDate`
    - `toDate`
    - `page`, `limit`

#### Vimeo Support
- `POST /api/videos` now accepts:
  - `provider` (`YOUTUBE` / `VIMEO`)
  - `providerVideoId`
  - `playbackPolicy` (`public` / `tokenized` / `domain_restricted`)

- `GET /api/videos/:videoId/playback-token`
  - Short-lived signed token for playback
  - Enforces student enrollment/video lock checks server-side

---

## 3) User Collection Update (Major Change)

To solve frontend state issues (Buy button, dashboard visibility, enrolled status), `User` now includes:

```js
hasAnyEnrollment: Boolean
hasActivePlan: Boolean
dashboardEnabled: Boolean
enrollmentStats: {
  total: Number,
  active: Number,
  completed: Number,
  paused: Number,
  cancelled: Number,
  lastEnrollmentAt: Date
}
```

### Why this is better
- Fast single-source state for UI bootstrapping
- Avoids unreliable frontend assumptions
- Avoids expensive multi-endpoint checks for simple CTA decisions
- Still keeps authoritative per-course checks in enrollment APIs

### How it is kept in sync
- Auto sync on:
  - Enrollment creation
  - Enrollment status update
  - Student login (`verify OTP` path)
  - Student profile fetch (`GET /api/auth/profile`)

This ensures old data eventually self-heals without manual migration for active users.

---

## 4) Restriction & Security Model

### Role policy
- `STUDENT`: only own data
- `ACCOUNTANT`: payment/receipt/export visibility, no content edits
- `COURSE_ADMIN`: course and enrollment insights for allowed scope
- `SUPER_ADMIN`: full control

### Mandatory restrictions enforced
- Ownership checks on student progress/read paths
- Sequential video lock validated server-side
- Receipt access: owner OR permission (`DOWNLOAD_RECEIPTS` / `VIEW_PAYMENTS`)
- Payment verify idempotent for terminal order statuses
- Refund endpoint audited (`REFUND_PAYMENT` action)

---

## 5) Endpoint Contract Summary

## Student Dashboard
`GET /api/student/dashboard`

### Response (shape)
```json
{
  "profile": {
    "_id": "...",
    "name": "...",
    "mobile": "...",
    "role": { "name": "STUDENT" },
    "hasActivePlan": true,
    "hasAnyEnrollment": true,
    "dashboardEnabled": true,
    "enrollmentStats": {
      "total": 3,
      "active": 2,
      "completed": 1,
      "paused": 0,
      "cancelled": 0,
      "lastEnrollmentAt": "..."
    }
  },
  "summary": {
    "totalEnrollments": 3,
    "activeEnrollments": 2,
    "completedCourses": 1,
    "totalOrders": 10
  },
  "enrolledCourses": [...],
  "latestPayments": [
    {
      "orderId": "ORD...",
      "status": "SUCCESS",
      "receiptUrl": "/api/payment/receipt/ORD..."
    }
  ]
}
```

## Student Course Access State
`GET /api/student/courses/:courseId/access-state`

### Response examples
- Not enrolled:
```json
{
  "isEnrolled": false,
  "hasAccess": false,
  "showDashboard": false,
  "cta": { "action": "BUY_NOW", "reason": "NOT_ENROLLED" }
}
```

- Enrolled active:
```json
{
  "isEnrolled": true,
  "hasAccess": true,
  "showDashboard": true,
  "cta": { "action": "START_LEARNING", "reason": "ACTIVE_ENROLLMENT" }
}
```

---

## 6) Frontend Implementation Order (Recommended)

### Step 1: App bootstrap after login
1. Call `GET /api/auth/profile`
2. Read:
   - `dashboardEnabled`
   - `hasAnyEnrollment`
   - `enrollmentStats`
3. Route:
   - if `dashboardEnabled = true` → dashboard/home with learning widgets
   - else → marketing/home course listing

### Step 2: Course card CTA logic
For each course card:
1. Call `GET /api/student/courses/:courseId/access-state`
2. Map CTA:
   - `BUY_NOW` → checkout entry
   - `START_LEARNING` / `RESUME_ENROLLMENT` → learning page
   - `VIEW_CERTIFICATE_OR_REVISIT` → completed-course action

### Step 3: Dashboard page
Use only `GET /api/student/dashboard` to render:
- purchased courses
- progress blocks
- payment history
- receipt links
- certificate state

### Step 4: Learning page
1. `GET /api/student/courses/:courseId/learning-state`
2. Start player with `currentUnlockedVideo`
3. Send progress heartbeat every 20–30s via existing progress API

### Step 5: Checkout flow
1. `POST /api/payment/create`
2. Redirect to bank page
3. Callback handled by backend verify
4. Frontend polls `GET /api/payment/status/:orderId?sync=true`
5. On success, refresh dashboard and access-state

### Step 6: Admin/account console
- Course cohorts: `GET /api/admin/courses/:courseId/students`
- Student deep view: `GET /api/admin/students/:studentId/360`
- Payments: existing payment admin APIs

---

## 7) Frontend API Update Instructions

## A. Replace old ad-hoc checks
Do not rely only on:
- `hasActivePlan`
- or local cache

Use:
- `GET /api/student/courses/:courseId/access-state` for CTA
- `GET /api/student/dashboard` for dashboard rendering

## B. Keep fallback strategy
If `access-state` fails temporarily:
- show `BUY_NOW` but disable double-click checkout
- retry once

## C. Refresh rules
- Refresh `dashboard` after payment success or enrollment status change
- Refresh `access-state` when user returns to course page

## D. Real-time strategy (MVP)
- Poll dashboard every 30–60 seconds
- Move to SSE/WebSocket later if needed

---

## 8) Vimeo Config

Add these env vars:

```dotenv
VIMEO_PLAYBACK_TOKEN_SECRET=replace_with_strong_secret
VIMEO_PLAYBACK_TOKEN_EXPIRY=10m
```

If missing, backend falls back to JWT access secret for signing.

---

## 9) Notes for Existing Data

Because new user fields were added, old users may not have accurate values immediately.
This is handled automatically when students log in or fetch profile (auto-sync runs).

---

## 10) Quick Endpoint Checklist

### Student
- [x] `GET /api/auth/profile`
- [x] `GET /api/student/dashboard`
- [x] `GET /api/student/courses/:courseId/access-state`
- [x] `GET /api/student/courses/:courseId/learning-state`
- [x] `GET /api/payment/my-orders`
- [x] `GET /api/payment/receipt/:orderId`

### Admin / Account
- [x] `GET /api/admin/students/:studentId/360`
- [x] `GET /api/admin/courses/:courseId/students`
- [x] `GET /api/payment/admin/orders`
- [x] `GET /api/payment/admin/summary`
- [x] `GET /api/payment/export`

### Video
- [x] `POST /api/videos` (provider-aware)
- [x] `GET /api/videos/:videoId/playback-token`

---