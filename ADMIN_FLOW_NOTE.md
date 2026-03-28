# Admin Flow Notes (Phase 2)

## 1) Admin Login + Overview Flow
1. Admin requests OTP (email/mobile + role=admin + adminSecret).
2. Admin verifies OTP and receives JWT tokens.
3. Frontend stores access token in memory (or uses httpOnly cookie).
4. Admin calls overview endpoint to get totals.

Endpoint:
- GET /api/admin/overview (Admin only)

## 2) Course Creation + Sections + Videos Flow
1. Admin creates category tree (Pathway to Placement > Interview Preparation, Communication, etc.).
2. Admin creates a course and assigns a subcategory.
3. Admin creates sections for that course (Introduction, Basics, Intermediate, etc.).
4. Admin adds videos under a selected section, with sequence number per section.
5. Admin uses course content endpoint to see full structure.

Endpoints:
- POST /api/categories (Admin only)
- GET /api/categories (Public tree)
- POST /api/courses (Admin only)
- GET /api/courses/admin/my-courses (Admin only)
- POST /api/sections (Admin only)
- GET /api/sections/course/:courseId (Admin only)
- POST /api/videos (Admin only)
- GET /api/courses/:courseId/content (Admin only)

## 3) Student View Mapping
1. Student browses published courses.
2. Student enrolls (after payment).
3. Student sees course sections + videos in order.
4. Progress unlocks videos sequentially.

## 4) Postman Test Checklist
1. Login Admin (request OTP + verify OTP)
2. Create Course
3. Create Section(s)
4. Create Videos in each Section
5. Get Admin Content (course + sections + videos)
6. Get Admin Overview

## 5) Frontend Ideas (Admin)
- Dashboard widgets: total students, paid students, enrollments, average progress
- Course builder: left panel sections, right panel video list
- Drag-and-drop ordering for sections and videos
- Progress summary table per course
- Quick links: create course, create section, add video

## 6) Frontend Ideas (Student)
- Course detail: sections accordion with ordered videos
- Video player with progress bar + lock icon for next videos
- Enrollment status card with completion percentage
- Profile: enrolled courses + progress summary
