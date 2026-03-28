# Phase 2: Course & Video Management - Complete Setup

## ✅ Phase 2 Complete - Production Ready

This phase adds course management, video handling, enrollment tracking, and sequential video access enforcement with server-side progress validation.

---

## 📊 Database Schemas Implemented

### 1. **Course Schema** (`course.schema.js`)
Manages course information with:
- Title, description, category, level
- Pricing (price, currency)
- Video metadata (total videos, demo count, total duration)
- Enrollment tracking (enrolled students, total enrollments)
- Publishing status and visibility
- SEO fields (slug, tags, requirements, learning outcomes)
- Rating system foundation
- Proper indexing for performance queries

**Unique Features:**
- Auto-generated slugs from titles
- Compound indexes for efficient filtering
- Enrollment count tracking

### 2. **Video Schema** (`video.schema.js`)
Manages video content with:
- YouTube integration (unlisted video IDs)
- Course reference and sequence number
- Demo vs. paid video distinction
- Watch metrics (views, average watch time, completion rate)
- Resources (PDFs, code files, documents)
- Transcript support
- Proper sequencing with unique constraints

**Key Fields:**
- `youtubeVideoId`: YouTube unlisted video ID
- `isDemo`: Accessible before payment
- `sequenceNumber`: Enforces sequential order
- `duration`: Server-side validation reference
- `requiresEnrollment`: Access control flag

### 3. **Enrollment Schema** (`enrollment.schema.js`)
Tracks student enrollment with:
- Student and course reference
- Razorpay payment integration (ready for Phase 3)
- Enrollment status (active, completed, paused, cancelled)
- Progress tracking (watched videos, last watched, overall progress)
- Certificate linkage
- Enrollment and completion timestamps
- Lifetime access (no expiry date by default)

**Critical Fields:**
- `allowedToAccess`: Server-side access control flag
- `certificateId`: Links to Phase 5
- `overallProgress`: Calculated from progress records
- `completionPercentage`: Must be ≥ 95% for completion

### 4. **Progress Schema** (`progress.schema.js`)
Manages granular video watch tracking with:
- Enrollment, student, course, video references
- Watch statistics (total time, percentage, completion status)
- Watch sessions (detailed activity log with timestamps)
- Sequential access control (`canAccess` flag)
- Completion threshold (95% by default)
- Server-side validation fields
- Video duration reference for validation

**Security Features:**
- Watch time can only increase (prevent manipulation)
- Watch percentage validated against video duration
- Session logging for audit trail
- Sequence number for access control

---

## 🎯 Service Layer - Business Logic

### Course Service (`course.service.js`)
```javascript
// Core Functions:
- createCourse(courseData, adminId)
- getCourses(filters, page, limit)
- getCourseById(courseId)
- getCourseBySlug(slug)
- updateCourse(courseId, updateData, adminId)
- deleteCourse(courseId, adminId)
- getAdminCourses(adminId, page, limit)
- incrementEnrollmentCount(courseId)
```

**Features:**
- Admin-only course creation
- Published/unpublished filtering
- Category, level, and search filtering
- Sorting by enrollments, price, rating, date
- Slug-based lookups (SEO friendly)
- Authorization checks (only admin who created can edit)

### Video Service (`video.service.js`)
```javascript
// Core Functions:
- createVideo(videoData, adminId)
- getVideosByCourse(courseId, page, limit, demoOnly)
- getVideoById(videoId)
- getNextVideo(courseId, sequenceNumber)
- getPreviousVideo(courseId, sequenceNumber)
- updateVideo(videoId, updateData, adminId)
- deleteVideo(videoId, adminId)
- getDemoVideos(courseId)
```

**Features:**
- Demo video support (accessible without enrollment)
- Sequential ordering enforced
- Navigation to next/previous videos
- Course statistics auto-update
- Authorization checks
- YouTube video ID validation

### Enrollment Service (`enrollment.service.js`)
```javascript
// Core Functions:
- enrollStudent(studentId, courseId, razorpayPaymentId, razorpayOrderId)
- getStudentEnrollments(studentId, page, limit, status)
- getCourseEnrollments(courseId, page, limit, adminId)
- getEnrollmentById(enrollmentId)
- updateEnrollmentStatus(enrollmentId, status)
- canStudentAccessCourse(studentId, courseId)
- getEnrollmentByStudentAndCourse(studentId, courseId)
- updateLastWatchedVideo(enrollmentId, videoId)
```

**Features:**
- Duplicate enrollment prevention (unique constraint)
- Lifetime access (no expiry by default)
- Progress initialization on enrollment
- Course enrollment count auto-increment
- User's enrolled courses tracking
- Status management (active, paused, completed, cancelled)

