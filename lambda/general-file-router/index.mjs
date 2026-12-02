// File router — triggered when a manifest.json arrives in a landing folder:
//   general-documents/incoming/<batchId>/       -> General//<file>
//   personalized-documents/incoming/<batchId>/  -> reports/<accountId>/<file>
// Re-checks every file of the batch and moves the valid ones; rejected files
// stay in the landing folder (a lifecycle rule removes them after 2 days).
// Writes result.json next to the manifest for the portal's final report, and
// a permanent record of the batch to <kind>-documents/history/.
//
// Personalized files are named <label>_<accountId>_<number>.pdf, for example
// Quartalsbericht2019Q1_10332_09052019.pdf. The account is read
// from the file name only; nothing the browser sends can choose a
// destination. An account is known when its folder under reports/ exists, or
// when the portal (Cognito) has a user with that ID; for such a user the
// folder comes into being with the first file. A file with a bad name or an
// unknown account is rejected and never moved.
//
// The batch contract (prefixes, manifest and result shape, limits) mirrors
// src/lib/uploadBatch.ts — keep the two in sync.
//
// Safe to run again on the same batch: a file that is no longer in the
// landing folder but exists in the destination with this batch's ID counts
// as routed and is skipped.
//
// Runs one batch at a time, so two batches can never both pass the duplicate
// check for the same name. Two things enforce that: reserved concurrency 1
// on the function, and a lock object in the bucket that is taken before a
// batch is processed. The lock alone is enough, so the guarantee also holds
// where the AWS account cannot reserve concurrency.

import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const KINDS = {
  general: {
    landing: "general-documents/incoming/",
    history: "general-documents/history/",
  },
  personalized: {
    landing: "personalized-documents/incoming/",
    history: "personalized-documents/history/",
  },
};
const DESTINATION_PREFIX = "General//"; // the double slash is the real prefix
const ACCOUNT_ROOT_PREFIX = "reports/"; // account folders: reports/<accountId>/
const PERSONALIZED_NAME_RE = /^([\p{L}\p{N}-]+)_([A-Za-z0-9][A-Za-z0-9_-]*)_(\d+)\.pdf$/iu;
const MANIFEST_FILENAME = "manifest.json";
const RESULT_FILENAME = "result.json";
const MAX_BATCH_FILES = 500;
const DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024;
const MANIFEST_KEY_RE =
  /^(general|personalized)-documents\/incoming\/([A-Za-z0-9_-]{1,80})\/manifest\.json$/;
const FILE_CONCURRENCY = 8;
/* Lock object, shared by both kinds; inside a landing folder so the
   lifecycle rule cleans up its old versions. */
const LOCK_KEY = `${KINDS.general.landing}.router-lock`;
/* How long a batch waits for another batch to finish before giving up (the
   invocation then fails and S3 retries it). */
const LOCK_WAIT_MS = 150_000;
const LOCK_POLL_MS = 2_000;
/* A lock older than the function's own timeout (300 s) was left behind by a
   run that died; it may be taken over. */
const LOCK_STALE_MS = 330_000;
/* How much of each end of a file is read for the PDF check. */
const PROBE_BYTES = 1024;

function isValidName(name) {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 200 &&
    name.trim() === name &&
    !/[\\/\u0000-\u001f\u007f]/.test(name) &&
    ![MANIFEST_FILENAME, RESULT_FILENAME].includes(name.toLowerCase())
  );
}

const isNotFound = (err) =>
  err?.name === "NotFound" ||
  err?.name === "NoSuchKey" ||
  err?.$metadata?.httpStatusCode === 404;

const PRECHECK_REASONS = new Set([
  "not_pdf",
  "too_large",
  "empty",
  "invalid_name",
  "bad_name_pattern",
  "unknown_account",
  "duplicate_in_batch",
  "duplicate",
  "not_found",
]);

/* The browser's list of files it rejected before upload. It is only shown in
   the history, so it is cleaned up rather than trusted. */
function cleanSkipped(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, MAX_BATCH_FILES)
    .filter((f) => f && typeof f.name === "string" && PRECHECK_REASONS.has(f.reason))
    .map((f) => ({
      name: f.name.slice(0, 200),
      size: Number.isFinite(f.size) ? Number(f.size) : 0,
      reason: f.reason,
    }));
}

/* S3 event keys are URL-encoded, with "+" for spaces. */
const decodeKey = (key) => decodeURIComponent(key.replace(/\+/g, " "));

