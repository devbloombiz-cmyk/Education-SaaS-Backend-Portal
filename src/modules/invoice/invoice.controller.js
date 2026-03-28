import { sendError } from '../../utils/response.js';
import { getInvoiceDownloadPayload } from './invoice.service.js';
import logger from '../../utils/logger.js';

const downloadInvoiceHandler = async (req, res) => {
  try {
    const studentId = req.user?.userId;
    const { orderId } = req.params;

    const { buffer, fileName } = await getInvoiceDownloadPayload({
      orderId,
      studentId,
    });

    const pdfBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    return res.status(200).send(pdfBuffer);
  } catch (error) {
    logger.error('Error in downloadInvoiceHandler:', error);

    if ((error?.message || '').includes('INVOICE_NOT_FOUND')) {
      return sendError(res, 404, 'Invoice not found', 'INVOICE_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to download invoice', 'INVOICE_DOWNLOAD_ERROR');
  }
};

export {
  downloadInvoiceHandler,
};
