import fs from 'fs/promises';
import path from 'path';

const UPLOAD_DIR = path.resolve(process.cwd(), 'tmp', 'uploads');
const ttlHours = Number.parseInt(process.env.TMP_UPLOAD_TTL_HOURS || '6', 10);
const dryRun = String(process.env.DRY_RUN || 'false').toLowerCase() === 'true';

const now = Date.now();
const ttlMs = Math.max(1, ttlHours) * 60 * 60 * 1000;

async function cleanup() {
  let removed = 0;
  let scanned = 0;

  let entries = [];
  try {
    entries = await fs.readdir(UPLOAD_DIR);
  } catch {
    console.log(`[cleanup-temp-uploads] Directory not found: ${UPLOAD_DIR}`);
    return;
  }

  for (const name of entries) {
    const filePath = path.join(UPLOAD_DIR, name);

    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) {
        continue;
      }

      scanned += 1;
      const ageMs = now - stat.mtimeMs;
      if (ageMs < ttlMs) {
        continue;
      }

      if (!dryRun) {
        await fs.unlink(filePath);
      }
      removed += 1;
    } catch {
      // Continue cleanup even if one file fails.
    }
  }

  console.log(
    `[cleanup-temp-uploads] scanned=${scanned} removed=${removed} ttlHours=${ttlHours} dryRun=${dryRun}`
  );
}

cleanup();
