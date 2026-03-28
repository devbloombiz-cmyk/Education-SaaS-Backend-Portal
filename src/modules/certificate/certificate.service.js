import Certificate from './certificate.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import Course from '../course/course.schema.js';
import User from '../user/user.schema.js';
import Video from '../video/video.schema.js';
import Progress from '../progress/progress.schema.js';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import fs from 'fs/promises';
import path from 'path';
import { generatePdfBuffer } from '../../services/pdfService.js';
import { formatDate } from '../../utils/pdfFormatters.js';

const CERTIFICATE_CACHE_DIR = path.resolve(process.cwd(), 'tmp', 'generated-pdfs', 'certificates');
const CERTIFICATE_LOGO_PATH = path.resolve(process.cwd(), 'src', 'templates', 'assets', 'oglogo.png');
const CERTIFICATE_BACKGROUND_PATH = path.resolve(process.cwd(), 'src', 'templates', 'assets', 'background.jpg');
const CERTIFICATE_TEMPLATE_PATH = path.resolve(process.cwd(), 'src', 'templates', 'certificate.hbs');

let certificateLogoDataUri = null;
let certificateBackgroundDataUri = null;

const readImageDataUri = async (absolutePath, mimeType) => {
  const imageBuffer = await fs.readFile(absolutePath);
  return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
};

const getCertificateLogoDataUri = async () => {
  if (certificateLogoDataUri) {
    return certificateLogoDataUri;
  }

  try {
    certificateLogoDataUri = await readImageDataUri(CERTIFICATE_LOGO_PATH, 'image/png');
    return certificateLogoDataUri;
  } catch (error) {
    logger.warn('Certificate logo not found, rendering without logo', {
      path: CERTIFICATE_LOGO_PATH,
      message: error.message,
    });
    return null;
  }
};

const getCertificateBackgroundDataUri = async () => {
  if (certificateBackgroundDataUri) {
    return certificateBackgroundDataUri;
  }

  try {
    certificateBackgroundDataUri = await readImageDataUri(CERTIFICATE_BACKGROUND_PATH, 'image/jpeg');
    return certificateBackgroundDataUri;
  } catch (error) {
    logger.warn('Certificate background image not found, rendering with fallback background', {
      path: CERTIFICATE_BACKGROUND_PATH,
      message: error.message,
    });
    return null;
  }
};

const createDemoCertificate = (studentId, courseId) => {
  return {
    certificateId: `DEMO-CERT-${Date.now()}`,
    pdfUrl: `${env.BASE_URL}/assets/demo-certificate.pdf`,
    userId: studentId,
    courseId,
    generatedAt: new Date(),
  };
};

