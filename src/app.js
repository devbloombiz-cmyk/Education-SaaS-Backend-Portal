import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import { generalRateLimiter, readRateLimiter } from './middlewares/rateLimit.middleware.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import authRoutes from './modules/auth/auth.routes.js';
import categoryRoutes from './modules/category/category.routes.js';
import courseRoutes from './modules/course/course.routes.js';
import videoRoutes from './modules/video/video.routes.js';
import sectionRoutes from './modules/section/section.routes.js';
import enrollmentRoutes from './modules/enrollment/enrollment.routes.js';
import progressRoutes from './modules/progress/progress.routes.js';
import paymentRoutes from './modules/payment/payment.routes.js';
import completionRoutes from './modules/completion/completion.routes.js';
import certificateRoutes from './modules/certificate/certificate.routes.js';
import studentRoutes from './modules/student/student.routes.js';
import userRoutes from './modules/user/user.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import roleRoutes from './modules/role/role.routes.js';
import heroRoutes from './modules/hero/hero.routes.js';
import leadPublicRoutes from './modules/lead/lead.public.routes.js';
import leadAdminRoutes from './modules/lead/lead.admin.routes.js';
import resumePublicRoutes from './modules/resume/resume.public.routes.js';
import resumeAdminRoutes from './modules/resume/resume.admin.routes.js';
import invoiceRoutes from './modules/invoice/invoice.routes.js';
import pdfRoutes from './modules/pdf/pdf.routes.js';
import logger from './utils/logger.js';
import cors from "cors";

const app = express();
const configuredOrigins = String(env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://192.168.29.170:5173',
  'https://sabkaskillacademy.com',
  'https://www.sabkaskillacademy.com',
];

const allowedOrigins = Array.from(new Set([
  ...defaultAllowedOrigins,
  ...configuredOrigins,
]));

const corsBypassPaths = [
  '/api/payment/verify',
  '/api/payment/webhook',
  '/api/resume-builder/payment/verify',
];

const nullOriginAllowedPaths = [
  '/api/payment/verify',
  '/api/payment/webhook',
  '/api/resume-builder/payment/verify',
  '/health',
  '/api/docs'
];
const corsOptionsDelegate = (req, callback) => {

  const origin = req.header('Origin');
  const requestPath = req.originalUrl || '';
  const exposedHeaders = ['Content-Disposition', 'Content-Type', 'Content-Length'];

  const bypassCorsForPath = corsBypassPaths.some((path) => requestPath.startsWith(path));
  if (bypassCorsForPath) {
    return callback(null, {
      origin: true,
      credentials: true,
      exposedHeaders,
    });
  }

  // Requests without Origin are typically server-to-server, SSR, health checks,
  // mobile clients, Postman, or same-origin proxy flows. CORS should not block these.
  if (!origin) {
    return callback(null, {
      origin: false,
      credentials: true,
      exposedHeaders,
    });
  }

  const isNullOrigin = origin === 'null';

  const allowNullOrigin =
    isNullOrigin &&
    nullOriginAllowedPaths.some((path) =>
      requestPath.startsWith(path)
    );

  if (allowNullOrigin) {
    return callback(null, {
      origin: true,
      credentials: true,
      exposedHeaders,
    });
  }

  if (allowedOrigins.includes(origin)) {
    return callback(null, {
      origin: true,
      credentials: true,
      exposedHeaders,
    });
  }

  logger.warn(`Blocked by CORS: ${origin}`, { path: requestPath });

  return callback(new Error('Not allowed by CORS'));
};
// Trust proxy (important for rate limiting with reverse proxy)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
 contentSecurityPolicy: {
  directives: {
    defaultSrc: ["'self'"],
    connectSrc: ["'self'", "https://smartgateway.hdfcuat.bank.in", "https://smartgateway.hdfcbank.com"],
    frameSrc: ["'self'", "https://smartgateway.hdfcuat.bank.in", "https://smartgateway.hdfcbank.com"],
  }
}
}));


app.use(
  cors(corsOptionsDelegate)
);

// Body parser middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Cookie parser
app.use(cookieParser());

// General rate limiter (applied to all routes)
app.use((req, res, next) => {
  if (
    req.originalUrl.startsWith('/api/payment/verify') ||
    req.originalUrl.startsWith('/api/resume-builder/payment/verify')
  ) {
    return next();
  }

  const method = String(req.method || '').toUpperCase();
  const isReadMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';

  const limiter = isReadMethod ? readRateLimiter : generalRateLimiter;
  return limiter(req, res, next);
});
// Request logging
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/sections', sectionRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/completion', completionRoutes);
app.use('/api/certificate', certificateRoutes);
app.use('/api/invoice', invoiceRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/user', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/hero', heroRoutes);
app.use('/api/leads', leadPublicRoutes);
app.use('/api/admin/leads', leadAdminRoutes);
app.use('/api/resume-builder', resumePublicRoutes);
app.use('/api/admin/resume-builder', resumeAdminRoutes);

