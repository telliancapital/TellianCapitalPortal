"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { C, sans } from "@/lib/tokens";
import { parsePersonalizedName, type BatchHistoryRecord } from "@/lib/uploadBatch";
import { listHistoryEntries, readHistoryRecord, type HistoryEntry } from "./s3Browser";
import { Report, cell, ghostBtn, headCell, type ReportRow, type T } from "./uploadUi";

/* ═══════════════════════════════════════════════════════════
   BATCH HISTORY — every processed batch, general and
   personalized, newest first. The records are written by the
   routing Lambda to <kind>-documents/history/ and are
   read-only here.
   ═══════════════════════════════════════════════════════════ */

const PAGE_SIZE = 20;

/* A record, or "error" when it could not be read. */
type Loaded = BatchHistoryRecord | "error";

/* Batch IDs are unique per kind only in theory; keep the kind in the key. */
const keyOf = (e: HistoryEntry) => `${e.kind}/${e.batchId}`;

export interface BatchHistoryState {
  entries: HistoryEntry[] | null;
  records: Record<string, Loaded>;
  page: number;
  loading: boolean;
  failed: boolean;
  load: () => Promise<void>;
  showPage: (page: number) => Promise<void>;
}

export function useBatchHistory(): BatchHistoryState {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [records, setRecords] = useState<Record<string, Loaded>>({});
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  /* Only the latest request may write its answer. */
  const requestRef = useRef(0);

  async function loadPage(all: HistoryEntry[], index: number, known: Record<string, Loaded>) {
    const wanted = all
      .slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE)
      .filter((e) => !known[keyOf(e)] || known[keyOf(e)] === "error");
    const loaded = await Promise.all(
      wanted.map((e) =>
        readHistoryRecord(e).catch((err): Loaded => {
          console.error(`History record ${keyOf(e)} could not be read`, err);
          return "error";
        }),
      ),
    );
    return Object.fromEntries(wanted.map((e, i) => [keyOf(e), loaded[i]]));
  }

  async function run(work: () => Promise<void>) {
    const request = ++requestRef.current;
    setLoading(true);
    setFailed(false);
    try {
      await work();
    } catch (err) {
      console.error("Loading the batch history failed", err);
      if (request === requestRef.current) setFailed(true);
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }

  /* Re-reads the list from the start; records are re-read too, because a
     batch that ran again replaces its record. */
  const load = () =>
    run(async () => {
      const request = requestRef.current;
      const all = await listHistoryEntries();
      const first = await loadPage(all, 0, {});
      if (request !== requestRef.current) return;
      setEntries(all);
      setRecords(first);
      setPage(0);
    });

  const showPage = (index: number) =>
    run(async () => {
      if (!entries) return;
      const request = requestRef.current;
      const more = await loadPage(entries, index, records);
      if (request !== requestRef.current) return;
      setRecords((prev) => ({ ...prev, ...more }));
      setPage(index);
    });

  return { entries, records, page, loading, failed, load, showPage };
}

/* 01.12.2026 14:05, in the viewer's time zone. */
function formatDate(iso: string | null): string {
  const ts = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ts)) return "—";
  const d = new Date(ts);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

const uploaderName = (r: BatchHistoryRecord) =>
  r.uploadedBy?.email || r.uploadedBy?.username || "—";

const kindLabel = (r: BatchHistoryRecord, t: T) =>
  t(r.kind === "personalized" ? "upload.kind.personalized" : "upload.kind.general");

const actionLabel = (r: BatchHistoryRecord, t: T) =>
  t(r.mode === "replace" ? "upload.mode.replace" : "upload.mode.new");

function counts(r: BatchHistoryRecord) {
  const routed = r.files.filter((f) => f.status === "routed").length;
  return { routed, rejected: r.files.length - routed + r.skipped.length };
}

