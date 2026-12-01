"use client";

import { useEffect, useRef, useState } from "react";
import { PortalLayout } from "@/components/PortalLayout";
import { useI18n } from "@/lib/i18n";
import { C, LABEL, sans, serif } from "@/lib/tokens";
import { DURATION } from "@/lib/motion";
import {
  MANIFEST_FILENAME,
  MAX_BATCH_FILES,
  MAX_GENERAL_FILE_BYTES,
  batchPrefix,
  createBatchId,
  looksPersonalized,
  parsePersonalizedName,
  precheckFile,
  type BatchKind,
  type BatchManifest,
  type BatchMode,
  type BatchResult,
  type PrecheckReason,
} from "@/lib/uploadBatch";
import { BatchHistory, useBatchHistory } from "./BatchHistory";
import {
  getUploadSession,
  listAccountFileNames,
  listAccountIds,
  listGeneralFileNames,
  putObject,
  readBatchResult,
} from "./s3Browser";
import {
  FileTable,
  Report,
  formatBytes,
  ghostBtn,
  primaryBtn,
  reasonLabel,
  type ReportRow,
  type T,
  type Tone,
} from "./uploadUi";

/* ═══════════════════════════════════════════════════════════
   FILE UPLOAD — general documents (FTP replacement).
   1. select  2. summary (type, size, duplicate)  3. upload to the
   landing folder, manifest.json last, then wait for the Lambda's
   result.json and show the final report.
   ═══════════════════════════════════════════════════════════ */

type Step = "select" | "summary" | "upload" | "report";
type UploadStatus = "pending" | "uploading" | "done" | "failed";
type Phase = "files" | "manifest" | "manifestFailed" | "waiting" | "timeout";

interface Item {
  id: string;
  file: File;
  /* Why the browser check rejected the file; null = valid. */
  reason: PrecheckReason | null;
  /* General batch: the name looks like a personalized document (warning). */
  personalized: boolean;
  /* Personalized batch: the account taken from the file name. */
  account: string | null;
  status: UploadStatus;
  progress: number;
}

