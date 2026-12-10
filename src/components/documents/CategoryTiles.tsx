"use client";

import { C, sans, serif } from "@/lib/tokens";
import { DURATION } from "@/lib/motion";
import { useI18n } from "@/lib/i18n";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "@/lib/documentCategory";
import { SURFACE, type ClientDocument } from "./types";

export type CategoryFilter = DocumentCategory | "all";

/* One tile per category with its count and the date of its latest
   document. A tile filters the list to its category; clicking the active
   tile again, or "show all", lifts the filter. The total stands in the
   page's count line, so there is no "all" tile. */
export function CategoryTiles({
  documents,
  active,
  onSelect,
  formatDate,
}: {
  documents: ClientDocument[];
  active: CategoryFilter;
  onSelect: (filter: CategoryFilter) => void;
  formatDate: (iso: string | null) => string;
}) {
  const { t } = useI18n();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div
        role="group"
        aria-label={t("docs.tabs.label")}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 10,
        }}
      >
        {DOCUMENT_CATEGORIES.map((category) => {
          const list = documents.filter((d) => d.category === category);
          const latest = list.reduce<string | null>(
            (max, d) => (d.date && (!max || d.date > max) ? d.date : max),
            null,
          );
          const isActive = category === active;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(isActive ? "all" : category)}
              className="tellian-portal-category-tile"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 6,
                padding: "14px 16px",
                minWidth: 0,
                borderRadius: 6,
                textAlign: "left",
                cursor: "pointer",
                border: `1px solid ${isActive ? C.purple : C.line}`,
                backgroundColor: isActive ? C.purple : SURFACE,
                color: isActive ? C.bg : C.dark,
                fontFamily: sans,
                transition: `background-color ${DURATION.fast}ms ease, border-color ${DURATION.fast}ms ease`,
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3, overflowWrap: "break-word", maxWidth: "100%" }}>
                {t(`docs.tab.${category}`)}
              </span>
              <span style={{ fontFamily: serif, fontSize: 30, lineHeight: 1.1 }}>{list.length}</span>
              <span style={{ fontSize: 12, color: isActive ? C.muted : C.stoneText }}>
                {latest ? t("docs.tab.latest", { date: formatDate(latest) }) : t("docs.tab.none")}
              </span>
            </button>
          );
        })}
      </div>
      {active !== "all" && (
        <button
          type="button"
          onClick={() => onSelect("all")}
          className="tellian-portal-show-all"
          style={{
            alignSelf: "flex-start",
            border: "none",
            background: "none",
            padding: "6px 0",
            cursor: "pointer",
            fontFamily: sans,
            fontSize: 13,
            color: C.purple,
            textDecoration: "underline",
            textUnderlineOffset: 3,
          }}
        >
          {t("docs.tab.showAll")}
        </button>
      )}
      <style>{`
        .tellian-portal-category-tile:hover[aria-pressed="false"] { border-color: ${C.stone} !important; }
        .tellian-portal-category-tile:focus-visible,
        .tellian-portal-show-all:focus-visible { outline: 2px solid ${C.purple}; outline-offset: 2px; }
      `}</style>
    </div>
  );
}
