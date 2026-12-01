/* General file upload — batch contract shared by the portal uploader and the
   routing Lambda (lambda/general-file-router). Keep this file free of
   server-only imports, and keep the Lambda's copy of these values in sync. */

export const MAX_BATCH_FILES = 500;
/* Per-file cap for general documents (to be confirmed by the client). */
export const MAX_GENERAL_FILE_BYTES = 1024 * 1024;

/* Landing folder the browser uploads into: <prefix><batchId>/<filename>. */
export const GENERAL_LANDING_PREFIX = "general-documents/incoming/";
/* Folder clients see. The double slash is the actual key prefix. */
export const GENERAL_DESTINATION_PREFIX = "General//";
/* One record per processed batch, written by the Lambda only and kept
   permanently: <prefix><batchId>.json. */
export const GENERAL_HISTORY_PREFIX = "general-documents/history/";
export const MANIFEST_FILENAME = "manifest.json";
export const RESULT_FILENAME = "result.json";

export type BatchMode = "new" | "replace";

export interface BatchManifest {
  version: 1;
  batchId: string;
  kind: "general";
  /* "replace" overwrites files that already exist; "new" rejects them. */
  mode: BatchMode;
  uploadedBy: BatchUploader;
  createdAt: string;
  files: { name: string; size: number }[];
  /* Files the browser check rejected; never uploaded, listed only so the
     history shows the whole selection. */
  skipped?: SkippedFile[];
}

export interface BatchUploader {
  username: string;
  sub: string;
  email?: string | null;
}

export interface SkippedFile {
  name: string;
  size: number;
  reason: PrecheckReason;
}

export type ResultReason =
  | "missing" // listed in the manifest but not in the landing folder
  | "incomplete_batch" // another file of the batch is missing; nothing is routed
  | "invalid_name"
  | "not_pdf"
  | "too_large"
  | "duplicate" // mode "new": a file with this name already exists
  | "not_found" // mode "replace": there is no file with this name to replace
  | "error";

export interface BatchResultFile {
  name: string;
  status: "routed" | "rejected";
  reason?: ResultReason;
}

export interface BatchResult {
  version: 1;
  batchId: string;
  mode: BatchMode;
  /* "failed": the batch as a whole could not be processed (see `error`). */
  status: "completed" | "failed";
  processedAt: string;
  error?: string;
  files: BatchResultFile[];
}

/* Permanent record of one batch (general-documents/history/). */
export interface BatchHistoryRecord {
  version: 1;
  batchId: string;
  kind: "general";
  mode: BatchMode;
  status: "completed" | "failed";
  error?: string;
  uploadedBy: BatchUploader | null;
  /* When the browser closed the batch; null if the manifest was unreadable. */
  createdAt: string | null;
  processedAt: string;
  files: (BatchResultFile & { size: number | null })[];
  skipped: SkippedFile[];
}

/* Reasons the browser can give before anything is uploaded. */
export type PrecheckReason =
  | "not_pdf"
  | "too_large"
  | "empty"
  | "invalid_name"
  | "duplicate_in_batch"
  | "duplicate"
  | "not_found";

const PDF_MAGIC = "%PDF-";
/* Names that would be read as control files or break the object key. */
const RESERVED_NAMES = new Set([MANIFEST_FILENAME, RESULT_FILENAME]);

export function isValidUploadName(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= 200 &&
    !RESERVED_NAMES.has(name.toLowerCase()) &&
    // No path separators or control characters.
    !/[\\/\u0000-\u001f\u007f]/.test(name) &&
    name.trim() === name
  );
}

/* Personalized documents are named <number>_<accountId>.pdf; one of those in
   a general batch is probably in the wrong place. */
export function looksPersonalized(name: string): boolean {
  return /^\d+_[A-Za-z0-9-]+\.pdf$/i.test(name);
}

async function startsWithPdfMagic(file: Blob): Promise<boolean> {
  try {
    const head = await file.slice(0, PDF_MAGIC.length).text();
    return head === PDF_MAGIC;
  } catch {
    return false;
  }
}

/* Type, size and name checks for one file. Duplicate checks need the whole
   batch and the existing names, so they live in the uploader. */
export async function precheckFile(file: File): Promise<PrecheckReason | null> {
  if (!isValidUploadName(file.name)) return "invalid_name";
  if (!file.name.toLowerCase().endsWith(".pdf")) return "not_pdf";
  if (file.size === 0) return "empty";
  if (file.size > MAX_GENERAL_FILE_BYTES) return "too_large";
  if (!(await startsWithPdfMagic(file))) return "not_pdf";
  return null;
}

/* Sortable and unique: 20261201T101500Z-1a2b3c4d. */
export function createBatchId(now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${stamp}-${random}`;
}

export function batchPrefix(batchId: string): string {
  return `${GENERAL_LANDING_PREFIX}${batchId}/`;
}

function csvCell(value: string): string {
  // Leading = + - @ would be run as a formula by spreadsheet programs.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
