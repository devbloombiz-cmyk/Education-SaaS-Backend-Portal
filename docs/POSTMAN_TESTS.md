Postman Testing Guide — Skill Academy Backend

Overview
- This guide provides example requests, headers, and sample bodies to test core flows: Auth, Admin video upload, Enrollment, Progress, and Playback token.

Common headers
- `Content-Type`: `application/json` (for JSON endpoints)
- `Authorization`: `Bearer <accessToken>` (for protected endpoints)
- `x-device-id`: `<client-generated-uuid>` (recommended on login and subsequent requests)

1) Authentication (OTP example)
- Request: POST /api/auth/request-otp
  Body: { "phone": "+911234567890" }
- Request: POST /api/auth/verify-otp
  Body: { "phone": "+911234567890", "otp": "123456", "deviceId": "<uuid>" }
  Response: { accessToken, refreshToken, user }

2) Admin — Upload video (file)
- Request: POST /api/videos/upload
  Headers: `Authorization: Bearer <adminToken>`
  Body: multipart/form-data
    - file: (binary)
    - title: "Intro to Node"
    - description: "Lesson 1"
    - courseId: "<courseId>"
    - sectionId: "<sectionId>"
    - sequenceNumber: 1
    - isDemo: false

  Success response: 201 Created
  Body: { video: { _id, title, provider: 'VIMEO', providerVideoId, duration, sequenceNumber } }

3) Student — Enroll
- Request: POST /api/enrollments
  Headers: Authorization + x-device-id
  Body: { "courseId": "<courseId>" }
  Response: 201 Created { enrollment }

4) Get course structure
- Request: GET /api/courses/:courseId or GET /api/enrollments/:enrollmentId (as implemented)
  Headers: Authorization
  Response: { sections: [{ section, videos: [{ _id, title, provider, providerVideoId, sequenceNumber, duration }] }] }

5) Playback token (student)
- Request: GET /api/videos/:videoId/playback-token
  Headers: Authorization
  Response: { token, expiresIn, video: { id, provider, providerVideoId } }

6) Progress update (every 20s)
- Request: POST /api/progress/update
  Headers: Authorization
  Body: { "enrollmentId": "<enrollmentId>", "videoId": "<videoId>", "watchedSeconds": 120 }
  Response: { progress: { watchedSeconds, completed, lastUpdatedAt } }

7) Check video access
- Request: GET /api/progress/enrollment/:enrollmentId/video/:videoId/access
  Headers: Authorization
  Response: { canAccess: true }

8) Admin — Delete video
- Request: DELETE /api/videos/:videoId
  Headers: Authorization
  Response: { message: 'Video deleted successfully' }

Testing tips
- Use a stable `x-device-id` value to test device invalidation flows — log in from another client with a different `x-device-id` and observe that the previous session receives `401` on subsequent requests.
- For progress: simulate timeupdate by incrementing `watchedSeconds` in steps and call the progress API every 20s; verify completion when `watchedSeconds >= duration - 20`.
- For Vimeo uploads: test with small test video files and check Vimeo dashboard to confirm privacy settings.

Postman collection snippets (quick)
- Create environment variables: `baseUrl`, `adminToken`, `studentToken`, `deviceId`, `courseId`, `sectionId`, `videoId`, `enrollmentId`.
- Create requests as above and use `{{baseUrl}}/api/...` in URLs.
