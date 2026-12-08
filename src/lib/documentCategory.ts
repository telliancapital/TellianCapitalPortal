/* Category of a portal document, from where it is stored and how its file
   is named. Client reports are named <Type><Year>[Q<n>]_<client>_<DDMMYYYY>,
   e.g. Quartalsbericht2026Q3_18395_21102026.pdf; the type at the start of
   the name decides. Everything in the General folder, and any report whose
   name starts with none of the known types, is "general". */

export type DocumentCategory = "quarterly" | "annual" | "segmentation" | "general";

/* In the order the filter lists them. */
export const DOCUMENT_CATEGORIES: readonly DocumentCategory[] = [
  "quarterly",
  "annual",
  "segmentation",
  "general",
];

const TYPE_PREFIXES: readonly [string, DocumentCategory][] = [
  ["quartalsbericht", "quarterly"],
  ["jahresbericht", "annual"],
  ["kundensegmentierung", "segmentation"],
];

export function categorizeDocument(filename: string, isGeneral: boolean): DocumentCategory {
  if (isGeneral) return "general";
  const name = filename.toLowerCase();
  return TYPE_PREFIXES.find(([prefix]) => name.startsWith(prefix))?.[1] ?? "general";
}