const UPLOAD_CONCURRENCY = 4;
const POLL_INTERVAL_MS = 3000;
/* How long to wait for result.json before offering "check again". */
const POLL_ATTEMPTS = 100;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function FileUpload() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"upload" | "history">("upload");
  const history = useBatchHistory();

  function openTab(next: "upload" | "history") {
    setTab(next);
    // Always fresh, so a batch that just finished is in the list.
    if (next === "history") void history.load();
  }
  return (
    <PortalLayout variant="admin" sectionLabel={t("portal.nav.fileUpload")}>
      <div
        className="w-full px-5 pt-8 pb-12 md:px-[clamp(32px,4vw,64px)] md:pt-12 md:pb-16"
        style={{ maxWidth: 1100, boxSizing: "border-box" }}
      >
        <h1
          className="text-[clamp(28px,8vw,34px)] md:text-[clamp(32px,3vw,40px)]"
          style={{
            fontFamily: serif,
            lineHeight: 1.1,
            color: C.dark,
            letterSpacing: "-0.02em",
            fontWeight: 400,
            margin: 0,
          }}
        >
          <em style={{ fontStyle: "italic", fontWeight: 400 }}>{t("upload.headline")}</em>
        </h1>
        <p style={{ fontFamily: sans, fontSize: 14, color: C.stone, margin: "8px 0 0 0", lineHeight: 1.5 }}>
          {t("upload.subtext")}
        </p>
        <div
          role="tablist"
          className="flex"
          style={{ gap: 28, marginTop: 28, borderBottom: `1px solid ${C.line}` }}
        >
          {(["upload", "history"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`upload-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`upload-panel-${id}`}
              onClick={() => openTab(id)}
              style={{
                ...LABEL,
                color: tab === id ? C.dark : C.stone,
                background: "transparent",
                border: "none",
                borderBottom: `2px solid ${tab === id ? C.dark : "transparent"}`,
                marginBottom: -1,
                padding: "12px 0",
                minHeight: 44,
                cursor: "pointer",
              }}
            >
              {t(`upload.tab.${id}`)}
            </button>
          ))}
        </div>
        {/* The uploader stays mounted, so a running batch survives a look
            at the history. */}
        <div role="tabpanel" id="upload-panel-upload" aria-labelledby="upload-tab-upload" hidden={tab !== "upload"}>
          <Uploader />
        </div>
        {tab === "history" && (
          <div role="tabpanel" id="upload-panel-history" aria-labelledby="upload-tab-history">
            <BatchHistory history={history} />
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

function Uploader() {
  const { t } = useI18n();
  const [mode, setMode] = useState<BatchMode>("new");
  const [step, setStep] = useState<Step>("select");
  const [items, setItems] = useState<Item[]>([]);
  const [kind, setKind] = useState<BatchKind>("general");
  const [checking, setChecking] = useState(false);
  const [selectError, setSelectError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [phase, setPhase] = useState<Phase>("files");
  const [running, setRunning] = useState(false);
  const [batchId, setBatchId] = useState("");
  const [result, setResult] = useState<BatchResult | null>(null);

  /* The upload workers outlive single renders; they read and write here. */
  const itemsRef = useRef<Item[]>([]);
  const batchRef = useRef("");
  const aliveRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const busy = step === "upload" && (running || phase === "manifest" || phase === "waiting");

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  /* Leaving mid-batch would strand files without a manifest. */
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function commit(next: Item[]) {
    itemsRef.current = next;
    if (aliveRef.current) setItems(next);
  }

  function patch(id: string, change: Partial<Item>) {
    commit(itemsRef.current.map((it) => (it.id === id ? { ...it, ...change } : it)));
  }

  function reset() {
    commit([]);
    batchRef.current = "";
    setBatchId("");
    setResult(null);
    setSelectError(null);
    setPhase("files");
    setStep("select");
  }

  /* Step 1 → 2: type, size and duplicate checks; for personalized files
     also the name pattern and whether the account exists. */
  async function handleFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0 || checking) return;
    setSelectError(null);
    if (files.length > MAX_BATCH_FILES) {
      setSelectError(t("upload.select.tooMany", { n: files.length, max: MAX_BATCH_FILES }));
      return;
    }

    setChecking(true);
    try {
      const personalized = kind === "personalized";
      const accountOf = (file: File) =>
        personalized ? (parsePersonalizedName(file.name)?.accountId ?? null) : null;

      // What already exists: general names, or accounts and their names.
      const general = personalized ? new Set<string>() : await listGeneralFileNames();
      const accounts = personalized ? await listAccountIds() : new Set<string>();
      const byAccount = await listAccountFileNames([
        ...new Set(files.flatMap((f) => accountOf(f) ?? []).filter((id) => accounts.has(id))),
      ]);
      const reasons = await Promise.all(files.map(precheckFile));

      const seen = new Set<string>();
      const next = files.map((file, index): Item => {
        const account = accountOf(file);
        let reason = reasons[index];
        if (!reason && personalized) {
          if (!account) reason = "bad_name_pattern";
          else if (!accounts.has(account)) reason = "unknown_account";
        }
        if (!reason) {
          // Per account for personalized files: the name carries the account.
          const existing = account ? (byAccount.get(account) ?? new Set<string>()) : general;
          if (seen.has(file.name)) reason = "duplicate_in_batch";
          else if (mode === "new" && existing.has(file.name)) reason = "duplicate";
          else if (mode === "replace" && !existing.has(file.name)) reason = "not_found";
        }
        seen.add(file.name);
        return {
          id: `${index}`,
          file,
          reason,
          personalized: !personalized && looksPersonalized(file.name),
          account,
          status: "pending",
          progress: 0,
        };
      });
      commit(next);
      setStep("summary");
    } catch (err) {
      console.error("Upload precheck failed", err);
      setSelectError(t("upload.select.checkFailed"));
    } finally {
      setChecking(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function uploadOne(id: string) {
    const item = itemsRef.current.find((it) => it.id === id);
    if (!item) return;
    patch(id, { status: "uploading", progress: 0 });
    let shown = 0;
    try {
      await putObject(
        `${batchPrefix(kind, batchRef.current)}${item.file.name}`,
        item.file,
        "application/pdf",
        (fraction) => {
          // Coarse steps keep a 500-row list from re-rendering constantly.
          if (fraction - shown >= 0.2) {
            shown = fraction;
            patch(id, { progress: fraction });
          }
        },
      );
      patch(id, { status: "done", progress: 1 });
    } catch (err) {
      console.error(`Upload failed: ${item.file.name}`, err);
      patch(id, { status: "failed", progress: 0 });
    }
  }

  /* Uploads the given files; when every valid file is in, closes the batch. */
  async function runUploads(ids: string[]) {
    setRunning(true);
    setPhase("files");
    let next = 0;
    const worker = async () => {
      while (next < ids.length && aliveRef.current) {
        await uploadOne(ids[next++]);
      }
    };
    await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
    if (!aliveRef.current) return;
    setRunning(false);

    const valid = itemsRef.current.filter((it) => !it.reason);
    if (valid.every((it) => it.status === "done")) await finishBatch();
  }

  /* Step 2 → 3. */
  function startUpload() {
    const id = createBatchId();
    batchRef.current = id;
    setBatchId(id);
    setStep("upload");
    void runUploads(itemsRef.current.filter((it) => !it.reason).map((it) => it.id));
  }

  function retryFailed(only?: string) {
    if (running) return;
    const ids = itemsRef.current
      .filter((it) => it.status === "failed" && (!only || it.id === only))
      .map((it) => it.id);
    if (ids.length > 0) void runUploads(ids);
  }

  /* manifest.json goes last: without it the Lambda routes nothing. */
  async function finishBatch() {
    setPhase("manifest");
    try {
      const session = await getUploadSession();
      const manifest: BatchManifest = {
        version: 1,
        batchId: batchRef.current,
        kind,
        mode,
        uploadedBy: { username: session.username, sub: session.sub, email: session.email },
        createdAt: new Date().toISOString(),
        files: itemsRef.current
          .filter((it) => it.status === "done")
          .map((it) => ({ name: it.file.name, size: it.file.size })),
        skipped: itemsRef.current.flatMap((it) =>
          it.reason ? [{ name: it.file.name, size: it.file.size, reason: it.reason }] : [],
        ),
      };
      await putObject(
        `${batchPrefix(kind, batchRef.current)}${MANIFEST_FILENAME}`,
        new Blob([JSON.stringify(manifest)], { type: "application/json" }),
        "application/json",
      );
    } catch (err) {
      console.error("Manifest upload failed", err);
      if (aliveRef.current) setPhase("manifestFailed");
      return;
    }
    await waitForResult();
  }

  async function waitForResult() {
    setPhase("waiting");
    for (let attempt = 0; attempt < POLL_ATTEMPTS && aliveRef.current; attempt++) {
      try {
        const found = await readBatchResult(kind, batchRef.current);
        if (found) {
          if (aliveRef.current) {
            setResult(found);
            setStep("report");
          }
          return;
        }
      } catch (err) {
        console.warn("Reading result.json failed, trying again", err);
      }
      await sleep(POLL_INTERVAL_MS);
    }
    if (aliveRef.current) setPhase("timeout");
  }

  const valid = items.filter((it) => !it.reason);
  const rejected = items.filter((it) => it.reason);

  return (
    <div style={{ marginTop: 32 }}>
      {/* ── KIND + ACTION ── */}
      <div className="flex flex-wrap" style={{ gap: 32 }}>
        <Segmented
          label={t("upload.kind.label")}
          value={kind}
          disabled={step !== "select" || checking}
          onChange={(v) => setKind(v as BatchKind)}
          options={[
            { value: "general", label: t("upload.kind.general") },
            { value: "personalized", label: t("upload.kind.personalized") },
          ]}
        />
        <Segmented
          label={t("upload.mode.label")}
          value={mode}
          disabled={step !== "select" || checking}
          onChange={(v) => setMode(v as BatchMode)}
          options={[
            { value: "new", label: t("upload.mode.new") },
            { value: "replace", label: t("upload.mode.replace") },
          ]}
        />
      </div>
      {kind === "personalized" && (
        <p style={{ fontFamily: sans, fontSize: 13, color: C.stoneText, margin: "12px 0 0 0", lineHeight: 1.5 }}>
          {t("upload.kind.personalizedHint")}
        </p>
      )}
      {mode === "replace" && (
        <p style={{ fontFamily: sans, fontSize: 13, color: C.warning, margin: "12px 0 0 0", lineHeight: 1.5 }}>
          {t("upload.mode.replaceHint")}
        </p>
      )}

      {/* ── STEPS ── */}
      <ol
        className="flex flex-wrap"
        style={{ listStyle: "none", padding: 0, margin: "32px 0 20px 0", gap: 24 }}
      >
        {(["select", "summary", "upload"] as const).map((s) => {
          const active = s === step || (s === "upload" && step === "report");
          return (
            <li
              key={s}
              aria-current={active ? "step" : undefined}
              style={{
                ...LABEL,
                color: active ? C.dark : C.stone,
                borderBottom: `1px solid ${active ? C.dark : "transparent"}`,
                paddingBottom: 6,
              }}
            >
              {t(`upload.step.${s}`)}
            </li>
          );
        })}
      </ol>

      {/* ── 1. SELECT ── */}
      {step === "select" && (
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFiles(e.dataTransfer.files);
            }}
            style={{
              border: `1px dashed ${dragOver ? C.dark : C.muted}`,
              backgroundColor: dragOver ? C.bgSecondary : "transparent",
              padding: "48px 24px",
              textAlign: "center",
              transition: `background-color ${DURATION.fast}ms ease`,
            }}
          >
            <p style={{ fontFamily: sans, fontSize: 15, color: C.dark, margin: 0 }}>
              {checking ? t("upload.select.checking") : t("upload.select.drop")}
            </p>
            <p style={{ fontFamily: sans, fontSize: 13, color: C.stoneText, margin: "8px 0 20px 0" }}>
              {t("upload.select.limits", {
                count: MAX_BATCH_FILES,
                size: formatBytes(MAX_GENERAL_FILE_BYTES),
              })}
            </p>
            <input
              ref={inputRef}
              id="upload-files"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              disabled={checking}
              onChange={(e) => void handleFiles(e.target.files)}
              className="sr-only"
            />
            <label
              htmlFor="upload-files"
              className="tellian-upload-choose"
              style={{ ...primaryBtn(checking), display: "inline-flex", alignItems: "center" }}
            >
              {t("upload.select.choose")}
            </label>
          </div>
          {selectError && (
            <p role="alert" style={{ fontFamily: sans, fontSize: 13, color: C.error, margin: "12px 0 0 0" }}>
              {selectError}
            </p>
          )}
        </div>
      )}

      {/* ── 2. SUMMARY ── */}
      {step === "summary" && (
        <div>
          <p style={{ fontFamily: sans, fontSize: 14, color: C.dark, margin: 0 }}>
            {t("upload.summary.counts", { valid: valid.length, rejected: rejected.length })}
          </p>
          {valid.some((it) => it.personalized) && (
            <p
              role="alert"
              style={{
                fontFamily: sans,
                fontSize: 13,
                color: C.dark,
                backgroundColor: C.warningBg,
                borderLeft: `2px solid ${C.warning}`,
                padding: "12px 16px",
                margin: "16px 0 0 0",
                lineHeight: 1.5,
              }}
            >
              {t("upload.summary.personalizedWarning", {
                n: valid.filter((it) => it.personalized).length,
              })}
            </p>
          )}
          <FileTable
            t={t}
            rows={items.map((it) => ({
              key: it.id,
              name: it.file.name,
              account: kind === "personalized" ? (it.account ?? "—") : undefined,
              size: it.file.size,
              tone: it.reason ? "error" : "success",
              status: it.reason ? t("upload.status.rejected") : t("upload.status.valid"),
              detail: it.reason
                ? reasonLabel(it.reason, t)
                : it.personalized
                  ? t("upload.status.personalized")
                  : "",
              detailTone: it.reason ? undefined : "warning",
            }))}
          />
          <div className="flex flex-wrap" style={{ gap: 12, marginTop: 24 }}>
            <button
              type="button"
              disabled={valid.length === 0}
              onClick={startUpload}
              style={primaryBtn(valid.length === 0)}
            >
              {t(mode === "replace" ? "upload.summary.confirmReplace" : "upload.summary.confirm", {
                n: valid.length,
              })}
            </button>
            <button type="button" onClick={reset} style={ghostBtn}>
              {t("upload.cancel")}
            </button>
          </div>
        </div>
      )}

      {/* ── 3. UPLOAD ── */}
      {step === "upload" && (
        <UploadProgress
          t={t}
          items={valid}
          phase={phase}
          running={running}
          batchId={batchId}
          onRetry={retryFailed}
          onRetryManifest={() => void finishBatch()}
          onCheckAgain={() => void waitForResult()}
          onCancel={reset}
        />
      )}

      {/* ── REPORT ── */}
      {step === "report" && result && (
        <Report
          t={t}
          batchId={result.batchId}
          failed={result.status === "failed"}
          error={result.error}
          personalized={kind === "personalized"}
          rows={[
            ...result.files,
            ...rejected.map(
              (it): ReportRow => ({
                name: it.file.name,
                status: "rejected",
                reason: it.reason ?? undefined,
                account: it.account ?? undefined,
              }),
            ),
          ]}
          secondaryLabel={t("upload.report.newBatch")}
          onSecondary={reset}
        />
      )}

      <style>{`
        .tellian-upload-choose:focus-within,
        input#upload-files:focus-visible + .tellian-upload-choose { outline: 2px solid ${C.purple}; outline-offset: 2px; }
      `}</style>
    </div>
  );
}

/* ── Segmented choice (document type, action) ── */
function Segmented({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend style={{ ...LABEL, padding: 0, marginBottom: 8 }}>{label}</legend>
      <div className="flex flex-wrap">
        {options.map((o) => {
          const selected = o.value === value;
          const off = disabled || o.disabled;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={selected}
              disabled={off}
              onClick={() => onChange(o.value)}
              style={{
                fontFamily: sans,
                fontSize: 13,
                color: selected ? C.bg : off ? C.stone : C.dark,
                backgroundColor: selected ? C.dark : "transparent",
                border: `1px solid ${selected ? C.dark : C.line}`,
                borderRadius: 0,
                padding: "10px 16px",
                marginRight: -1,
                minHeight: 44,
                cursor: off ? "not-allowed" : "pointer",
                opacity: off && !selected ? 0.7 : 1,
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function UploadProgress({
  t,
  items,
  phase,
  running,
  batchId,
  onRetry,
  onRetryManifest,
  onCheckAgain,
  onCancel,
}: {
  t: T;
  items: Item[];
  phase: Phase;
  running: boolean;
  batchId: string;
  onRetry: (id?: string) => void;
  onRetryManifest: () => void;
  onCheckAgain: () => void;
  onCancel: () => void;
}) {
  const done = items.filter((it) => it.status === "done").length;
  const failed = items.filter((it) => it.status === "failed").length;
  const fraction = items.length ? done / items.length : 0;

  const message =
    phase === "manifest"
      ? t("upload.progress.manifest")
      : phase === "waiting"
        ? t("upload.progress.waiting")
        : phase === "timeout"
          ? t("upload.progress.timeout")
          : phase === "manifestFailed"
            ? t("upload.progress.manifestFailed")
            : t("upload.progress.files", { done, total: items.length });

  const tone: Record<UploadStatus, Tone> = {
    pending: "neutral",
    uploading: "neutral",
    done: "success",
    failed: "error",
  };

  return (
    <div>
      <p style={{ ...LABEL, margin: 0 }}>{t("upload.progress.batch", { id: batchId })}</p>
      <p
        role="status"
        aria-live="polite"
        style={{
          fontFamily: sans,
          fontSize: 14,
          color: phase === "manifestFailed" ? C.error : C.dark,
          margin: "8px 0 12px 0",
        }}
      >
        {message}
      </p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={done}
        style={{ height: 4, backgroundColor: C.subtle }}
      >
        <div
          style={{
            height: "100%",
            width: `${fraction * 100}%`,
            backgroundColor: C.dark,
            transition: `width ${DURATION.fast}ms ease`,
          }}
        />
      </div>

      {!running && failed > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center"
          style={{
            gap: 16,
            backgroundColor: C.errorBg,
            borderLeft: `2px solid ${C.error}`,
            padding: "12px 16px",
            marginTop: 16,
          }}
        >
          <span style={{ fontFamily: sans, fontSize: 13, color: C.dark, flex: 1, minWidth: 220 }}>
            {t("upload.progress.failed", { n: failed })}
          </span>
          <button type="button" onClick={() => onRetry()} style={primaryBtn()}>
            {t("upload.progress.retryAll")}
          </button>
          <button type="button" onClick={onCancel} style={ghostBtn}>
            {t("upload.cancel")}
          </button>
        </div>
      )}
      {phase === "manifestFailed" && (
        <div className="flex flex-wrap" style={{ gap: 12, marginTop: 16 }}>
          <button type="button" onClick={onRetryManifest} style={primaryBtn()}>
            {t("upload.progress.retry")}
          </button>
          <button type="button" onClick={onCancel} style={ghostBtn}>
            {t("upload.cancel")}
          </button>
        </div>
      )}
      {phase === "timeout" && (
        <div style={{ marginTop: 16 }}>
          <button type="button" onClick={onCheckAgain} style={primaryBtn()}>
            {t("upload.progress.checkAgain")}
          </button>
        </div>
      )}

      <FileTable
        t={t}
        rows={items.map((it) => ({
          key: it.id,
          name: it.file.name,
          account: it.account ?? undefined,
          size: it.file.size,
          tone: tone[it.status],
          status:
            it.status === "uploading"
              ? `${t("upload.status.uploading")} ${Math.round(it.progress * 100)}%`
              : t(`upload.status.${it.status}`),
          action:
            it.status === "failed" && !running ? (
              <button
                type="button"
                onClick={() => onRetry(it.id)}
                style={{
                  fontFamily: sans,
                  fontSize: 13,
                  color: C.dark,
                  background: "transparent",
                  border: "none",
                  textDecoration: "underline",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                {t("upload.progress.retry")}
              </button>
            ) : undefined,
        }))}
      />
    </div>
  );
}

