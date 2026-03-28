# Phase 3: Payment, Progress, Completion, Certificate

## Overview
This phase adds production-ready modules for:
- Payment initiation and verification (DEMO_MODE supported)
- Enrollment after successful payment
- Progress tracking per video
- Completion validation
- Certificate generation

All endpoints are JWT-protected via cookies and restricted to `student` role unless noted.

## Environment Variables
Add these to `.env`:

```
DEMO_MODE=true
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
CERTIFICATE_SERVICE_URL=https://your-cert-service/api/generate
CERTIFICATE_API_KEY=your_cert_service_key
```

- If `DEMO_MODE=true`, payment verification is simulated and certificate generation returns a dummy PDF URL.
- If `DEMO_MODE=false`, Razorpay signature verification and real certificate generation are required.

## API Endpoints

### 1) Payment

#### POST /api/payment/initiate
Create a payment order for a course.

Body:
```
{
  "courseId": "<courseId>"
}
```

Response (demo):
```
{
  "orderId": "demo_order_...",
  "amount": 999,
  "currency": "INR",
  "demo": true,
  "keyId": "demo_key"
}
```

#### POST /api/payment/verify
Verify payment and create enrollment.

Body:
```
{
  "courseId": "<courseId>",
  "razorpayOrderId": "order_...",
  "razorpayPaymentId": "pay_...",
  "razorpaySignature": "..."
}
```

Behavior:
- `DEMO_MODE=true`: skip Razorpay verification and create enrollment
- `DEMO_MODE=false`: verify Razorpay signature then create enrollment

### 2) Progress

#### POST /api/progress/update
Update progress by course + video.

Body:
```
{
  "courseId": "<courseId>",
  "videoId": "<videoId>",
  "watchedSeconds": 120
}
```

Rules:
- Enrollment must exist and be active
- `watchedSeconds` capped to `video.duration`
- Video marked complete at >= 95%

#### GET /api/progress/:courseId
Get course progress for the student.

Response:
```
{
  "enrollmentId": "...",
  "courseId": "...",
  "totalVideos": 12,
  "completedVideos": 7,
  "percentage": 58,
  "progress": [ ... ]
}
```

### 3) Completion

#### GET /api/completion/check/:courseId
Check course completion.

Response:
```
{
  "completed": false,
  "percentage": 58,
  "totalVideos": 12,
  "completedVideos": 7
}
```

### 4) Certificate

#### POST /api/certificate/generate
Generate certificate after completion.

Body:
```
{
  "courseId": "<courseId>"
}
```

#### GET /api/certificate/:courseId
Fetch generated certificate.

Response:
```
{
  "certificateId": "...",
  "pdfUrl": "https://.../certificate.pdf"
}
```

## Postman Test Flow (Student)

1. **Login**
   - `POST /api/auth/request-otp`
   - `POST /api/auth/verify-otp`
   - Ensure cookies are stored (accessToken)

2. **Get Courses**
   - `GET /api/courses`

3. **Initiate Payment**
   - `POST /api/payment/initiate`

4. **Verify Payment**
   - `POST /api/payment/verify`
   - Expect enrollment created

5. **Get Enrollments**
   - `GET /api/student/enrollments`

6. **Update Progress**
   - `POST /api/progress/update`
   - Repeat for each video

7. **Check Completion**
   - `GET /api/completion/check/:courseId`

8. **Generate Certificate**
   - `POST /api/certificate/generate`

9. **Fetch Certificate**
   - `GET /api/certificate/:courseId`

## Frontend Flow (Suggested)

1. **Course Detail Page**
   - Show course info + purchase CTA

2. **Payment Flow**
   - Call `POST /api/payment/initiate`
   - If demo mode, skip Razorpay UI
   - Otherwise open Razorpay checkout using `orderId` and `keyId`

3. **Payment Verify**
   - Call `POST /api/payment/verify` with `orderId`, `paymentId`, `signature`
   - On success, navigate to course player

4. **Course Player**
   - Fetch videos and show progress bar
   - Send progress updates every 5-10 seconds via `POST /api/progress/update`
   - Disable next video unless previous is completed (>= 95%)

5. **Completion + Certificate**
   - Poll or on-demand call `GET /api/completion/check/:courseId`
   - When completed, enable `Generate Certificate` button
   - Call `POST /api/certificate/generate`
   - Show certificate link from `GET /api/certificate/:courseId`
