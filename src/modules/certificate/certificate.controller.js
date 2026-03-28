import { sendSuccess, sendError } from '../../utils/response.js';
import {
  generateCertificate,
  getCertificateByCourse,
  downloadCertificatePdf,
} from './certificate.service.js';
import logger from '../../utils/logger.js';

const generateCertificateHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.body;

    const certificate = await generateCertificate(studentId, courseId);

    sendSuccess(res, certificate, 201, 'Certificate generated successfully');
  } catch (error) {
    logger.error('Error in generateCertificateHandler:', error);

    if (error.message.includes('Enrollment not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else if (error.message.includes('Course not completed')) {
      sendError(res, 400, 'Course not completed', 'COURSE_NOT_COMPLETED');
    } else if (error.message.includes('Course or student not found')) {
      sendError(res, 404, 'Course or student not found', 'NOT_FOUND');
    } else if (error.message.includes('Certificate service not configured')) {
      sendError(res, 500, 'Certificate service not configured', 'CERT_SERVICE_MISSING');
    } else {
      sendError(res, 500, 'Failed to generate certificate', 'CERT_GENERATE_ERROR');
    }
  }
};

const getCertificateHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const certificate = await getCertificateByCourse(studentId, courseId);

    sendSuccess(res, certificate, 200, 'Certificate retrieved successfully');
  } catch (error) {
    logger.error('Error in getCertificateHandler:', error);

    if (error.message.includes('Certificate not found')) {
      sendError(res, 404, 'Certificate not found', 'CERT_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve certificate', 'CERT_GET_ERROR');
    }
  }
};

const downloadCertificateHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const { buffer, fileName } = await downloadCertificatePdf(studentId, courseId);

    const pdfBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    return res.status(200).send(pdfBuffer);
  } catch (error) {
    logger.error('Error in downloadCertificateHandler:', error);

    if (error.message.includes('Enrollment not found')) {
      return sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    }
    if (error.message.includes('Course not completed')) {
      return sendError(res, 400, 'Course not completed', 'COURSE_NOT_COMPLETED');
    }
    if (error.message.includes('Course or student not found')) {
      return sendError(res, 404, 'Course or student not found', 'NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to download certificate', 'CERT_DOWNLOAD_ERROR');
  }
};

export {
  generateCertificateHandler,
  getCertificateHandler,
  downloadCertificateHandler,
};
