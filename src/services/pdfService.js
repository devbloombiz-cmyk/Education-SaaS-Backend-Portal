import fs from 'fs/promises';
import path from 'path';
import Handlebars from 'handlebars';
import puppeteer from 'puppeteer';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const TEMPLATE_ROOT = path.resolve(process.cwd(), 'src', 'templates');

let browserPromise = null;

const getBrowser = async () => {
  if (!browserPromise) {
    if (!env.CHROME_PATH) {
      throw new Error('CHROME_PATH is required for PDF generation');
    }

    browserPromise = puppeteer.launch({
      executablePath: env.CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }

  return browserPromise;
};

const compileTemplate = async ({ templateName, context = {} }) => {
  const filePath = path.join(TEMPLATE_ROOT, `${templateName}.hbs`);
  const source = await fs.readFile(filePath, 'utf-8');
  const template = Handlebars.compile(source);
  return template(context);
};

const generatePdfBuffer = async ({
  templateName,
  context,
  pdfOptions = {},
}) => {
  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    const html = await compileTemplate({ templateName, context });
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdfBytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '14mm',
        bottom: '20mm',
        left: '14mm',
      },
      ...pdfOptions,
    });

    // Puppeteer may return Uint8Array depending on runtime/version.
    // Express expects Buffer for raw binary response, otherwise bytes can be JSON-serialized.
    if (Buffer.isBuffer(pdfBytes)) {
      return pdfBytes;
    }

    if (pdfBytes instanceof Uint8Array) {
      return Buffer.from(pdfBytes);
    }

    if (pdfBytes instanceof ArrayBuffer) {
      return Buffer.from(new Uint8Array(pdfBytes));
    }

    throw new Error('Unexpected PDF byte format returned by renderer');
  } catch (error) {
    logger.error('PDF generation failed', { templateName, error: error.message });
    throw error;
  } finally {
    await page.close();
  }
};

export {
  generatePdfBuffer,
};
