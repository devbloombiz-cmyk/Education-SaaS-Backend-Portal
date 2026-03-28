# RBAC Upgrade — Training Platform Backend

## Overview
This document describes the Role-Based Access Control (RBAC) upgrade added to the backend. It introduces a centralized permission model, hierarchical admin management (Super Admin → Sub Admin), audit logging for admin actions, and permission-level route protection.

## Architecture
- Roles stored in `roles` collection (`src/modules/role/role.model.js`).
- Centralized permission constants: `src/modules/role/permission.constants.js`.
- Users reference roles via `user.role` (ObjectId) and `user.createdBy` to track creator.
- Middleware:
  - `auth.middleware.js` — validates JWT (from HTTP-only cookies or Authorization header), loads user and populates role.
  - `authorize.middleware.js` — checks required permission against `user.role.permissions`.
  - `audit.middleware.js` — logs successful admin actions to `admin_action_logs` collection.

## Role Hierarchy
- SUPER_ADMIN (full rights)
- ACCOUNTANT (payments, receipts, enrollments viewing)
- COURSE_ADMIN (manage courses, sections, videos, generate certificates)
- SUPPORT (view enrollments, analytics)

Roles are created/validated at application startup (idempotent seeder).

## Permission Matrix
| Permission Key | Description |
|---|---|
| MANAGE_USERS | Create / disable admin users |
| MANAGE_ROLES | Create / update roles |
| MANAGE_COURSES | Create/Update/Delete courses, sections, videos |
| VIEW_PAYMENTS | View payments list/export |
| DOWNLOAD_RECEIPTS | Download payment receipts |
| VIEW_ENROLLMENTS | View enrollments and student info |
| VIEW_ANALYTICS | Access analytics dashboards |
| GENERATE_CERTIFICATE | Generate certificates for students |


## API Endpoints (RBAC-relevant)
- POST `/api/admin/create` — Create sub-admin (protected: `MANAGE_USERS`)
- GET `/api/admin/list` — List admins (protected: `MANAGE_USERS`)
- PATCH `/api/admin/:id/disable` — Soft-disable admin (protected: `MANAGE_USERS`)
- GET `/api/payment/export` — Export payments (protected: `VIEW_PAYMENTS`)
- DELETE `/api/courses/:courseId` — Delete course (protected: `MANAGE_COURSES`)

Tokens are set as HTTP-only cookies on `/api/auth/verify-otp` response.

## Postman Testing Guide (Quick)
Preconditions:
- Ensure `.env` contains `ADMIN_OTP_SECRET` (used to create initial admin users).
- Start server: `npm run dev` (role seeder runs at startup).

1) Create initial SUPER_ADMIN
- Request OTP (super admin):
  POST http://localhost:5000/api/auth/request-otp
  Body (JSON):
  {
    "name": "Super Admin",
    "email": "super@example.com",
    "role": "admin",
    "adminSecret": "<value of ADMIN_OTP_SECRET in .env>"
  }
- Verify OTP (use OTP from logs in dev):
  POST http://localhost:5000/api/auth/verify-otp
  Body (JSON):
  {
    "email": "super@example.com",
    "otp": "<otp>"
  }
- Result: cookies `accessToken` and `refreshToken` set. Response body contains tokens for testing.

2) Create ACCOUNTANT (as SUPER_ADMIN)
- POST http://localhost:5000/api/admin/create
  Headers: include `Cookie` with `accessToken` from step 1 (or Authorization: Bearer <token>)
  Body (JSON):
  {
    "name": "Accounts",
    "email": "accountant@example.com",
    "roleId": "<roleId for ACCOUNTANT>"
  }
- Note: Use `roleId` from `roles` collection (or fetch via DB). Only SUPER_ADMIN can perform this.

3) Login as ACCOUNTANT
- Request OTP for accountant (role optional if user already exists):
  POST /api/auth/request-otp
  Body:
  { "email": "accountant@example.com" }
- Verify OTP: POST /api/auth/verify-otp with received OTP.

4) Attempt restricted route as ACCOUNTANT (expect 403)
- Try to create role or create admin:
  POST /api/admin/create  (protected by MANAGE_USERS)
  Expect 403 Forbidden.

5) Access allowed route as ACCOUNTANT (expect success)
- GET /api/payment/export
  Should succeed if ACCOUNTANT has `VIEW_PAYMENTS` permission.

6) Check audit logs
- Inspect `admin_action_logs` collection in MongoDB for entries: `CREATE_ADMIN`, `DISABLE_ADMIN`, `DELETE_COURSE`, `EXPORT_PAYMENTS`.

Example request bodies
- Create admin:
  {
    "name": "Sub Admin",
    "email": "subadmin@example.com",
    "roleId": "<ROLE_OBJECT_ID>"
  }

- Disable admin:
  PATCH /api/admin/:id/disable
  Body:
  { "reason": "Violation of policy" }

## Security Considerations
- Do NOT trust client-provided role names; server validates role existence before assignment.
- Prevent self-role modification / self-disable operations.
- Prevent disabling or deleting `SUPER_ADMIN` accounts.
- Audit logging records actor, action, resource, IP, and request metadata for accountability.
- JWTs are in HTTP-only cookies; refresh tokens should be rotated in production and stored safely (Redis blacklist for revocation).
- Rate limiting is applied to OTP and general endpoints.

## Deployment Notes
- Ensure `ADMIN_OTP_SECRET`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` are set in environment.
- Seeder runs on startup — it's idempotent and safe for production.
- Configure HTTPS and set `NODE_ENV=production` to make cookies `secure`.
- Use external session/blacklist store (Redis) for token revocation and refresh token rotation.

---
If you'd like, I can also add a Postman collection JSON with the exact requests and example responses. Would you like that?