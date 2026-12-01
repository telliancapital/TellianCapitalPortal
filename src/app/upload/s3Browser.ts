import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  GENERAL_DESTINATION_PREFIX,
  GENERAL_HISTORY_PREFIX,
  RESULT_FILENAME,
  batchPrefix,
  type BatchHistoryRecord,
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

/* File names already in the general documents folder. */
export async function listGeneralFileNames(): Promise<Set<string>> {
  const { client, bucket } = await getUploadSession();
  const names = new Set<string>();
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: GENERAL_DESTINATION_PREFIX,
        ContinuationToken: token,
      }),
    );
    for (const o of page.Contents ?? []) {
      const name = o.Key?.slice(GENERAL_DESTINATION_PREFIX.length);
      if (name && !name.endsWith("/")) names.add(name);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return names;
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
    xhr.timeout = 120_000;
    xhr.send(body);
  });
}

/* The batch's result.json, or null while the Lambda has not written it. */
export async function readBatchResult(batchId: string): Promise<BatchResult | null> {
  const { client, bucket } = await getUploadSession();
  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: `${batchPrefix(batchId)}${RESULT_FILENAME}`,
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

/* IDs of every batch in the history, newest first. Batch IDs start with
   their timestamp, so sorting the names sorts by date. */
export async function listHistoryBatchIds(): Promise<string[]> {
  const { client, bucket } = await getUploadSession();
  const ids: string[] = [];
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: GENERAL_HISTORY_PREFIX,
        ContinuationToken: token,
      }),
    );
    for (const o of page.Contents ?? []) {
      const name = o.Key?.slice(GENERAL_HISTORY_PREFIX.length) ?? "";
      if (name.endsWith(".json") && !name.includes("/")) ids.push(name.slice(0, -5));
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return ids.sort().reverse();
}

export async function readHistoryRecord(batchId: string): Promise<BatchHistoryRecord> {
  const { client, bucket } = await getUploadSession();
  const res = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: `${GENERAL_HISTORY_PREFIX}${batchId}.json` }),
  );
  return JSON.parse((await res.Body?.transformToString()) ?? "") as BatchHistoryRecord;
}
