# Phase 2 Quick Reference Guide

## 🚀 Getting Started

### Installation
```bash
npm install
cp .env.example .env
mkdir logs
npm run dev
```

### Test in Postman
1. Import `postman_collection_phase2.json`
2. Set `base_url` variable to `http://localhost:5000`
3. Update `access_token` variable after login

---

## 📊 Database Models Overview

| Model | Purpose | Key Fields |
|-------|---------|-----------|
| **Course** | Course information | title, description, price, category, totalEnrollments |
| **Video** | Video content | youtubeVideoId, sequenceNumber, isDemo, duration |
| **Enrollment** | Student enrollment | studentId, courseId, status, overallProgress |
| **Progress** | Video watch tracking | enrollmentId, videoId, watchPercentage, isCompleted |

---

## 🔗 API Route Structure

```
/api/courses
  ├── GET  / (Public - published courses)
  ├── GET  /:courseId (Public)
  ├── GET  /slug/:slug (Public)
  ├── POST / (Admin)
  ├── PUT  /:courseId (Admin)
  └── DELETE /:courseId (Admin)

/api/videos
  ├── GET  /demo/course/:courseId (Public - demo videos)
  ├── GET  /course/:courseId (Public - all videos)
  ├── GET  /:videoId (Public)
  ├── POST / (Admin)
  ├── PUT  /:videoId (Admin)
  └── DELETE /:videoId (Admin)

/api/enrollments
  ├── POST / (Student - after payment)
  ├── GET  / (Student - my enrollments)
  ├── GET  /:enrollmentId (Student)
  ├── PATCH /:enrollmentId/status (Student)
  ├── GET  /:courseId/access (Student)
  └── GET  /course/:courseId/enrollments (Admin)

/api/progress
  ├── PUT / (Student - update watch progress)
  ├── GET /:enrollmentId (Student - all progress)
  ├── GET /:enrollmentId/:videoId (Student)
  ├── GET /:enrollmentId/:videoId/access (Student - check if can watch)
  └── GET /course/:courseId/summary (Admin - course stats)
```

---

## 🎯 Common Operations

### 1. Create Course (Admin)
```bash
POST /api/courses
Authorization: Bearer <token>
{
  "title": "Course Title",
  "description": "...",
  "category": "programming",
  "price": 2999,
  "level": "advanced"
}
```

### 2. Add Video to Course (Admin)
```bash
POST /api/videos
Authorization: Bearer <token>
{
  "title": "Video Title",
  "courseId": "...",
  "youtubeVideoId": "dQw4w9WgXcQ",
  "duration": 1256,
  "sequenceNumber": 1,
  "isDemo": true
}
```

### 3. Get Demo Videos (Public)
```bash
GET /api/videos/demo/course/:courseId
# No authentication required
```

### 4. Enroll Student (After Payment)
```bash
POST /api/enrollments
Authorization: Bearer <token>
{
  "courseId": "...",
  "razorpayPaymentId": "pay_xxx",
  "razorpayOrderId": "order_xxx"
}
```

### 5. Update Progress (Student Watching)
```bash
PUT /api/progress
Authorization: Bearer <token>
{
  "enrollmentId": "...",
  "videoId": "...",
  "totalWatchTime": 600,
  "watchPercentage": 75.5
}
```

### 6. Check Video Access (Sequential Control)
```bash
GET /api/progress/:enrollmentId/:videoId/access
Authorization: Bearer <token>
# Returns: { "canAccess": true/false }
```

---

## 🔒 Security Features

### Authentication
- JWT in HTTP-only cookies
- Access token: 15 minutes
- Refresh token: 7 days

### Authorization
- Admin: Create/update courses and videos
- Student: Enroll, watch, track progress
- Role-based middleware enforces access

### Data Validation
- Input validation (Joi schemas)
- Server-side progress validation
- Watch time validation (prevents manipulation)

### Sequential Access Control
- First video accessible on enrollment
- Next videos unlock automatically on completion
- Completion requires 95%+ watch

---

## 📈 Progress Flow

```
Enroll → Progress Initialized
  ↓
Video 1: canAccess = true ✅
Video 2-N: canAccess = false
  ↓
Watch Video 1 (75%) → Progress updated
  ↓
Continue watching (95%+) → Completed
  ↓
Backend unlocks Video 2
  ↓
Repeat for all videos
  ↓
All completed → Enrollment marked complete
  ↓
Ready for certificate
```

---

## 🧪 Test Checklist

- [ ] Create course as admin
- [ ] Add 3 videos (1 demo, 2 paid)
- [ ] Get demo videos (public)
- [ ] Enroll as student (with mock payment ID)
- [ ] Verify first video is accessible
- [ ] Try to access video 2 → Should fail
- [ ] Update progress for video 1 to 95%
- [ ] Verify video 2 is now accessible
- [ ] Check enrollment progress
- [ ] Get course progress summary (admin)

---

## 🐛 Common Issues

### Progress Not Updating
- Check `enrollmentId` and `videoId` are correct
- Ensure enrollment is active
- Verify `watchPercentage` <= 100

### Video Not Accessible
- Enrollment must be `active` status
- Verify video sequence number
- Check if previous video is completed
- Demo videos bypass sequence control

### Enrollment Failed
- Student already enrolled? Check unique constraint
- Course exists? Verify courseId
- Already paid? Check razorpayPaymentId

---

## 📝 Log Examples

### Success
```
[INFO] Course created: 64f789abc by admin 64f111aaa
[INFO] Video created: 64f456def in course 64f789abc
[INFO] Student 64f222bbb enrolled in course 64f789abc
[INFO] Progress updated for video 64f456def
```

### Warnings
```
[WARN] User locked out due to OTP attempts: 64f222bbb
[WARN] Suspicious watch percentage detected for video 64f456def
```

---

## 🔄 Next Phase (Phase 3)

Payment processing and enrollment automation:
- Razorpay order creation
- Payment verification
- Auto-enrollment on success
- Webhook handling

**Status**: ✅ Phase 2 Complete
**Command**: `Proceed to next module as per plan`
