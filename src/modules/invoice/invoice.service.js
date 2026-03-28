import fs from 'fs/promises';
import path from 'path';
import Order from '../payment/order.schema.js';
import { generatePdfBuffer } from '../../services/pdfService.js';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/pdfFormatters.js';

const GENERATED_DIR = path.resolve(process.cwd(), 'tmp', 'generated-pdfs', 'invoices');

const getCompanyInfo = () => ({
  name: process.env.COMPANY_NAME || 'Sabka Skill Academy',
  address: process.env.COMPANY_ADDRESS || 'India',
  gstin: process.env.COMPANY_GSTIN || 'N/A',
});

const ensureDirectory = async (dirPath) => {
  await fs.mkdir(dirPath, { recursive: true });
};

const getInvoiceDownloadPayload = async ({ orderId, studentId }) => {
  const order = await Order.findOne({
    orderId,
    userId: studentId,
    status: 'SUCCESS',
  })
    .populate('courseId', 'title price currency')
    .populate('userId', 'name email mobile')
    .lean();

  if (!order) {
    throw new Error('INVOICE_NOT_FOUND');
  }

  const currency = order?.courseId?.currency || 'INR';
  const total = Number(order.amount) || 0;
  const gstRate = Number(order?.metadata?.gstRate ?? 18);
  const gstAmount = Number(order?.metadata?.gstAmount ?? ((total * gstRate) / (100 + gstRate)));
  const subtotal = Math.max(0, total - gstAmount);

  const context = {
    company: getCompanyInfo(),
    invoice: {
      number: `INV-${order.orderId}`,
      orderId: order.orderId,
      issueDate: formatDate(order.verifiedAt || order.createdAt),
      status: order.status,
    },
    customer: {
      name: order.userId?.name || 'Student',
      email: order.userId?.email || '-',
      mobile: order.userId?.mobile || '-',
    },
    payment: {
      method: order.paymentMethod || 'Online',
      transactionId: order.transactionId || '-',
      paidAt: formatDateTime(order.verifiedAt || order.createdAt),
    },
    course: {
      title: order.courseId?.title || 'Course',
      hsn: process.env.INVOICE_HSN_CODE || '999293',
    },
    amounts: {
      subtotal: formatCurrency(subtotal, currency),
      gstRate,
      gstAmount: formatCurrency(gstAmount, currency),
      total: formatCurrency(total, currency),
    },
  };

  const fileName = `Invoice-${order.orderId}.pdf`;
  const cachedPath = order?.metadata?.invoicePdfPath;

  if (cachedPath) {
    try {
      const cachedBuffer = await fs.readFile(cachedPath);
      return { buffer: cachedBuffer, fileName };
    } catch {
      // regenerate below
    }
  }

  const buffer = await generatePdfBuffer({
    templateName: 'invoice',
    context,
  });

  await ensureDirectory(GENERATED_DIR);
  const filePath = path.join(GENERATED_DIR, fileName);
  await fs.writeFile(filePath, buffer);

  await Order.updateOne(
    { _id: order._id },
    {
      $set: {
        'metadata.invoicePdfPath': filePath,
        'metadata.invoiceGeneratedAt': new Date(),
      },
    }
  );

  return { buffer, fileName };
};

export {
  getInvoiceDownloadPayload,
};
