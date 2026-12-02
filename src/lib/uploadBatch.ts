/* File upload — batch contract shared by the portal uploader and the
   routing Lambda (lambda/general-file-router). Keep this file free of
   server-only imports, and keep the Lambda's copy of these values in sync. */

export const MAX_BATCH_FILES = 500;
/* Per-file cap, general and personalized (confirmed by the client). */
export const MAX_GENERAL_FILE_BYTES = 10 * 1024 * 1024;

/* "general": one shared folder every client sees.
   "personalized": each file goes to the folder of the account in its name. */
export type BatchKind = "general" | "personalized";
export const BATCH_KINDS: readonly BatchKind[] = ["general", "personalized"];

/* Per kind: the landing folder the browser uploads into
   (<landing><batchId>/<filename>) and the folder with one permanent record
   per processed batch (<history><batchId>.json, written by the Lambda only). */
export const KIND_PREFIXES: Record<BatchKind, { landing: string; history: string }> = {
  general: {
    landing: "general-documents/incoming/",
    history: "general-documents/history/",
  },
  personalized: {
    landing: "personalized-documents/incoming/",
    history: "personalized-documents/history/",
  },
};

/* General documents clients see. The double slash is the actual key prefix. */
export const GENERAL_DESTINATION_PREFIX = "General//";
/* Account folders: <root><accountId>/<filename>. A client only ever sees
   their own. An account is known when its folder exists or the portal has
   a user with that ID. */
export const ACCOUNT_ROOT_PREFIX = "reports/";
export const MANIFEST_FILENAME = "manifest.json";
export const RESULT_FILENAME = "result.json";

export type BatchMode = "new" | "replace";

export interface BatchManifest {
  version: 1;
  batchId: string;
  kind: BatchKind;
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
  | "bad_name_pattern" // personalized: not <label>_<accountId>_<number>.pdf
  | "unknown_account" // personalized: no folder and no portal user
  | "not_pdf"
  | "too_large"
  | "duplicate" // mode "new": a file with this name already exists
  | "not_found" // mode "replace": there is no file with this name to replace
  | "error";

export interface BatchResultFile {
  name: string;
  status: "routed" | "rejected";
  reason?: ResultReason;
  /* Personalized: the account taken from the file name. */
  account?: string;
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

/* Permanent record of one batch (<kind>-documents/history/). */
export interface BatchHistoryRecord {
  version: 1;
  batchId: string;
  kind: BatchKind;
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
  | "bad_name_pattern"
  | "unknown_account"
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

/* Personalized documents are named <label>_<accountId>_<number>.pdf, as in
   the existing account folders, e.g. Quartalsbericht2019Q1_10332_09052019.pdf:
   a label of letters and digits, the account ID, then a number (the date).
   The account is always read from the name, never taken from anywhere else. */
const PERSONALIZED_NAME_RE = /^([\p{L}\p{N}-]+)_([A-Za-z0-9][A-Za-z0-9_-]*)_(\d+)\.pdf$/iu;

export function parsePersonalizedName(
  name: string,
): { label: string; accountId: string; number: string } | null {
  const match = PERSONALIZED_NAME_RE.exec(name);
  return match ? { label: match[1], accountId: match[2], number: match[3] } : null;
}

/* One of those in a general batch is probably in the wrong place. */
export function looksPersonalized(name: string): boolean {
  return parsePersonalizedName(name) !== null;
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

export function batchPrefix(kind: BatchKind, batchId: string): string {
  return `${KIND_PREFIXES[kind].landing}${batchId}/`;
}

function csvCell(value: string): string {
  // Leading = + - @ would be run as a formula by spreadsheet programs.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
