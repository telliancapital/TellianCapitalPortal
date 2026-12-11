/* How a portal document is shown to the client: a readable title, the
   year it reports on and the period it covers, all read from the file
   name. Client reports are named <Type><Year>[Q<n>]_<client>_<DDMMYYYY>,
   e.g. Quartalsbericht2026Q3_18395_21102026.pdf (see documentCategory.ts).
   Display only: the category itself still comes from the API. */

import type { DocumentCategory } from "./documentCategory";

export interface ReportName {
  year: number;
  /** 1–4 for quarterly reports, otherwise null. */
  quarter: number | null;
}

const REPORT_NAME = /^(?:quartalsbericht|jahresbericht|kundensegmentierung)(\d{4})(?:q([1-4]))?_/i;

/* Year and quarter from a client report's file name, or null when the
   name does not follow the scheme. */
export function parseReportName(filename: string): ReportName | null {
  const match = REPORT_NAME.exec(filename);
  if (!match) return null;
  const year = Number(match[1]);
  if (year < 1900 || year > 2100) return null;
  return { year, quarter: match[2] ? Number(match[2]) : null };
}

/* The file name's stem without the client number and the trailing date:
   Vermoegensuebersicht_18395_30092026.pdf → "Vermoegensuebersicht". */
export function cleanFileTitle(filename: string, customerId: string): string {
  const dot = filename.lastIndexOf(".");
  let stem = dot > 0 ? filename.slice(0, dot) : filename;
  stem = stem.replace(/[_-]\d{8}$/, "");
  if (customerId) {
    const escaped = customerId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    stem = stem.replace(new RegExp(`[_-]${escaped}(?=$|[_-])`), "");
  }
  return stem.replace(/[_-]+/g, " ").trim() || filename;
}

export interface DisplayLabels {
  /** Singular category name, e.g. "Quartalsbericht". */
  categoryLabel: (category: DocumentCategory) => string;
}

export function displayTitle(
  doc: { filename: string; customerId: string; category: DocumentCategory; isGeneral?: boolean },
  labels: DisplayLabels,
): string {
  if (!doc.isGeneral) {
    const report = parseReportName(doc.filename);
    if (report && doc.category !== "general") {
      const label = labels.categoryLabel(doc.category);
      return report.quarter
        ? `${label} Q${report.quarter} ${report.year}`
        : `${label} ${report.year}`;
    }
  }
  return cleanFileTitle(doc.filename, doc.customerId);
}

/* Start and end of the period a quarterly or annual report covers
   (UTC midnight), or null for everything else. */
export function reportPeriod(
  category: DocumentCategory,
  report: ReportName | null,
): { start: Date; end: Date } | null {
  if (!report) return null;
  if (category === "quarterly" && report.quarter) {
    const startMonth = (report.quarter - 1) * 3;
    return {
      start: new Date(Date.UTC(report.year, startMonth, 1)),
      end: new Date(Date.UTC(report.year, startMonth + 3, 0)),
    };
  }
  if (category === "annual") {
    return {
      start: new Date(Date.UTC(report.year, 0, 1)),
      end: new Date(Date.UTC(report.year, 11, 31)),
    };
  }
  return null;
}

/* The year a document is grouped under: the year a report covers (the Q4
   report published in January stays with its year), else the year of the
   document's date, else null. */
export function groupYear(filename: string, dateIso: string | null, isGeneral?: boolean): number | null {
  const report = isGeneral ? null : parseReportName(filename);
  if (report) return report.year;
  if (!dateIso) return null;
  const year = new Date(dateIso).getUTCFullYear();
  return Number.isFinite(year) ? year : null;
}
