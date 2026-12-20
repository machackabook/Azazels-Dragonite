/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const WORKSPACE_ROOT = path.resolve(process.cwd());
const AE_DIR = path.resolve(WORKSPACE_ROOT, 'gaia-env');
const CLIPBOARD_LOG_PATH = path.resolve(AE_DIR, 'clipboard', 'glance.log');
const COPY_DIR = path.resolve(AE_DIR, 'clipboard');
const DOCS_DIR = path.resolve(AE_DIR, 'docs');

export interface ClipboardIngestResult {
  hash: string;
  length: number;
  state: 'GLANCE' | 'COPY' | 'DOCUMENT';
  targetPath?: string;
  timestamp: string;
}

export async function ensureClipboardDirs() {
  await fs.mkdir(COPY_DIR, { recursive: true });
  await fs.mkdir(DOCS_DIR, { recursive: true });
}

export async function ingestClipboardData(data: string): Promise<ClipboardIngestResult> {
  await ensureClipboardDirs();
  const hash = crypto.createHash('sha1').update(data).digest('hex');
  const length = data.length;

  let state: 'GLANCE' | 'COPY' | 'DOCUMENT' = 'GLANCE';
  if (data.includes('<html') || (data.includes('</') && data.includes('>'))) {
    state = 'DOCUMENT';
  } else if (length > 120) {
    state = 'COPY';
  } else {
    state = 'GLANCE';
  }

  const timestamp = new Date().toISOString();
  const nowSec = Math.floor(Date.now() / 1000);
  let targetPath: string | undefined;

  if (state === 'GLANCE') {
    const logLine = `${timestamp} glance [hash=${hash.slice(0, 8)}, len=${length}]\n`;
    await fs.appendFile(CLIPBOARD_LOG_PATH, logLine, 'utf8');
    targetPath = CLIPBOARD_LOG_PATH;
  } else if (state === 'COPY') {
    targetPath = path.resolve(COPY_DIR, `copy_${nowSec}.txt`);
    await fs.writeFile(targetPath, data, 'utf8');
  } else if (state === 'DOCUMENT') {
    const docName = `doc_${nowSec}`;
    targetPath = path.resolve(DOCS_DIR, `${docName}.html`);
    const mirrorPath = path.resolve(DOCS_DIR, `${docName}_mirror.html`);
    await Promise.all([
      fs.writeFile(targetPath, data, 'utf8'),
      fs.writeFile(mirrorPath, data, 'utf8'),
    ]);
  }

  return {
    hash,
    length,
    state,
    targetPath,
    timestamp,
  };
}
