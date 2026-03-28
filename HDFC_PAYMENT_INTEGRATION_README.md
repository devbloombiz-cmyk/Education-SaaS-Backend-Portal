# HDFC SmartGateway Payment Integration (Production Model)

This document explains the implemented backend payment flow for course purchase in this LMS.

## Implemented Flow

1. Student logs in (JWT auth)
2. Student selects course
3. `POST /api/payment/create`
4. Backend creates local `Order` with `PENDING`
5. Backend calls HDFC `POST /session`
6. Frontend redirects to `paymentUrl`
7. HDFC redirects to `POST /api/payment/verify`
8. Backend verifies HMAC signature + HDFC order status API
9. Backend marks order `SUCCESS` and grants course access only for terminal `CHARGED`
10. Backend redirects to one frontend result URL with query params (`orderId`, `paymentStatus`, `bankStatus`, `reason`)
11. Frontend handles `PENDING/SUCCESS/FAILED` and polls status API when needed

---

## Environment Variables

Add these to `.env`:

```env
HDFC_API_KEY=your_hdfc_api_key
HDFC_MERCHANT_ID=your_merchant_id
HDFC_CLIENT_ID=your_client_id
HDFC_BASE_URL=https://smartgateway.hdfcuat.bank.in
HDFC_RESPONSE_KEY=your_response_key
HDFC_RESELLER_ID=hdfc_reseller

PAYMENT_RETURN_URL=http://localhost:5000/api/payment/verify
PAYMENT_RESULT_REDIRECT_URL=http://localhost:5173/payment-result

# Optional backward-compat fallback (legacy)
PAYMENT_SUCCESS_REDIRECT_URL=http://localhost:5173/payment-success
PAYMENT_FAILED_REDIRECT_URL=http://localhost:5173/payment-failed
```

Important:
- Never expose HDFC secrets in frontend.
- Keep JWT + DB secrets private.

---

## Data Model Added

### Order Collection (`src/modules/payment/order.schema.js`)

Fields:
- `orderId` (unique)
- `userId`
- `courseId`
- `amount`
- `status` (`PENDING | SUCCESS | FAILED | REFUNDED`)
- `paymentMethod`
- `transactionId`
- `createdAt`
- `updatedAt`
- `bankStatus`, `verifiedAt`, `metadata`

---

## Endpoints

### 1) Create Payment

`POST /api/payment/create`

Auth: Required (student)

Request:
```json
{
  "courseId": "65f9d7a5b7c92d18e6f12345"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "paymentUrl": "https://smartgateway...",
    "orderId": "ORDMB31A1A8B94D5AA2"
  }
}
```

### 2) Verify Payment (Bank callback)

`POST /api/payment/verify`

Body fields expected:
- `order_id`
- `status`
- `signature`
- `signature_algorithm` (optional)

Behavior:
- Verifies HMAC SHA256 signature
- Re-verifies from HDFC Order Status API
- If callback signature mismatches, backend still performs server-to-server order-status sync before final decision
- Handles delayed/non-terminal statuses as `PENDING`
- Checks charged status + amount match
- Grants course access only on `CHARGED`
- Redirects to one frontend result URL with status params using `303 See Other` (prevents POST resubmission UX issues)

### 3) Refund

`POST /api/payment/refund`

Auth: Required (payments permission)

Request:
```json
{
  "order_id": "ORDMB31A1A8B94D5AA2",
  "amount": 4999,
  "unique_request_id": "refund_req_001"
}
```

### 4) Payment Status

`GET /api/payment/status/:orderId`

Auth: Required
- Student can view only own order
- Admin roles can view all
- Optional query: `sync=true` to force server-to-server HDFC status sync before response

---

## Security Controls Implemented

- JWT auth required for order creation
- User existence + active state check
- Course existence + published/active check
- Price trusted from DB only (no client amount trust)
- Secure unique order id (`src/utils/generateOrderId.js`)
- Order persisted before HDFC session call
- Callback signature validation using HMAC SHA256
- Always validates final payment from HDFC Order Status API
- Amount mismatch protection
- Duplicate callback protection (idempotent verification)
- Controlled refund conditions

---

## Logging

Payment events are logged to:

- `logs/payment.log`

Events include:
- session creation
- payment success
- payment failure
- refund

---

## Postman Testing Guide (Dummy Data)

### Prerequisites

1. Login and get JWT token
2. Have one published + active course in DB
3. Add token to Postman Authorization header

### A) Create Payment

- Method: `POST`
- URL: `{{baseUrl}}/api/payment/create`
- Headers: `Authorization: Bearer {{token}}`
- Body:
```json
{
  "courseId": "65f9d7a5b7c92d18e6f12345"
}
```

Copy `paymentUrl` from response and open in browser.