### Progress Service (`progress.service.js`)
```javascript
// Core Functions:
- initializeProgressForEnrollment(enrollmentId)
- updateVideoProgress(enrollmentId, videoId, totalWatchTime, watchPercentage, deviceInfo, ipAddress)
- updateEnrollmentProgress(enrollmentId)
- getVideoProgress(enrollmentId, videoId)
- getEnrollmentProgress(enrollmentId, page, limit)
- canStudentWatchVideo(enrollmentId, videoId)
- getCourseProgressSummary(courseId)
- unlockNextVideo(enrollmentId, sequenceNumber)
```

**Security Features:**
- Server-side watch time validation (prevents time travel)
- Watch percentage validation against video duration
- Sequential access enforcement
- Auto-unlock of next video on completion
- Suspicious activity logging
- Completion threshold enforcement (95%)

---

## 🚀 API Endpoints (Postman Ready)

### **COURSE ENDPOINTS**

#### Public Endpoints

```
GET /api/courses
Query Parameters:
  - page (default: 1)
  - limit (default: 10, max: 50)
  - category (programming|design|business|marketing|other)
  - level (beginner|intermediate|advanced)
  - search (search in title/description)
  - sortBy (createdAt|totalEnrollments|price|averageRating)
  - order (asc|desc)

Response (200):
{
  "success": true,
  "data": {
    "courses": [...],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 50,
      "pages": 5
    }
  }
}
```

```
GET /api/courses/:courseId
Response (200): Course object with created by info

GET /api/courses/slug/:slug
Response (200): Course object by SEO-friendly slug
```

#### Admin Endpoints

```
POST /api/courses
Authorization: Bearer <accessToken>
Body:
{
  "title": "React Advanced Patterns",
  "description": "Learn advanced React patterns...",
  "category": "programming",
  "price": 4999,
  "level": "advanced",
  "tags": ["react", "javascript", "frontend"],
  "thumbnail": "https://..."
}
Response (201): Created course object

GET /api/courses/admin/my-courses?page=1&limit=10
Authorization: Bearer <accessToken>
Response (200): Paginated list of admin's courses

PUT /api/courses/:courseId
Authorization: Bearer <accessToken>
Body: Any course fields to update
Response (200): Updated course object

DELETE /api/courses/:courseId
Authorization: Bearer <accessToken>
Response (200): Success message
```

---

### **VIDEO ENDPOINTS**

#### Public Endpoints

```
GET /api/videos/course/:courseId?page=1&limit=20&sortBy=sequenceNumber
Response (200): Paginated list of videos in sequence order

GET /api/videos/demo/course/:courseId
Response (200): Only demo videos (accessible before payment)

GET /api/videos/:videoId
Response (200): Single video object
```

#### Admin Endpoints

```
POST /api/videos
Authorization: Bearer <accessToken>
Body:
{
  "title": "Introduction to React",
  "courseId": "64f123abc",
  "youtubeVideoId": "dQw4w9WgXcQ",
  "duration": 1256,
  "sequenceNumber": 1,
  "isDemo": true,
  "description": "...",
  "thumbnail": "https://..."
}
Response (201): Created video object

PUT /api/videos/:videoId
Authorization: Bearer <accessToken>
Body: Video fields to update
Response (200): Updated video object

DELETE /api/videos/:videoId
Authorization: Bearer <accessToken>
Response (200): Success message
```

---

### **ENROLLMENT ENDPOINTS**

#### Student Endpoints

```
POST /api/enrollments
Authorization: Bearer <accessToken>
Body:
{
  "courseId": "64f123abc",
  "razorpayPaymentId": "pay_xxxxx",
  "razorpayOrderId": "order_xxxxx"
}
Response (201): Enrollment object + progress initialized

GET /api/enrollments?page=1&limit=10&status=active
Authorization: Bearer <accessToken>
Response (200): Student's enrollments with course details

GET /api/enrollments/:enrollmentId
Authorization: Bearer <accessToken>
Response (200): Enrollment with progress info

GET /api/enrollments/:courseId/access
Authorization: Bearer <accessToken>
Response (200): { "hasAccess": true/false }

PATCH /api/enrollments/:enrollmentId/status
Authorization: Bearer <accessToken>
Body:
{
  "status": "active|paused|completed|cancelled"
}
Response (200): Updated enrollment
```

#### Admin Endpoints

```
GET /api/enrollments/course/:courseId/enrollments?page=1&limit=10
Authorization: Bearer <accessToken>
Response (200): All enrollments for course with student details
```

---

### **PROGRESS ENDPOINTS**

#### Student Endpoints

