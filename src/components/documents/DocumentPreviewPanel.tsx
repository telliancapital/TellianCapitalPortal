"use client";

import { useEffect, useRef } from "react";
import { C, LABEL, sans, serif } from "@/lib/tokens";
import { useI18n } from "@/lib/i18n";
import { CategoryBadge } from "./CategoryBadge";
import type { ClientDocument } from "./types";

/* Side panel with the PDF in the browser's own viewer, its key facts and
   the download. Closes on Escape, the close button or a click beside it. */
export function DocumentPreviewPanel({
  doc,
  onClose,
  formatDate,
}: {
  doc: ClientDocument;
  onClose: () => void;
  formatDate: (iso: string | null) => string;
}) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const period = doc.period
    ? `${formatDate(doc.period.start.toISOString())} – ${formatDate(doc.period.end.toISOString())}`
    : null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 300,
        display: "flex",
        justifyContent: "flex-end",
        backgroundColor: "rgba(25, 23, 24, 0.35)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={doc.title}
        style={{
          width: "min(560px, 100%)",
          height: "100%",
          overflowY: "auto",
          boxSizing: "border-box",
          backgroundColor: C.bg,
          padding: "20px 28px 28px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <CategoryBadge category={doc.category} />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("docs.preview.close")}
            className="tellian-portal-preview-close"
            style={{
              width: 44,
              height: 44,
              border: "none",
              background: "transparent",
              borderRadius: "50%",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: C.dark,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 400, fontSize: 28, lineHeight: 1.2, color: C.dark, overflowWrap: "anywhere" }}>
          {doc.title}
        </h2>

        <iframe
          src={`${doc.downloadUrl}#view=FitH`}
          title={t("docs.preview.label", { title: doc.title })}
          style={{
            width: "100%",
            flex: "1 0 420px",
            border: `1px solid ${C.line}`,
            backgroundColor: "#FFFFFF",
          }}
        />

        <dl
          style={{
            margin: 0,
            display: "grid",
            gridTemplateColumns: "110px 1fr",
            gap: "8px 12px",
            fontFamily: sans,
            fontSize: 14,
            color: C.dark,
          }}
        >
          {period && (
            <>
              <dt style={LABEL}>{t("docs.preview.period")}</dt>
              <dd style={{ margin: 0 }}>{period}</dd>
            </>
          )}
          <dt style={LABEL}>{t("docs.col.date")}</dt>
          <dd style={{ margin: 0 }}>{formatDate(doc.date)}</dd>
          <dt style={LABEL}>{t("docs.preview.file")}</dt>
          <dd style={{ margin: 0 }}>
            {doc.fileFormat} · {doc.fileSize}
          </dd>
        </dl>

        <a
          href={doc.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tellian-portal-cta"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            minHeight: 48,
            fontFamily: sans,
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: C.bg,
            backgroundColor: C.purple,
            textDecoration: "none",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          {t("docs.download")}
        </a>
      </div>
    </div>
  );
}
