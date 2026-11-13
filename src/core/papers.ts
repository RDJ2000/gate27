import { PAPERS, paperLabel } from "./plan/generate";

export type PaperFormat = "ga-cs" | "q65";
export type QType = "MCQ" | "MSQ" | "NAT";
export type Section = "GA" | "CS";

export interface PaperMeta {
  _id: string;
  kind: "official" | "custom";
  title: string;
  year: number | null;
  set: string | null;
  format: PaperFormat;
}

export function paperMeta(id: string): PaperMeta {
  const m = /^(\d{4})(?:-(set|cs)(\d))?$/.exec(id);
  if (!m) throw new Error(`Not an official paper id: ${id}`);
  const year = Number(m[1]);
  return {
    _id: id,
    kind: "official",
    title: `GATE ${paperLabel(id)}`,
    year,
    set: m[2] ? `${m[2] === "set" ? "Set" : "CS-"}${m[3]}`.replace("Set", "Set ") : null,
    format: year <= 2020 ? "ga-cs" : "q65",
  };
}

export const OFFICIAL_PAPERS: PaperMeta[] = PAPERS.map(paperMeta);

/** Paper whose questions are fed to drills only after this date (YYYY-MM-DD); null = never locked. */
export const UNSEEN_UNTIL: Record<string, string> = {
  "2023": "2027-01-24",
  "2024-cs1": "2027-01-26",
  "2024-cs2": "2027-01-28",
  "2025-cs1": "2027-01-30",
  "2025-cs2": "2027-02-01",
  "2026-cs1": "2027-01-14",
  "2026-cs2": "2027-02-03",
};

/** Guess an official paper from a filename. Returns null when ambiguous. */
export function guessPaperId(filename: string): string | null {
  const name = filename.replace(/\.pdf$/i, "");
  const y = /(?:^|[^\d])(20[12]\d)(?:[^\d]|$)/.exec(name);
  if (!y) return null;
  const year = y[1];
  const setM = /set[\s_-]*([12])/i.exec(name);
  const csM = /(?:^|[^a-z])cs[\s_-]*([12])(?!\d)/i.exec(name);
  const n = setM?.[1] ?? csM?.[1] ?? /(?:^|[^\d])([12])(?:[^\d]|$)/.exec(name.replace(year, ""))?.[1];
  const candidates = PAPERS.filter((p) => p.startsWith(year));
  if (candidates.length === 1) return candidates[0];
  if (!n) return null;
  return candidates.find((p) => p.endsWith(n)) ?? null;
}

export interface LayoutDefault {
  section: Section;
  marks: 1 | 2;
  label?: string;
}

/** Default section/marks for question `number` (1..65) in a paper's standard layout. */
export function defaultsFor(format: PaperFormat, number: number): LayoutDefault {
  if (number < 1 || number > 65) throw new RangeError("question number must be 1..65");
  if (number <= 10) return { section: "GA", marks: number <= 5 ? 1 : 2, label: format === "ga-cs" ? `GA ${number}` : undefined };
  const cs = number - 10;
  if (format === "ga-cs") return { section: "CS", marks: cs <= 25 ? 1 : 2, label: `CS ${cs}` };
  return { section: "CS", marks: number <= 35 ? 1 : 2 };
}

/** Parse "7", "Q7", "GA 4", "CS 12" into 1..65, or null. Plain numbers are taken as global numbers. */
export function parseQuestionRef(ref: string): number | null {
  const s = ref.trim().toUpperCase().replace(/^Q\.?\s*/, "");
  let m = /^GA\s*[-.]?\s*(\d{1,2})$/.exec(s);
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 10 ? Number(m[1]) : null;
  m = /^CS\s*[-.]?\s*(\d{1,2})$/.exec(s);
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 55 ? 10 + Number(m[1]) : null;
  m = /^(\d{1,2})$/.exec(s);
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 65 ? Number(m[1]) : null;
  return null;
}

export const TOTAL_QUESTIONS = 65;
