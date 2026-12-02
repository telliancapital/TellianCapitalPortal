import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  ACCOUNT_ROOT_PREFIX,
  BATCH_KINDS,
  GENERAL_DESTINATION_PREFIX,
  KIND_PREFIXES,
  RESULT_FILENAME,
  batchPrefix,
  type BatchHistoryRecord,
  type BatchKind,
  type BatchResult,
} from "@/lib/uploadBatch";

/* Browser-side S3 access with the user's own Cognito group credentials
   (from /api/upload/credentials). What these calls may do is decided by the
   IAM role of the user's group. */

export interface UploadSession {
  client: S3Client;
  bucket: string;
  username: string;
  sub: string;
  email: string | null;
  expiresAt: number;
}

interface CredentialsResponse {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
  expiration: string | null;
  region: string;
  bucket: string;
  username: string;
  sub: string;
  email: string | null;
  error?: string;
}

/* Renew this long before the credentials run out. */
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

let cached: UploadSession | null = null;

export async function getUploadSession(): Promise<UploadSession> {
  if (cached && cached.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return cached;

  const res = await fetch("/api/upload/credentials", { method: "POST", cache: "no-store" });
  const data = (await res.json()) as CredentialsResponse;
  if (!res.ok) throw new Error(data.error ?? "Could not get upload credentials");

  cached = {
    client: new S3Client({
      region: data.region,
      // A presigned PUT cannot carry a body checksum (see src/lib/s3.ts).
      requestChecksumCalculation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: data.accessKeyId,
        secretAccessKey: data.secretAccessKey,
        sessionToken: data.sessionToken,
      },
    }),
    bucket: data.bucket,
    username: data.username,
    sub: data.sub,
    email: data.email ?? null,
    expiresAt: data.expiration ? Date.parse(data.expiration) : Date.now() + 30 * 60 * 1000,
  };
  return cached;
}

/* File names (not contents) directly under a prefix. */
async function listNames(prefix: string): Promise<Set<string>> {
  const { client, bucket } = await getUploadSession();
  const names = new Set<string>();
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
    );
    for (const o of page.Contents ?? []) {
      const name = o.Key?.slice(prefix.length);
      if (name && !name.endsWith("/")) names.add(name);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return names;
}

/* File names already in the general documents folder. */
export function listGeneralFileNames(): Promise<Set<string>> {
  return listNames(GENERAL_DESTINATION_PREFIX);
}

/* IDs of all accounts: an account exists when it has a folder. */
export async function listAccountIds(): Promise<Set<string>> {
  const { client, bucket } = await getUploadSession();
  const ids = new Set<string>();
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: ACCOUNT_ROOT_PREFIX,
        Delimiter: "/",
        ContinuationToken: token,
      }),
    );
    for (const p of page.CommonPrefixes ?? []) {
      const id = p.Prefix?.slice(ACCOUNT_ROOT_PREFIX.length, -1);
      if (id) ids.add(id);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return ids;
}

/* For each given account, the file names in its folder. */
export async function listAccountFileNames(
  accountIds: string[],
): Promise<Map<string, Set<string>>> {
  const result = new Map<string, Set<string>>();
  let next = 0;
  const worker = async () => {
    while (next < accountIds.length) {
      const id = accountIds[next++];
      result.set(id, await listNames(`${ACCOUNT_ROOT_PREFIX}${id}/`));
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return result;
}

/* PUT through a presigned URL, because XMLHttpRequest reports upload
   progress and the SDK's fetch-based transport does not. */
export async function putObject(
  key: string,
  body: Blob,
  contentType: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  const { client, bucket } = await getUploadSession();
  const url = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: 900 },
  );

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status})`));
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.ontimeout = () => reject(new Error("Timed out"));
    // Long enough for a 10 MB file on a slow line.
    xhr.timeout = 600_000;
    xhr.send(body);
  });
}

/* The batch's result.json, or null while the Lambda has not written it. */
export async function readBatchResult(
  kind: BatchKind,
  batchId: string,
): Promise<BatchResult | null> {
  const { client, bucket } = await getUploadSession();
  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: `${batchPrefix(kind, batchId)}${RESULT_FILENAME}`,
        // Never a cached "not there yet".
        ResponseCacheControl: "no-store",
      }),
    );
    const text = await res.Body?.transformToString();
    return text ? (JSON.parse(text) as BatchResult) : null;
  } catch (err) {
    const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    const status = e.$metadata?.httpStatusCode;
    // S3 answers 404, or 403 when the caller may not list the folder.
    if (e.name === "NoSuchKey" || status === 404 || status === 403) return null;
    throw err;
  }
}

export interface HistoryEntry {
  kind: BatchKind;
  batchId: string;
}

/* Every batch in the history, general and personalized, newest first. Batch
   IDs start with their timestamp, so sorting them sorts by date. */
export async function listHistoryEntries(): Promise<HistoryEntry[]> {
  const { client, bucket } = await getUploadSession();
  const perKind = await Promise.all(
    BATCH_KINDS.map(async (kind) => {
      const prefix = KIND_PREFIXES[kind].history;
      const entries: HistoryEntry[] = [];
      let token: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
        );
        for (const o of page.Contents ?? []) {
          const name = o.Key?.slice(prefix.length) ?? "";
          if (name.endsWith(".json") && !name.includes("/")) {
            entries.push({ kind, batchId: name.slice(0, -5) });
          }
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return entries;
    }),
  );
  return perKind.flat().sort((a, b) => (a.batchId < b.batchId ? 1 : a.batchId > b.batchId ? -1 : 0));
}

export async function readHistoryRecord(entry: HistoryEntry): Promise<BatchHistoryRecord> {
  const { client, bucket } = await getUploadSession();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: `${KIND_PREFIXES[entry.kind].history}${entry.batchId}.json`,
    }),
  );
  return JSON.parse((await res.Body?.transformToString()) ?? "") as BatchHistoryRecord;
}
