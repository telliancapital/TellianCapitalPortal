"use client";

import { C, sans, serif } from "@/lib/tokens";
import { DURATION } from "@/lib/motion";
import { useI18n } from "@/lib/i18n";
import { DOCUMENT_CATEGORIES } from "@/lib/documentCategory";
import { CategoryBadge } from "./CategoryBadge";
import { SURFACE, type ClientDocument } from "./types";

const ROW_COLUMNS = "grid grid-cols-[minmax(0,1fr)_44px] lg:grid-cols-[minmax(0,1fr)_170px_110px_44px]";

/* One year of the client's documents: a header that says what is inside
   even when collapsed, and the rows when open. */
export function DocumentYearGroup({
  year,
  documents,
  isOpen,
  onToggle,
  onOpenDocument,
  formatDate,
}: {
  year: number | null;
  documents: ClientDocument[];
  isOpen: boolean;
  onToggle: () => void;
  onOpenDocument: (doc: ClientDocument) => void;
  formatDate: (iso: string | null) => string;
}) {
  const { t } = useI18n();
  const panelId = `docs-year-${year ?? "undated"}`;

  const summary = DOCUMENT_CATEGORIES.map((category) => {
    const n = documents.filter((d) => d.category === category).length;
    if (!n) return null;
    return `${n} ${n === 1 ? t(`docs.category.${category}`) : t(`docs.tab.${category}`)}`;
  })
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      style={{
        backgroundColor: SURFACE,
        border: `1px solid ${C.line}`,
        borderRadius: 6,
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="tellian-portal-year-toggle flex flex-wrap items-center"
        style={{
          width: "100%",
          gap: "6px 16px",
          padding: "16px 20px",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
          color: C.dark,
          fontFamily: sans,
        }}
      >
        <span style={{ fontFamily: serif, fontSize: 22, minWidth: 64 }}>
          {year ?? t("docs.year.undated")}
        </span>
        <span style={{ flex: "1 1 220px", fontSize: 13, color: C.stoneText }}>{summary}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, color: C.stoneText }}>
          {documents.length === 1 ? t("docs.year.countOne") : t("docs.year.count", { n: documents.length })}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.dark}
            strokeWidth="1.6"
            aria-hidden
            style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: `transform ${DURATION.fast}ms ease` }}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>

      {isOpen && (
        <div id={panelId}>
          {documents.map((doc) => (
            <DocumentRow key={doc.id} doc={doc} onOpen={() => onOpenDocument(doc)} formatDate={formatDate} />
          ))}
        </div>
      )}
    </section>
  );
}

function DocumentRow({
  doc,
  onOpen,
  formatDate,
}: {
  doc: ClientDocument;
  onOpen: () => void;
  formatDate: (iso: string | null) => string;
}) {
  const { t } = useI18n();
  const date = formatDate(doc.date);
  const period = doc.period ? `${formatDate(doc.period.start.toISOString())} – ${formatDate(doc.period.end.toISOString())}` : null;

  return (
    <div
      className={`tellian-portal-document-row ${ROW_COLUMNS} items-center`}
      style={{ gap: 16, padding: "12px 20px", borderTop: `1px solid ${C.subtle}` }}
    >
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
        <button
          type="button"
          onClick={onOpen}
          className="tellian-portal-document-title"
          style={{
            border: "none",
            background: "none",
            padding: 0,
            cursor: "pointer",
            textAlign: "left",
            fontFamily: sans,
            fontSize: 15,
            fontWeight: 500,
            color: C.dark,
            overflowWrap: "anywhere",
          }}
        >
          {doc.title}
        </button>
        <span style={{ fontFamily: sans, fontSize: 12, color: C.stoneText }}>
          {[period, `${doc.fileFormat} · ${doc.fileSize}`].filter(Boolean).join(" · ")}
        </span>
        <span className="flex lg:hidden" style={{ alignItems: "center", gap: 8, marginTop: 4, fontFamily: sans, fontSize: 12, color: C.stoneText }}>
          <CategoryBadge category={doc.category} />
          {date}
        </span>
      </div>
      <span className="hidden lg:block">
        <CategoryBadge category={doc.category} />
      </span>
      <span className="hidden lg:block" style={{ fontFamily: sans, fontSize: 13, color: C.dark, whiteSpace: "nowrap" }}>
        {date}
      </span>
      <a
        href={doc.downloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${t("docs.download")}: ${doc.title}`}
        className="tellian-portal-download"
        style={{
          width: 44,
          height: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: C.stoneText,
          borderRadius: "50%",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      </a>
    </div>
  );
}
