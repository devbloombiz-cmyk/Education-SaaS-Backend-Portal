import express from 'express';
import multer from 'multer';
import {
  createVideoHandler,
  getVideosByCourseHandler,
  getVideoByIdHandler,
  getDemoVideosHandler,
  updateVideoHandler,
  deleteVideoHandler,
  getPlaybackTokenHandler,
  uploadVideoFileHandler,
} from './video.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createVideoSchema,
  updateVideoSchema,
  getVideosSchema,
} from './video.validation.js';
import env from '../../config/env.js';

const router = express.Router();
const upload = multer({
  dest: 'tmp/uploads/',
  limits: {
    fileSize: env.VIDEO_UPLOAD_MAX_MB * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (String(file?.mimetype || '').startsWith('video/')) {
      cb(null, true);
      return;
    }

    cb(new Error('Only video files are allowed'));
  },
});

/** Public Endpoints */
router.get('/course/:courseId', validateRequest(getVideosSchema, 'query'), getVideosByCourseHandler);
router.get('/demo/course/:courseId', getDemoVideosHandler);
router.get('/:videoId/playback-token', authMiddleware, getPlaybackTokenHandler);
router.get('/:videoId', getVideoByIdHandler);

/** Admin Endpoints */
router.post('/', authMiddleware, roleMiddleware('admin'), validateRequest(createVideoSchema, 'body'), createVideoHandler);
router.post('/upload', authMiddleware, roleMiddleware('admin'), upload.single('file'), uploadVideoFileHandler);
router.put('/:videoId', authMiddleware, roleMiddleware('admin'), validateRequest(updateVideoSchema, 'body'), updateVideoHandler);
router.delete('/:videoId', authMiddleware, roleMiddleware('admin'), deleteVideoHandler);

export default router;