export function BatchHistory({ history }: { history: BatchHistoryState }) {
  const { t } = useI18n();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const { entries, records, page, loading, failed } = history;

  const open = openKey ? records[openKey] : null;
  if (open && open !== "error") {
    const personalized = open.kind === "personalized";
    const rows: ReportRow[] = [
      ...open.files,
      ...open.skipped.map(
        (f): ReportRow => ({
          name: f.name,
          status: "rejected",
          reason: f.reason,
          account: personalized ? parsePersonalizedName(f.name)?.accountId : undefined,
        }),
      ),
    ];
    return (
      <div style={{ marginTop: 28 }}>
        <Report
          t={t}
          batchId={open.batchId}
          failed={open.status === "failed"}
          error={open.error}
          meta={t("upload.history.meta", {
            date: formatDate(open.createdAt ?? open.processedAt),
            uploader: uploaderName(open),
            action: `${kindLabel(open, t)}, ${actionLabel(open, t)}`,
          })}
          personalized={personalized}
          rows={rows}
          secondaryLabel={t("upload.history.back")}
          onSecondary={() => setOpenKey(null)}
        />
      </div>
    );
  }

  const pageEntries = (entries ?? []).slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil((entries?.length ?? 0) / PAGE_SIZE));

  return (
    <div style={{ marginTop: 28 }}>
      <div className="flex flex-wrap items-center justify-between" style={{ gap: 16 }}>
        <p
          role="status"
          aria-live="polite"
          style={{ fontFamily: sans, fontSize: 14, color: failed ? C.error : C.dark, margin: 0 }}
        >
          {failed
            ? t("upload.history.error")
            : loading
              ? t("upload.history.loading")
              : entries && entries.length === 0
                ? t("upload.history.empty")
                : ""}
        </p>
        <button type="button" onClick={() => void history.load()} disabled={loading} style={ghostBtn}>
          {t("upload.history.refresh")}
        </button>
      </div>

      {pageEntries.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 16, border: `1px solid ${C.line}` }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th scope="col" style={headCell}>{t("upload.history.col.date")}</th>
                <th scope="col" style={headCell}>{t("upload.history.col.type")}</th>
                <th scope="col" style={headCell}>{t("upload.history.col.uploader")}</th>
                <th scope="col" style={headCell}>{t("upload.history.col.action")}</th>
                <th scope="col" style={{ ...headCell, textAlign: "right" }}>{t("upload.history.col.routed")}</th>
                <th scope="col" style={{ ...headCell, textAlign: "right" }}>{t("upload.history.col.rejected")}</th>
                <th scope="col" style={headCell}>{t("upload.col.status")}</th>
                <th scope="col" style={headCell}>
                  <span className="sr-only">{t("upload.history.view")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageEntries.map((entry) => {
                const id = entry.batchId;
                const key = keyOf(entry);
                const r = records[key];
                if (!r || r === "error") {
                  return (
                    <tr key={key}>
                      <td style={{ ...cell, color: C.stoneText }} colSpan={8}>
                        {t("upload.progress.batch", { id })}
                        {r === "error" ? ` · ${t("upload.history.error")}` : ""}
                      </td>
                    </tr>
                  );
                }
                const { routed, rejected } = counts(r);
                const ok = r.status === "completed";
                return (
                  <tr key={key}>
                    <td style={{ ...cell, whiteSpace: "nowrap" }}>{formatDate(r.createdAt ?? r.processedAt)}</td>
                    <td style={{ ...cell, whiteSpace: "nowrap" }}>{kindLabel(r, t)}</td>
                    <td style={{ ...cell, wordBreak: "break-all" }}>{uploaderName(r)}</td>
                    <td style={{ ...cell, whiteSpace: "nowrap" }}>{actionLabel(r, t)}</td>
                    <td style={{ ...cell, textAlign: "right" }}>{routed}</td>
                    <td style={{ ...cell, textAlign: "right", color: rejected ? C.error : C.dark }}>{rejected}</td>
                    <td style={{ ...cell, whiteSpace: "nowrap", fontWeight: 500, color: ok ? C.success : C.error }}>
                      {t(ok ? "upload.history.status.completed" : "upload.history.status.failed")}
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={() => setOpenKey(key)}
                        aria-label={`${t("upload.history.view")}: ${t("upload.progress.batch", { id })}`}
                        style={{
                          fontFamily: sans,
                          fontSize: 13,
                          color: C.dark,
                          background: "transparent",
                          border: "none",
                          textDecoration: "underline",
                          cursor: "pointer",
                          padding: "6px 0",
                        }}
                      >
                        {t("upload.history.view")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center" style={{ gap: 16, marginTop: 20 }}>
          <button
            type="button"
            disabled={loading || page === 0}
            onClick={() => void history.showPage(page - 1)}
            style={{ ...ghostBtn, opacity: page === 0 ? 0.5 : 1 }}
          >
            {t("upload.history.prev")}
          </button>
          <span style={{ fontFamily: sans, fontSize: 13, color: C.stoneText }}>
            {t("upload.history.page", { page: page + 1, total: totalPages })}
          </span>
          <button
            type="button"
            disabled={loading || page >= totalPages - 1}
            onClick={() => void history.showPage(page + 1)}
            style={{ ...ghostBtn, opacity: page >= totalPages - 1 ? 0.5 : 1 }}
          >
            {t("upload.history.next")}
          </button>
        </div>
      )}
    </div>
  );
}