const copySource = (bucket, key) =>
  `${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createHandler({
  s3,
  bucket,
  maxFileBytes = DEFAULT_MAX_FILE_BYTES,
  /* (accountId) => whether the portal has a user with that ID. */
  portalUserExists = async () => false,
  lockWaitMs = LOCK_WAIT_MS,
  lockPollMs = LOCK_POLL_MS,
  lockStaleMs = LOCK_STALE_MS,
}) {
  if (!bucket) throw new Error("Missing required environment variable: UPLOAD_BUCKET");

  /* Takes the lock, waiting for another batch to finish. "If-None-Match: *"
     makes S3 accept the write only when no lock exists, so exactly one
     caller can win. */
  async function acquireLock(batchId) {
    const deadline = Date.now() + lockWaitMs;
    for (;;) {
      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: LOCK_KEY,
            Body: JSON.stringify({ batchId, acquiredAt: Date.now() }),
            ContentType: "application/json",
            IfNoneMatch: "*",
          }),
        );
        return;
      } catch (err) {
        const status = err?.$metadata?.httpStatusCode;
        if (status !== 412 && status !== 409) throw err; // 412/409: lock is held
      }
      await releaseIfStale();
      if (Date.now() >= deadline) {
        throw new Error(`Batch ${batchId}: another batch is still being processed; will be retried`);
      }
      await sleep(lockPollMs);
    }
  }

  /* Removes a lock left behind by a run that died. Deleting that exact
     version cannot remove a lock someone else has taken since. */
  async function releaseIfStale() {
    try {
      const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: LOCK_KEY }));
      const lock = JSON.parse(await res.Body.transformToString());
      if (Date.now() - Number(lock.acquiredAt) < lockStaleMs || !res.VersionId) return;
      console.warn(JSON.stringify({ staleLock: true, heldBy: lock.batchId }));
      await s3.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: LOCK_KEY, VersionId: res.VersionId }),
      );
    } catch (err) {
      if (!isNotFound(err)) console.warn("Lock check failed", err?.name);
    }
  }

  const releaseLock = () =>
    s3
      .send(new DeleteObjectCommand({ Bucket: bucket, Key: LOCK_KEY }))
      .catch((err) => console.error("Releasing the lock failed", err?.name));

  const head = async (key) => {
    try {
      return await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  };

  const readRange = async (key, range) => {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: range }));
    return Buffer.from(await res.Body.transformToByteArray());
  };

  /* A real PDF starts with "%PDF-" and carries an "%%EOF" marker at the end. */
  async function isRealPdf(key, size) {
    if (size < 16) return false;
    const start = await readRange(key, `bytes=0-${Math.min(size, PROBE_BYTES) - 1}`);
    if (start.subarray(0, 5).toString("latin1") !== "%PDF-") return false;
    const end =
      size <= PROBE_BYTES ? start : await readRange(key, `bytes=${size - PROBE_BYTES}-${size - 1}`);
    return end.toString("latin1").includes("%%EOF");
  }

  /* Where a file goes, decided from its name alone. */
  function destinationOf(kind, name) {
    if (kind === "general") return { destKey: `${DESTINATION_PREFIX}${name}` };
    const match = PERSONALIZED_NAME_RE.exec(name);
    if (!match) return { reason: "bad_name_pattern" };
    const account = match[2];
    return { account, destKey: `${ACCOUNT_ROOT_PREFIX}${account}/${name}` };
  }

  /* An account's folder exists when it holds at least one object (a folder
     created empty in the console counts: it is an object of its own). */
  async function accountFolderExists(account) {
    const res = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: `${ACCOUNT_ROOT_PREFIX}${account}/`,
        MaxKeys: 1,
      }),
    );
    return (res.KeyCount ?? res.Contents?.length ?? 0) > 0;
  }

  /* Known: the folder exists, or the portal has a user with this ID (whose
     folder then starts with this upload). */
  async function accountExists(account) {
    return (await accountFolderExists(account)) || (await portalUserExists(account));
  }

  async function writeResult(kind, batchId, result) {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: `${KINDS[kind].landing}${batchId}/${RESULT_FILENAME}`,
        Body: JSON.stringify(result),
        ContentType: "application/json",
        CacheControl: "no-store",
      }),
    );
  }

  /* The permanent record of the batch. Running a batch again replaces its
     record. A failure here is logged but does not undo the routing. */
  async function writeHistory(kind, result, uploader, manifest) {
    const sizes = new Map((manifest?.files ?? []).map((f) => [f.name, f.size]));
    const record = {
      version: 1,
      batchId: result.batchId,
      kind,
      mode: result.mode,
      status: result.status,
      ...(result.error ? { error: result.error } : {}),
      uploadedBy: uploader,
      createdAt: typeof manifest?.createdAt === "string" ? manifest.createdAt : null,
      processedAt: result.processedAt,
      files: result.files.map((f) => ({
        ...f,
        size: Number.isFinite(sizes.get(f.name)) ? sizes.get(f.name) : null,
      })),
      skipped: cleanSkipped(manifest?.skipped),
    };
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: `${KINDS[kind].history}${result.batchId}.json`,
          Body: JSON.stringify(record),
          ContentType: "application/json",
        }),
      );
    } catch (err) {
      console.error(`Writing the history record of batch ${result.batchId} failed`, err);
    }
  }

  /* Returns an error text when the manifest cannot be used at all. */
  function validateManifest(manifest, batchId, kind) {
    if (!manifest || typeof manifest !== "object") return "manifest is not a JSON object";
    if (manifest.batchId !== batchId) return "manifest batchId does not match its folder";
    if (manifest.kind !== kind) return `manifest kind must be "${kind}" in this folder`;
    if (manifest.mode !== "new" && manifest.mode !== "replace") return "manifest mode must be \"new\" or \"replace\"";
    if (!Array.isArray(manifest.files) || manifest.files.length === 0) return "manifest lists no files";
    if (manifest.files.length > MAX_BATCH_FILES) return `manifest lists more than ${MAX_BATCH_FILES} files`;
    const names = manifest.files.map((f) => f?.name);
    if (names.some((n) => typeof n !== "string")) return "manifest has a file without a name";
    if (new Set(names).size !== names.length) return "manifest lists a file name twice";
    return null;
  }

  async function processBatch(kind, batchId, origin) {
    const landing = `${KINDS[kind].landing}${batchId}/`;
    /* One lookup per account and batch. */
    const accounts = new Map();
    const knownAccount = (account) => {
      if (!accounts.has(account)) accounts.set(account, accountExists(account));
      return accounts.get(account);
    };
    let mode = "new";
    let uploader = null;
    let manifest = null;

    /* One audit line per action, with who uploaded the batch. */
    const audit = (action, detail = {}) =>
      console.log(JSON.stringify({ audit: true, action, kind, batchId, mode, uploader, origin, ...detail }));

    const finish = async (status, files, error) => {
      const result = {
        version: 1,
        batchId,
        mode,
        status,
        processedAt: new Date().toISOString(),
        ...(error ? { error } : {}),
        files,
      };
      await writeResult(kind, batchId, result);
      await writeHistory(kind, result, uploader, manifest);
      audit("batch_" + status, {
        routed: files.filter((f) => f.status === "routed").length,
        rejected: files.filter((f) => f.status === "rejected").length,
        ...(error ? { error } : {}),
      });
      return result;
    };

    try {
      const res = await s3.send(
        new GetObjectCommand({ Bucket: bucket, Key: `${landing}${MANIFEST_FILENAME}` }),
      );
      manifest = JSON.parse(await res.Body.transformToString());
    } catch (err) {
      return finish("failed", [], `manifest could not be read: ${err?.name ?? "error"}`);
    }

    const invalid = validateManifest(manifest, batchId, kind);
    if (invalid) {
      manifest = null; // nothing in it can be relied on for the history
      return finish("failed", [], invalid);
    }
    mode = manifest.mode;
    uploader = {
      username: String(manifest.uploadedBy?.username ?? "").slice(0, 200),
      sub: String(manifest.uploadedBy?.sub ?? "").slice(0, 200),
      email: manifest.uploadedBy?.email ? String(manifest.uploadedBy.email).slice(0, 320) : null,
    };
    const names = manifest.files.map((f) => f.name);

    /* Pass 1: every listed file must be present (or already routed by an
       earlier run of this batch). Otherwise nothing is routed. */
    const state = new Map();
    await inParallel(names, async (name) => {
      if (!isValidName(name)) return state.set(name, { invalid: true });
      const source = await head(`${landing}${name}`);
      if (source) return state.set(name, { source });
      const { destKey } = destinationOf(kind, name);
      const dest = destKey ? await head(destKey) : null;
      state.set(name, { alreadyRouted: dest?.Metadata?.["batch-id"] === batchId });
    });

    const missing = names.filter((n) => {
      const s = state.get(n);
      return !s.invalid && !s.source && !s.alreadyRouted;
    });
    if (missing.length > 0) {
      for (const name of missing) audit("rejected", { file: name, reason: "missing" });
      return finish(
        "failed",
        names.map((name) => ({ name, status: "rejected", reason: missing.includes(name) ? "missing" : "incomplete_batch" })),
        `${missing.length} file(s) listed in the manifest are not in the batch folder`,
      );
    }

    /* Pass 2: re-check and route each file. */
    const files = await inParallel(names, async (name) => {
      const { invalid: badName, source, alreadyRouted } = state.get(name);
      const { destKey, account, reason: nameProblem } = badName ? {} : destinationOf(kind, name);
      const withAccount = account ? { account } : {};
      const reject = (reason, extra = {}) => {
        audit("rejected", { file: name, reason, ...withAccount, ...extra });
        return { name, status: "rejected", reason, ...withAccount };
      };
      if (badName) return reject("invalid_name");
      if (alreadyRouted) {
        audit("skipped_already_routed", { file: name, ...withAccount });
        return { name, status: "routed", ...withAccount };
      }
      if (nameProblem) return reject(nameProblem);

      try {
        const sourceKey = `${landing}${name}`;
        const size = source.ContentLength ?? 0;

        if (account && !(await knownAccount(account))) return reject("unknown_account");
        if (!name.toLowerCase().endsWith(".pdf")) return reject("not_pdf");
        if (size > maxFileBytes) return reject("too_large", { size });
        if (!(await isRealPdf(sourceKey, size))) return reject("not_pdf");

        const existing = await head(destKey);
        if (mode === "new" && existing) return reject("duplicate");
        if (mode === "replace" && !existing) return reject("not_found");

        await s3.send(
          new CopyObjectCommand({
            Bucket: bucket,
            Key: destKey,
            CopySource: copySource(bucket, sourceKey),
            ContentType: "application/pdf",
            MetadataDirective: "REPLACE",
            // Lets a re-run recognise the file as routed by this batch.
            Metadata: { "batch-id": batchId, "uploaded-by": encodeURIComponent(uploader.username) },
          }),
        );
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: sourceKey }));
        audit(mode === "replace" ? "replaced" : "routed", {
          file: name,
          destination: destKey,
          ...withAccount,
          size,
          ...(existing?.VersionId ? { previousVersionId: existing.VersionId } : {}),
        });
        return { name, status: "routed", ...withAccount };
      } catch (err) {
        console.error(`Routing failed for ${name}`, err);
        return reject("error", { error: err?.name ?? "error" });
      }
    });

    return finish("completed", files);
  }

  return async function handler(event) {
    const results = [];
    for (const record of event?.Records ?? []) {
      const eventBucket = record?.s3?.bucket?.name;
      const key = decodeKey(record?.s3?.object?.key ?? "");
      const match = MANIFEST_KEY_RE.exec(key);
      if (eventBucket !== bucket || !match) {
        console.warn(JSON.stringify({ ignored: true, bucket: eventBucket, key }));
        continue;
      }
      // The S3 principal is the Cognito group role session, not the person;
      // the person comes from the manifest. Both are logged.
      const origin = {
        principalId: record.userIdentity?.principalId ?? null,
        sourceIp: record.requestParameters?.sourceIPAddress ?? null,
      };
      const [, kind, batchId] = match;
      await acquireLock(batchId);
      try {
        results.push(await processBatch(kind, batchId, origin));
      } finally {
        await releaseLock();
      }
    }
    return results;
  };
}

/* Runs `fn` over `list` with a fixed number of workers; keeps the order. */
async function inParallel(list, fn) {
  const out = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i]);
    }
  };
  await Promise.all(Array.from({ length: FILE_CONCURRENCY }, worker));
  return out;
}

/* Looks the account up as a username in the portal's user pool. */
function cognitoUserLookup(userPoolId) {
  if (!userPoolId) return undefined;
  // The pool ID starts with its region: eu-central-2_AbCdEf.
  const cognito = new CognitoIdentityProviderClient({ region: userPoolId.split("_")[0] });
  return async (account) => {
    try {
      await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: account }));
      return true;
    } catch (err) {
      if (err?.name === "UserNotFoundException") return false;
      throw err;
    }
  };
}

let _handler = null;

export async function handler(event) {
  _handler ??= createHandler({
    s3: new S3Client({}),
    bucket: process.env.UPLOAD_BUCKET,
    maxFileBytes: Number(process.env.MAX_FILE_BYTES) || DEFAULT_MAX_FILE_BYTES,
    portalUserExists: cognitoUserLookup(process.env.USER_POOL_ID),
  });
  return _handler(event);
}
