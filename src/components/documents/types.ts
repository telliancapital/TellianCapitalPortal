import type { DocumentCategory } from "@/lib/documentCategory";

/* A document as the client's document list shows it: the API item plus
   what the page derives for display (title, date, year, period). */
export interface ClientDocument {
  id: string;
  filename: string;
  title: string;
  category: DocumentCategory;
  fileFormat: string;
  fileSize: string;
  /** ISO date shown in the list: from the file name, else the upload date. */
  date: string | null;
  /** Year the document is grouped under, null when unknown. */
  year: number | null;
  period: { start: Date; end: Date } | null;
  downloadUrl: string;
}

/* White surface for the year groups; the page background is Archive White. */
export const SURFACE = "#FFFFFF";