### B) HDFC UAT Test Card

Use this card in payment page:
- Card: `4012000000001097`
- CVV: `123`
- Expiry: any future date 

### C) Manual Verify (if callback simulation needed)

- Method: `POST`
- URL: `{{baseUrl}}/api/payment/verify`
- Body (example):
```json
{
  "order_id": "ORDMB31A1A8B94D5AA2",
  "status": "CHARGED",
  "signature": "<signature_from_gateway>",
  "signature_algorithm": "HMAC-SHA256"
}
```

### D) Check Status

- Method: `GET`
- URL: `{{baseUrl}}/api/payment/status/ORDMB31A1A8B94D5AA2`
- Sync with bank before reading final state: `{{baseUrl}}/api/payment/status/ORDMB31A1A8B94D5AA2?sync=true`

### E) Refund

- Method: `POST`
- URL: `{{baseUrl}}/api/payment/refund`
- Body:
```json
{
  "order_id": "ORDMB31A1A8B94D5AA2",
  "amount": 4999,
  "unique_request_id": "refund_req_001"
}
```

---

## Files Added/Updated

### Added
- `src/modules/payment/order.schema.js`
- `src/utils/generateOrderId.js`
- `src/services/hdfcPaymentService.js`
- `src/modules/payment/payment.logger.js`
- `HDFC_PAYMENT_INTEGRATION_README.md`

### Updated
- `src/config/env.js`
- `src/modules/payment/payment.service.js`
- `src/modules/payment/payment.controller.js`
- `src/modules/payment/payment.routes.js`
- `src/modules/payment/payment.validation.js`
- `src/app.js`
- `package.json`

---

## Notes for Production

- Replace `.env` sample values with real secure values.
- Use HTTPS domain in all payment URLs.
- Rotate exposed secrets immediately if they were shared in chat or commits.
- Keep refund access restricted to finance/admin roles.

---

## Frontend Result-Page Flow (Single URL)

Use one page, e.g. `/payment-result`, and read query params from backend redirect:

- `orderId`
- `paymentStatus` (`PENDING | SUCCESS | FAILED`)
- `bankStatus`
- `reason`

Recommended frontend behavior:

1. Open `/payment-result`.
2. Call `GET /api/payment/status/:orderId?sync=true` with auth.
3. If status is `SUCCESS`, show confirmation + unlock course.
4. If status is `FAILED`, show retry CTA.
5. If status is `PENDING`, keep polling status API.

Suggested polling schedule (HDFC aligned):

- `t=0 to 90s`: every 15s
- `t=2m`: once
- `t=5m`: once
- `t=10m`: once
- `t=20m`: once
- `t=1h`: once
- `t=2h, 6h, 12h, 24h`: once each (if your fulfillment window allows)

---

## Structured Operational Design (Student + Admin + Accountant)

### 1) Enrollment Sync on Payment Success (Already Implemented)

When order is `CHARGED` from HDFC verification:

1. Verify callback signature
2. Re-verify from `GET /orders/{order_id}`
3. Check amount equals DB order amount
4. Mark order `SUCCESS`
5. Create enrollment (idempotent: skip if already exists)
6. Initialize progress records
7. Increment course enrollment count

This happens in payment verification service, so no manual admin step is needed.

### 2) Student Dashboard APIs

Use these endpoints to build student "Purchased Courses" dashboard:

- `GET /api/payment/my-orders`
  - Returns order + receipt summary + enrollment + progress snapshot in one response.
- `GET /api/payment/receipt/:orderId`
  - Returns receipt details for selected order.
- `GET /api/progress/:courseId`
  - Returns detailed progress timeline for selected course.

Recommended UI sections:
- Purchased course cards (title, thumbnail, payment status)
- Receipt panel (order id, txn id, paid date, amount)
- Progress panel (completion %, completed videos, continue learning CTA)

### 3) Admin + Accountant Monitoring APIs

Central monitoring endpoints:

- `GET /api/payment/admin/orders`
  - Filters: `status`, `fromDate`, `toDate`, `search`, pagination, sorting.
- `GET /api/payment/admin/summary`
  - KPIs: total orders, success/failure/refunded, gross revenue.
- `GET /api/payment/export`
  - Full export feed (for finance reports).

Role access model:
- `ACCOUNTANT`: `VIEW_PAYMENTS`, `DOWNLOAD_RECEIPTS`
- `SUPER_ADMIN`: full access
- `STUDENT`: only own orders/receipts

### 4) Data Ownership and Fetch Strategy

Best practice for clean structure:

- `Order` collection = source of truth for payment lifecycle
- `Enrollment` collection = source of truth for course access
- `Progress` collection = source of truth for learning analytics

Never depend on frontend callback data alone. Always trust DB + bank status API.