```
PUT /api/progress
Authorization: Bearer <accessToken>
Body:
{
  "enrollmentId": "64f123abc",
  "videoId": "64f456def",
  "totalWatchTime": 845,
  "watchPercentage": 67.5,
  "deviceInfo": "Chrome on Windows",
  "ipAddress": "192.168.1.1"
}
Response (200): Updated progress object

GET /api/progress/:enrollmentId?page=1&limit=20
Authorization: Bearer <accessToken>
Response (200): All video progress for enrollment

GET /api/progress/:enrollmentId/:videoId
Authorization: Bearer <accessToken>
Response (200): Single video progress with watch sessions

GET /api/progress/:enrollmentId/:videoId/access
Authorization: Bearer <accessToken>
Response (200): { "canAccess": true/false }
```

#### Admin Endpoints

```
GET /api/progress/course/:courseId/summary
Authorization: Bearer <accessToken>
Response (200):
{
  "totalEnrollments": 50,
  "completedEnrollments": 12,
  "activeEnrollments": 38,
  "averageProgress": 68
}
```

---

## 🔒 Security Implementation

### Sequential Video Access Control
1. First video accessible on enrollment
2. Progress record created for all videos
3. `canAccess` flag only true for current + completed
4. Next video unlocked automatically when:
   - Previous video watched ≥ 95%
   - Watch percentage validated server-side

### Progress Validation (Server-Side Only)
- Watch time can only increase (prevents rewind manipulation)
- Watch percentage capped at actual watch duration
- Suspicious data logged and flagged
- All calculations done on backend

### Access Control Layers
1. **Authentication**: JWT in cookies
2. **Authorization**: Role-based (admin/student)
3. **Course Access**: Enrollment status + expiry check
4. **Video Access**: Enrollment + sequential status + demo flag
5. **Progress**: Ownership verification + watch time validation

---

## 📦 Request/Response Examples

### Create Course (Admin)

**Request:**
```bash
curl -X POST http://localhost:5000/api/courses \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Advanced JavaScript Patterns",
    "description": "Master design patterns in JavaScript with real-world examples...",
    "category": "programming",
    "price": 2999,
    "level": "advanced",
    "tags": ["javascript", "patterns", "advanced"],
    "requirements": ["Basic JavaScript knowledge", "Understanding of OOP"],
    "learningOutcomes": ["Master design patterns", "Write scalable code"]
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Course created successfully",
  "data": {
    "_id": "64f789abc",
    "title": "Advanced JavaScript Patterns",
    "slug": "advanced-javascript-patterns",
    "description": "Master design patterns in JavaScript...",
    "category": "programming",
    "price": 2999,
    "level": "advanced",
    "totalVideos": 0,
    "demoVideosCount": 0,
    "totalEnrollments": 0,
    "isPublished": false,
    "createdBy": "64f123abc",
    "createdAt": "2024-02-09T10:30:00Z",
    "updatedAt": "2024-02-09T10:30:00Z"
  },
  "timestamp": "2024-02-09T10:30:00Z"
}
```

### Add Video to Course (Admin)

**Request:**
```bash
curl -X POST http://localhost:5000/api/videos \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Understanding Closures",
    "courseId": "64f789abc",
    "youtubeVideoId": "dQw4w9WgXcQ",
    "duration": 1256,
    "sequenceNumber": 1,
    "isDemo": true,
    "description": "Deep dive into JavaScript closures"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Video created successfully",
  "data": {
    "_id": "64f456def",
    "title": "Understanding Closures",
    "courseId": "64f789abc",
    "youtubeVideoId": "dQw4w9WgXcQ",
    "duration": 1256,
    "sequenceNumber": 1,
    "isDemo": true,
    "totalViews": 0,
    "completionRate": 0,
    "isActive": true,
    "createdAt": "2024-02-09T10:35:00Z"
  },
  "timestamp": "2024-02-09T10:35:00Z"
}
```

### Enroll in Course (Student - Post-Payment)

**Request:**
```bash
curl -X POST http://localhost:5000/api/enrollments \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "courseId": "64f789abc",
    "razorpayPaymentId": "pay_JXVmm7HqrNZqhO",
    "razorpayOrderId": "order_JXVmm5V6zFCNX4"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully enrolled in course",
  "data": {
    "_id": "64f999xyz",
    "studentId": "64f111aaa",
    "courseId": "64f789abc",
    "razorpayPaymentId": "pay_JXVmm7HqrNZqhO",
    "status": "active",
    "enrollmentDate": "2024-02-09T10:40:00Z",
    "overallProgress": 0,
    "totalVideosWatched": 0,
    "isCompleted": false,
    "hasCertificate": false
  },
  "timestamp": "2024-02-09T10:40:00Z"
}
```

### Update Video Progress (Student)

