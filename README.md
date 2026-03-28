# Skill Academy Backend — Production Architecture

This repository contains the backend architecture for Skill Academy — an enterprise-grade SaaS course platform. The system is designed for scalability, security, and maintainability in production environments.

---

**Contents**
- Architecture overview
- Environment variables
- Models and collections
- API endpoints (summary)
- Vimeo integration details
- Security architecture
- Frontend integration guidance (Admin & Student flows)
- Postman examples and notes

---

**Architecture (high-level)**

- API server: Node.js + Express. Keep controllers thin and services testable.
- Database: MongoDB with Mongoose ODM. Schemas are normalized for joins where necessary and optimized with indexes.
- Media: Vimeo for secure video hosting (private videos + domain embed allowlist + disabled download). All Vimeo operations happen server-side.
- Auth: JWT-based authentication with server-enforced single-device sessions (DeviceSession collection). JWTs carry a `deviceId` claim.
- Progress & Unlocks: per-video `Progress` documents and per-course `Enrollment` documents manage unlocked and completed states.
- Anti-piracy: server-issued headers, tokenized playback, and frontend detection (screen-recording detection + watermark overlays).

**Key design principles**
- Separation of concerns: `services` for external integrations (Vimeo), `models` for data, `modules/*` for domain controllers/routes.
- Scale readiness: stateless API nodes; sessions stored in DB (or Redis) to coordinate device invalidation.
- Security-first: never expose Vimeo tokens to the client; all video upload/delete/update occur server-side.

---

Environment variables (required)

- `MONGO_URI` — MongoDB connection string
- `JWT_SECRET` — secret for signing access tokens
- `JWT_EXPIRES_IN` — token TTL
- `VIMEO_ACCESS_TOKEN` — Vimeo API access token (server-side)
- `VIDEO_EMBED_WHITELIST` — comma-separated domains allowed to embed (frontend domain)
- `PORT` — server port

Optional / for advanced setups
- `VIMEO_CLIENT_ID`, `VIMEO_CLIENT_SECRET` — for OAuth flows

---

Models added (location: `src/models`)

- `Course` — course metadata
- `Section` — course sections with ordering
- `Video` — video document mapping to Vimeo video id and security settings
- `Enrollment` — per-user course tracking: unlocked and completed videos
- `Progress` — per-user per-video watchedSeconds and completion flag
- `DeviceSession` — per-user device record for single-device restriction

---

Vimeo integration (`src/services/vimeoService.js`)

- Functions: `uploadVideo(filePath, metadata)`, `deleteVideo(videoId)`, `updateVideo(videoId, data)`
- Uses Vimeo TUS upload approach. The service expects `VIMEO_ACCESS_TOKEN` in environment.
- All operations are server-side; frontend receives only Vimeo embed URLs (not tokens).
- Security settings on Vimeo: private videos, domain embedding whitelist, downloads disabled, watermarking enabled via Vimeo settings or on upload metadata (apply via `updateVideo`).

Notes for Vimeo dashboard

- Ensure `VIMEO_ACCESS_TOKEN` is created with adequate scopes: `private`, `edit`, `upload`, `video_files`.
- Add your production domain(s) to Vimeo domain-level embed whitelist and apply default privacy policies.

---

APIs (summary)

Admin (requires admin role)
- `POST /admin/videos` — upload video (multipart form `file`) -> backend uploads to Vimeo -> stores `Video` doc
- `PUT /admin/videos/:id` — update metadata (and optionally call Vimeo update)
- `DELETE /admin/videos/:id` — delete from Vimeo and DB

Student
- `POST /enroll` — enroll in course
- `GET /enrollments` — list user's enrollments
- `GET /courses/:courseId/structure` — get full structure (sections + videos)
- `POST /progress` — periodic progress update (every ~20s from frontend)
- `GET /progress?videoId=...` — get saved progress

Progress / completion rules

- Frontend emits `timeupdate` events and sends progress every 20 seconds to `POST /progress` with `{ videoId, watchedSeconds }`.
- Backend stores `watchedSeconds` and marks `completed` when `watchedSeconds >= videoDuration - 20` seconds.
- When a video completes, backend updates `Enrollment.completedVideoIds` and unlocks the next lesson (by order) by adding to `Enrollment.unlockedVideoIds`.

Anti-skipping logic (frontend)

- Prevent jumping ahead: if `currentTime > lastWatchedTime + 5s`, reset player to `lastWatchedTime`.
- Watermark overlay: persistently show dynamic watermark with student name, enrollment id, and current timestamp.
- Screen-record detection: frontend should attempt to detect screen capture APIs and notify backend. If detected, pause and invalidate session.

Device restriction

- Single active device: when user logs in from a new device (frontend provides `deviceId`), backend deactivates other `DeviceSession` records for that user.
- Protected endpoints validate that the token's deviceId matches an active `DeviceSession`.

Security notes

- Never embed `VIMEO_ACCESS_TOKEN` in frontend code.
- Use HTTPS everywhere and HSTS.
- Rate-limit critical endpoints (login, progress) and monitor anomalies.
- Sanitize and validate every incoming request.

Frontend guidance — Admin

1. Login as Admin
2. Create Category -> Course -> Section
3. Upload video: send `multipart/form-data` to `POST /admin/videos` with `file` and metadata
4. On success, backend returns Video doc with `vimeoVideoId` for embedding in UI

Frontend guidance — Student

1. Register / Login (include `deviceId` generated by frontend)
2. Browse categories/courses
3. Enroll in a course via `POST /enroll`
4. Load course structure and video embeds via Vimeo Player (use returned embed URL)
5. On player `timeupdate`, enforce anti-skip and emit progress to `POST /progress` every 20s
6. Show watermark overlay on the player continuously with student details

Postman examples

- Example requests are available in the project's Postman collections (add examples referencing endpoints above). Use `Authorization: Bearer <token>` header for authenticated endpoints.

Next steps & operational notes

- Install required packages: `axios`, `tus-js-client`, `mongoose`, `multer` (for uploads), `jsonwebtoken`, and others already used by the repo.
- For production TUS uploads consider using a dedicated upload node/container and offloading to background jobs (Bull + Redis) for large files.
- Consider storing session cache in Redis for faster device-session checks in high throughput scenarios.

---

If you'd like, I can:
- wire these routes into `src/app.js` and register middlewares (auth, antiPiracyHeaders)
- add unit tests for services and controllers
- create Postman collection snippets for every endpoint