// API Documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    message: 'Training Platform API Documentation',
    version: '1.0.0',
    endpoints: {
      auth: {
        'POST /api/auth/request-otp': 'Request OTP for authentication',
        'POST /api/auth/verify-otp': 'Verify OTP and get tokens',
        'POST /api/auth/refresh-token': 'Refresh access token',
        'POST /api/auth/logout': 'Logout (protected)',
        'GET /api/auth/profile': 'Get user profile (protected)',
      },
      user: {
        'POST /api/user/complete-profile': 'Complete user profile after first login',
      },
      categories: {
        'GET /api/categories': 'Get category tree (public)',
        'GET /api/categories/admin/all': 'Get all categories (Admin)',
        'POST /api/categories': 'Create category (Admin)',
        'PUT /api/categories/:categoryId': 'Update category (Admin)',
        'DELETE /api/categories/:categoryId': 'Delete category (Admin)',
      },
      admin: {
        'POST /api/admin/request-otp': 'Request OTP for admin login',
        'POST /api/admin/verify-otp': 'Verify OTP for admin login',
        'GET /api/admin/overview': 'Get admin overview stats',
        'GET /api/admin/courses': 'Get admin courses with filters',
        'POST /api/admin/users': 'Create admin user (SUPER_ADMIN only)',
      },
      leads: {
        'POST /api/leads': 'Create lead from website form (public)',
        'GET /api/admin/leads': 'List leads with filters, search, sort (Admin)',
        'GET /api/admin/leads/:id': 'Get lead details (Admin)',
        'POST /api/admin/leads': 'Create lead manually (Admin)',
        'PATCH /api/admin/leads/:id/status': 'Update lead status (Admin)',
        'PATCH /api/admin/leads/:id/notes': 'Update lead notes (Admin)',
        'PATCH /api/admin/leads/:id/assign': 'Assign lead to admin/support (Admin)',
        'POST /api/admin/leads/:id/convert': 'Convert lead (Admin)',
      },
      courses: {
        'GET /api/courses': 'Get all published courses with filters',
        'GET /api/courses/:courseId': 'Get course by ID',
        'GET /api/courses/slug/:slug': 'Get course by slug',
        'POST /api/courses': 'Create course (Admin)',
        'PUT /api/courses/:courseId': 'Update course (Admin)',
        'DELETE /api/courses/:courseId': 'Delete course (Admin)',
        'GET /api/courses/admin/my-courses': 'Get admin courses',
      },
      hero: {
        'GET /api/hero/left-courses': 'Get active hero-left cards (public)',
        'GET /api/hero/admin/left-courses': 'Get all hero-left cards (SUPER_ADMIN)',
        'POST /api/hero/admin/left-courses': 'Create hero-left card (SUPER_ADMIN)',
        'PUT /api/hero/admin/left-courses/:itemId': 'Update hero-left card (SUPER_ADMIN)',
        'DELETE /api/hero/admin/left-courses/:itemId': 'Delete hero-left card (SUPER_ADMIN)',
      },
      videos: {
        'GET /api/videos/course/:courseId': 'Get videos for course',
        'GET /api/videos/demo/course/:courseId': 'Get demo videos',
        'GET /api/videos/:videoId': 'Get video by ID',
        'POST /api/videos': 'Create video (Admin)',
        'PUT /api/videos/:videoId': 'Update video (Admin)',
        'DELETE /api/videos/:videoId': 'Delete video (Admin)',
      },
      enrollments: {
        'POST /api/enrollments': 'Enroll in course (Protected)',
        'GET /api/enrollments': 'Get student enrollments',
        'GET /api/enrollments/:enrollmentId': 'Get enrollment details',
        'GET /api/enrollments/:courseId/access': 'Check course access',
        'PATCH /api/enrollments/:enrollmentId/status': 'Update enrollment status',
        'GET /api/enrollments/course/:courseId/enrollments': 'Get course enrollments (Admin)',
      },
      progress: {
        'PUT /api/progress': 'Update video progress (legacy)',
        'POST /api/progress/update': 'Update progress by course + video',
        'GET /api/progress/:courseId': 'Get course progress for student',
        'GET /api/progress/enrollment/:enrollmentId': 'Get enrollment progress',
        'GET /api/progress/enrollment/:enrollmentId/video/:videoId': 'Get video progress',
        'GET /api/progress/enrollment/:enrollmentId/video/:videoId/access': 'Check video access',
        'GET /api/progress/course/:courseId/summary': 'Get course progress summary (Admin)',
      },
      payments: {
        'POST /api/payment/create': 'Create HDFC payment order/session for a course',
        'POST /api/payment/verify': 'Verify HDFC payment callback and grant access',
        'POST /api/payment/refund': 'Refund successful payment order',
        'GET /api/payment/status/:orderId': 'Get payment status by order ID',
        'GET /api/payment/my-orders': 'Student dashboard orders with enrollment/progress snapshot',
        'GET /api/payment/receipt/:orderId': 'Get receipt details for an order',
        'GET /api/payment/admin/orders': 'Admin/accountant payment monitor with filters',
        'GET /api/payment/admin/summary': 'Admin/accountant payment summary metrics',
      },
      completion: {
        'GET /api/completion/check/:courseId': 'Check course completion status',
      },
      certificates: {
        'POST /api/certificate/generate': 'Generate certificate for completed course',
        'GET /api/certificate/:courseId': 'Get certificate for course',
        'GET /api/certificate/:courseId/download': 'Download certificate PDF for completed course',
      },
      invoice: {
        'GET /api/invoice/:orderId': 'Download invoice PDF for successful order',
      },
      pdf: {
        'GET /api/pdf/invoice/:id': 'Download invoice PDF (contract endpoint)',
        'GET /api/pdf/certificate/:id': 'Download certificate PDF (contract endpoint)',
      },
      student: {
        'GET /api/student/enrollments': 'Get student enrollments',
      },
    },
  });
});

// 404 Handler
app.use(notFoundHandler);

// Error Handler (MUST be last)
app.use(errorHandler);

export default app;
