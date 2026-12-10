"use client";

import { C, sans } from "@/lib/tokens";
import { useI18n } from "@/lib/i18n";
import type { DocumentCategory } from "@/lib/documentCategory";

/* Category label of a document row. The tones differ in lightness as well
   as hue, and the label always carries the name, so the category reads
   without colour too. Text contrast is at least 4.5:1 on every tone. */
const CATEGORY_TONES: Record<DocumentCategory, { bg: string; fg: string; border: string }> = {
  quarterly: { bg: "#ECE8F1", fg: C.purple, border: "#D9D1E3" },
  annual: { bg: "#EDE7DF", fg: "#4A433B", border: "#D6CCBF" },
  segmentation: { bg: C.purple, fg: C.bg, border: C.purple },
  general: { bg: "transparent", fg: C.stoneText, border: C.line },
};

export function CategoryBadge({ category }: { category: DocumentCategory }) {
  const { t } = useI18n();
  const tone = CATEGORY_TONES[category];
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 10px",
        borderRadius: 999,
        fontFamily: sans,
        fontSize: 12,
        fontWeight: 500,
        lineHeight: 1.4,
        whiteSpace: "nowrap",
        backgroundColor: tone.bg,
        color: tone.fg,
        border: `1px solid ${tone.border}`,
      }}
    >
      {t(`docs.category.${category}`)}
    </span>
  );
}
