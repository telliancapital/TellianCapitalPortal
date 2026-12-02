"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { C, LABEL, sans, serif } from "@/lib/tokens";
import { DURATION } from "@/lib/motion";
import { toCsv, type PrecheckReason, type ResultReason } from "@/lib/uploadBatch";

/* Pieces shared by the uploader and the batch history. */

export type T = ReturnType<typeof useI18n>["t"];

export interface ReportRow {
  name: string;
  status: "routed" | "rejected";
  reason?: PrecheckReason | ResultReason;
  /* Personalized: the account taken from the file name. */
  account?: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(Number.isInteger(mb) ? 0 : 1)} MB`;
}

export function reasonLabel(reason: PrecheckReason | ResultReason | undefined, t: T): string {
  return reason ? t(`upload.reason.${reason}`) : "";
}

/* Client names per account ID, kept for the page's lifetime (null: no name). */
const clientNames = new Map<string, string | null>();

/* Which of the accounts have a portal user, asked fresh each time; their
   names go into the cache above. */
export async function fetchPortalUsers(accountIds: string[]): Promise<Set<string>> {
  if (accountIds.length === 0) return new Set();
  const res = await fetch("/api/upload/account-names", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountIds }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Account lookup failed: HTTP ${res.status}`);
  const { names, users } = (await res.json()) as { names: Record<string, string>; users: string[] };
  for (const id of accountIds) clientNames.set(id, names[id] ?? null);
  return new Set(users);
}

/* Looks up the client names of the given accounts; the returned function
   gives "—" until a name is known, and for accounts without one. */
export function useClientNames(
  accounts: (string | null | undefined)[],
): (account: string | null | undefined) => string {
  const key = [...new Set(accounts.filter((a): a is string => !!a))].sort().join("\n");
  const [, setLoaded] = useState(0);

  useEffect(() => {
    const missing = key ? key.split("\n").filter((id) => !clientNames.has(id)) : [];
    if (missing.length === 0) return;
    let alive = true;
    fetchPortalUsers(missing)
      .then(() => {
        if (alive) setLoaded((n) => n + 1);
      })
      .catch((err) => console.warn("Loading client names failed", err));
    return () => {
      alive = false;
    };
  }, [key]);

  return (account) => (account && clientNames.get(account)) || "—";
}

export const primaryBtn = (disabled = false): React.CSSProperties => ({
  fontFamily: sans,
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: "0.16em",
  textTransform: "uppercase",
  color: C.dark,
  backgroundColor: disabled ? C.line : C.button,
  border: `1px solid ${disabled ? C.line : C.button}`,
  borderRadius: 0,
  padding: "12px 20px",
  cursor: disabled ? "not-allowed" : "pointer",
  minHeight: 44,
  transition: `background-color ${DURATION.fast}ms ease`,
});

export const ghostBtn: React.CSSProperties = {
  fontFamily: sans,
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: "0.16em",
  textTransform: "uppercase",
  color: C.stoneText,
  backgroundColor: "transparent",
  border: `1px solid ${C.line}`,
  borderRadius: 0,
  padding: "12px 20px",
  cursor: "pointer",
  minHeight: 44,
};

export const cell: React.CSSProperties = {
  fontFamily: sans,
  fontSize: 13,
  color: C.dark,
  padding: "10px 12px",
  borderBottom: `1px solid ${C.subtle}`,
  textAlign: "left",
  verticalAlign: "middle",
};

export const headCell: React.CSSProperties = {
  ...LABEL,
  fontSize: 11,
  padding: "10px 12px",
  borderBottom: `1px solid ${C.line}`,
  textAlign: "left",
  whiteSpace: "nowrap",
};

export type Tone = "success" | "error" | "warning" | "neutral";
export const TONE_COLOR: Record<Tone, string> = {
  success: C.success,
  error: C.error,
  warning: C.warning,
  neutral: C.stoneText,
};

export interface TableRow {
  key: string;
  name: string;
  /* Shown as its own column as soon as one row has it (personalized). */
  account?: string;
  /* Personalized: the client the account belongs to. */
  client?: string;
  size?: number;
  tone: Tone;
  status: string;
  detail?: string;
  detailTone?: Tone;
  action?: React.ReactNode;
}