**Request:**
```bash
curl -X PUT http://localhost:5000/api/progress \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "enrollmentId": "64f999xyz",
    "videoId": "64f456def",
    "totalWatchTime": 1200,
    "watchPercentage": 95.5,
    "deviceInfo": "Chrome on MacOS",
    "ipAddress": "203.0.113.42"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Progress updated successfully",
  "data": {
    "_id": "64f555qqq",
    "enrollmentId": "64f999xyz",
    "videoId": "64f456def",
    "totalWatchTime": 1200,
    "watchPercentage": 95.5,
    "isCompleted": true,
    "completedAt": "2024-02-09T10:50:00Z",
    "watchSessions": [
      {
        "sessionId": "64f456def-1707475800000",
        "startTime": "2024-02-09T10:40:00Z",
        "endTime": "2024-02-09T10:50:00Z",
        "watchedDuration": 1200,
        "deviceInfo": "Chrome on MacOS",
        "ipAddress": "203.0.113.42"
      }
    ]
  },
  "timestamp": "2024-02-09T10:50:00Z"
}
```

---

## 🎓 Sequential Video Access Flow

```
Student enrolls in course
    ↓
Progress initialized for all videos
    ↓
Video 1: canAccess = true ✅
Video 2-N: canAccess = false
    ↓
Student watches Video 1
    ↓
Frontend sends watchPercentage to backend
    ↓
Backend validates:
  - Time can only increase
  - Percentage matches duration
  - No suspicious jumps
    ↓
If watchPercentage >= 95%:
  - Mark as completed
  - Unlock Video 2: canAccess = true
  - Update enrollment progress
    ↓
Student can now watch Video 2
    ↓
Repeat for all videos
    ↓
If all videos completed:
  - Mark enrollment as completed
  - Ready for certificate generation (Phase 5)
```

---

## 📋 Postman Collection Included

Import `postman_collection_phase2.json` to test all endpoints with:
- Pre-built requests
- Variable management
- Authentication flow
- Example payloads
- Response validation

---

## ⚡ Performance Optimizations

- **Indexes**: Compound indexes for frequent query patterns
- **Lean Queries**: Use `.lean()` for read-only operations
- **Pagination**: All list endpoints support pagination
- **Selective Population**: Only populate referenced data when needed
- **Unique Constraints**: Prevent duplicate enrollments per student-course combo

---

## 🔄 Data Flow Diagram

```
User Registration/Login (Phase 1)
    ↓
Browse Courses (Public) ← Demo Videos
    ↓
Payment Processing (Phase 3)
    ↓
Enrollment Created → Progress Initialized
    ↓
Watch Video 1 (Demo accessible before)
    ↓
Progress Updated (Server-validated)
    ↓
Sequential Unlock → Video 2 accessible
    ↓
Repeat → All videos completed
    ↓
Generate Certificate (Phase 5)
```

---

## 🧪 Testing Scenarios

### Demo Video Access (No Enrollment)
```bash
GET /api/videos/demo/course/:courseId
# Returns demo videos without requiring enrollment
```

### Sequential Access Enforcement
1. Student can access Video 1 only
2. Try to access Video 3 → 403 Forbidden
3. Complete Video 1 (95%+) → Video 2 unlocked
4. Complete Video 2 → Video 3 unlocked

### Progress Manipulation Prevention
- Try to increase watch time: ✅ Allowed
- Try to decrease watch time: ❌ Rejected
- Try 150% watch percentage: ❌ Capped at 100%
- Try 3-hour watch for 1-hour video: ❌ Flagged as suspicious

---

## 📈 Progress Completion Calculation

```
Overall Progress = (Videos Completed / Total Videos) × 100%

Example:
- Total Videos: 10
- Completed: 6
- Overall Progress: 60%
- Course Completed: No (requires 95% = all 10 videos)

When Completed:
- 10/10 videos completed
- Certificate generated
- Enrollment marked as "completed"
```

---

## ✅ Phase 2 Checklist

- ✅ Course schema with indexing
- ✅ Video schema with YouTube integration
- ✅ Enrollment schema with payment reference
- ✅ Progress schema with server-side validation
- ✅ Demo video support
- ✅ Sequential video access enforcement
- ✅ Server-side watch time validation
- ✅ Auto-unlock on completion
- ✅ All CRUD operations
- ✅ Admin management endpoints
- ✅ Student progress tracking
- ✅ Course statistics (enrollments, progress)
- ✅ Pagination and filtering
- ✅ Error handling
- ✅ Authorization checks

---

## 🔄 Next Phase (Phase 3)

When ready, **Phase 3** will implement:
- **Payment Processing**: Razorpay integration
- **Order Creation**: Server-side order management
- **Payment Verification**: Signature validation
- **Enrollment Trigger**: Auto-enrollment after payment
- **Payment Logging**: Complete audit trail
- **Webhook Handling**: Payment status updates

**Status**: ✅ Phase 2 Complete and Production Ready

**Next Command**: `Proceed to next module as per plan`