const requestCertificateFromService = async (payload) => {
  if (!env.CERTIFICATE_SERVICE_URL) {
    throw new Error('Certificate service not configured');
  }

  const response = await fetch(env.CERTIFICATE_SERVICE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.CERTIFICATE_API_KEY || '',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Certificate service error: ${message}`);
  }

  return response.json();
};

const ensureCourseCompletion = async (studentId, courseId) => {
  const enrollment = await Enrollment.findOne({ studentId, courseId });

  if (!enrollment) {
    throw new Error('Enrollment not found');
  }

  if (enrollment.isCompleted) {
    return enrollment;
  }

  const course = await Course.findById(courseId);
  if (!course) {
    throw new Error('Course not found');
  }

  const totalVideos = await Video.countDocuments({
    courseId,
    isPublished: true,
    isActive: true,
  });

  const completedVideos = await Progress.countDocuments({
    studentId,
    courseId,
    isCompleted: true,
  });

  const percentage = totalVideos > 0
    ? Math.round((completedVideos / totalVideos) * 100)
    : 0;

  if (percentage < (course.completionThreshold || 95)) {
    throw new Error('Course not completed');
  }

  enrollment.isCompleted = true;
  enrollment.completionDate = new Date();
  enrollment.completionPercentage = percentage;
  await enrollment.save();

  return enrollment;
};

const generateCertificate = async (studentId, courseId) => {
  try {
    await ensureCourseCompletion(studentId, courseId);

    const existing = await Certificate.findOne({ userId: studentId, courseId });
    if (existing) {
      return existing;
    }

    let certificatePayload;

    if (env.DEMO_MODE) {
      certificatePayload = createDemoCertificate(studentId, courseId);
    } else {
      const student = await User.findById(studentId).lean();
      const course = await Course.findById(courseId).lean();

      if (!student || !course) {
        throw new Error('Course or student not found');
      }

      const serviceResult = await requestCertificateFromService({
        studentId,
        studentName: student.name,
        courseId,
        courseTitle: course.title,
        issuedAt: new Date().toISOString(),
      });

      certificatePayload = {
        certificateId: serviceResult.certificateId,
        pdfUrl: serviceResult.pdfUrl,
        userId: studentId,
        courseId,
        generatedAt: new Date(),
      };
    }

    const certificate = await Certificate.create(certificatePayload);

    await Enrollment.findOneAndUpdate(
      { studentId, courseId },
      {
        hasCertificate: true,
        certificateId: certificate._id,
        certificateIssuedDate: new Date(),
      }
    );

    return certificate;
  } catch (error) {
    logger.error('Error generating certificate:', error);
    throw error;
  }
};

const getCertificateByCourse = async (studentId, courseId) => {
  try {
    const certificate = await Certificate.findOne({ userId: studentId, courseId });

    if (!certificate) {
      throw new Error('Certificate not found');
    }

    return certificate;
  } catch (error) {
    logger.error('Error fetching certificate:', error);
    throw error;
  }
};

const downloadCertificatePdf = async (studentId, courseId) => {
  await ensureCourseCompletion(studentId, courseId);

  const [student, course] = await Promise.all([
    User.findById(studentId).select('name email').lean(),
    Course.findById(courseId).select('title').lean(),
  ]);

  if (!student || !course) {
    throw new Error('Course or student not found');
  }

  let certificate = await Certificate.findOne({ userId: studentId, courseId });
  if (!certificate) {
    certificate = await Certificate.create({
      userId: studentId,
      courseId,
      certificateId: `CERT-${Date.now()}`,
      generatedAt: new Date(),
      pdfUrl: `/api/certificate/${courseId}/download`,
    });
  }

  await fs.mkdir(CERTIFICATE_CACHE_DIR, { recursive: true });
  const fileName = `Certificate-${course.title.replace(/\s+/g, '-').slice(0, 40)}-${certificate.certificateId}.pdf`;
  const filePath = path.join(CERTIFICATE_CACHE_DIR, `${certificate.certificateId}.pdf`);

  try {
    const [cachedStat, templateStat] = await Promise.all([
      fs.stat(filePath),
      fs.stat(CERTIFICATE_TEMPLATE_PATH),
    ]);

    // Regenerate if template file is newer than cached PDF.
    if (cachedStat.mtimeMs >= templateStat.mtimeMs) {
      const cached = await fs.readFile(filePath);
      return { buffer: cached, fileName };
    }
  } catch {
    // generate below
  }

  const completionEnrollment = await Enrollment.findOne({ studentId, courseId })
    .select('completionDate');

  const logoDataUri = await getCertificateLogoDataUri();
  const backgroundImageDataUri = await getCertificateBackgroundDataUri();

  const context = {
    company: {
      name: process.env.COMPANY_NAME || 'Sabka Skill Academy',
    },
    student: {
      name: student.name || 'Student',
    },
    course: {
      title: course.title || 'Course',
    },
    completionDate: formatDate(completionEnrollment?.completionDate || new Date()),
    certificateId: certificate.certificateId,
    logoDataUri,
    backgroundImageDataUri,
  };

  const buffer = await generatePdfBuffer({
    templateName: 'certificate',
    context,
  });

  await fs.writeFile(filePath, buffer);

  certificate.generatedAt = new Date();
  certificate.pdfUrl = `/api/certificate/${courseId}/download`;
  await certificate.save();

  return { buffer, fileName };
};

export {
  generateCertificate,
  getCertificateByCourse,
  downloadCertificatePdf,
};