export function FileTable({ rows, t }: { rows: TableRow[]; t: T }) {
  const showSize = rows.some((r) => r.size !== undefined);
  const showAccount = rows.some((r) => r.account !== undefined);
  const showClient = rows.some((r) => r.client !== undefined);
  return (
    <div style={{ overflowX: "auto", marginTop: 16, maxHeight: 520, overflowY: "auto", border: `1px solid ${C.line}` }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ position: "sticky", top: 0, backgroundColor: C.bg }}>
          <tr>
            <th scope="col" style={headCell}>{t("upload.col.file")}</th>
            {showAccount && <th scope="col" style={headCell}>{t("upload.col.account")}</th>}
            {showClient && <th scope="col" style={headCell}>{t("upload.col.client")}</th>}
            {showSize && <th scope="col" style={headCell}>{t("upload.col.size")}</th>}
            <th scope="col" style={headCell}>{t("upload.col.status")}</th>
            <th scope="col" style={headCell}>{t("upload.col.reason")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td style={{ ...cell, wordBreak: "break-all" }}>{r.name}</td>
              {showAccount && <td style={{ ...cell, wordBreak: "break-all" }}>{r.account ?? "—"}</td>}
              {showClient && <td style={cell}>{r.client ?? "—"}</td>}
              {showSize && (
                <td style={{ ...cell, whiteSpace: "nowrap", color: C.stoneText }}>
                  {r.size !== undefined ? formatBytes(r.size) : ""}
                </td>
              )}
              <td style={{ ...cell, whiteSpace: "nowrap", color: TONE_COLOR[r.tone], fontWeight: 500 }}>
                {r.status}
              </td>
              <td style={{ ...cell, color: TONE_COLOR[r.detailTone ?? "neutral"] }}>
                {r.detail}
                {r.action}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Report({
  t,
  batchId,
  failed,
  error,
  meta,
  personalized = false,
  rows,
  secondaryLabel,
  onSecondary,
}: {
  t: T;
  batchId: string;
  /* The batch as a whole could not be processed. */
  failed: boolean;
  error?: string;
  /* Extra line under the headline (history: date, uploader, action). */
  meta?: string;
  /* Personalized batch: show the account each file belongs to. */
  personalized?: boolean;
  rows: ReportRow[];
  secondaryLabel: string;
  onSecondary: () => void;
}) {
  const routed = rows.filter((r) => r.status === "routed").length;
  const clientNameOf = useClientNames(personalized ? rows.map((r) => r.account) : []);

  function exportCsv() {
    const csv = toCsv([
      [
        t("upload.col.file"),
        ...(personalized ? [t("upload.col.account"), t("upload.col.client")] : []),
        t("upload.col.status"),
        t("upload.col.reason"),
      ],
      ...rows.map((r) => [
        r.name,
        ...(personalized ? [r.account ?? "", r.account ? clientNameOf(r.account) : ""] : []),
        t(r.status === "routed" ? "upload.status.routed" : "upload.status.rejected"),
        reasonLabel(r.reason, t),
      ]),
    ]);
    // BOM so spreadsheet programs read umlauts correctly.
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `upload-${batchId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <p style={{ ...LABEL, margin: 0 }}>{t("upload.progress.batch", { id: batchId })}</p>
      <h2 style={{ fontFamily: serif, fontSize: 24, fontWeight: 400, color: C.dark, margin: "8px 0 0 0" }}>
        {t("upload.report.headline")}
      </h2>
      {meta && (
        <p style={{ fontFamily: sans, fontSize: 13, color: C.stoneText, margin: "8px 0 0 0" }}>{meta}</p>
      )}
      {failed ? (
        <p role="alert" style={{ fontFamily: sans, fontSize: 14, color: C.error, margin: "8px 0 0 0" }}>
          {t("upload.report.batchFailed", { error: error ?? "" })}
        </p>
      ) : (
        <p style={{ fontFamily: sans, fontSize: 14, color: C.dark, margin: "8px 0 0 0" }}>
          {t("upload.report.counts", { routed, rejected: rows.length - routed })}
        </p>
      )}
      <FileTable
        t={t}
        rows={rows.map((r, index) => ({
          key: `${index}`,
          name: r.name,
          account: personalized ? (r.account ?? "—") : undefined,
          client: personalized ? clientNameOf(r.account) : undefined,
          tone: r.status === "routed" ? "success" : "error",
          status: t(r.status === "routed" ? "upload.status.routed" : "upload.status.rejected"),
          detail: reasonLabel(r.reason, t),
        }))}
      />
      <div className="flex flex-wrap" style={{ gap: 12, marginTop: 24 }}>
        <button type="button" onClick={exportCsv} style={primaryBtn()}>
          {t("upload.report.csv")}
        </button>
        <button type="button" onClick={onSecondary} style={ghostBtn}>
          {secondaryLabel}
        </button>
      </div>
    </div>
  );
}
