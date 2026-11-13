import { parseKeyCell, type AnswerKey } from "./keyparse";
import { parseQuestionRef, type QType, type Section } from "./papers";
import { SUBJECTS } from "./syllabus";

/** Split CSV/TSV text into rows. Tab wins if present on a line; quotes protect commas, tabs and newlines. */
export function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  const delim = src.split(/\r?\n/).some((l) => l.includes("\t")) ? "\t" : ",";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) (row.push(cell.trim()), (cell = ""));
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      cell = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

export interface KeyCsvRow {
  number: number;
  type: QType;
  key: AnswerKey;
  marks?: number;
  section?: Section;
}

function colIndex(header: string[], re: RegExp, fallback: number): number {
  const i = header.findIndex((h) => re.test(h));
  return i >= 0 ? i : fallback;
}

/**
 * Answer-key CSV: question number, type, answer or numeric range, marks [, section].
 * The number may be 7, Q7, "GA 4" or "CS 12". A header row is optional and may reorder columns.
 */
export function parseKeyCsv(text: string): { rows: KeyCsvRow[]; errors: string[] } {
  const all = parseRows(text);
  const errors: string[] = [];
  const rows: KeyCsvRow[] = [];
  if (!all.length) return { rows, errors: ["The file is empty."] };
  const hasHeader = parseQuestionRef(all[0][0] ?? "") === null;
  const header = hasHeader ? all[0].map((h) => h.toLowerCase()) : [];
  const body = hasHeader ? all.slice(1) : all;
  const iN = hasHeader ? colIndex(header, /^(q|question|no|number|#)/, 0) : 0;
  const iT = hasHeader ? colIndex(header, /type/, 1) : 1;
  const iK = hasHeader ? colIndex(header, /key|answer|range/, 2) : 2;
  const iM = hasHeader ? colIndex(header, /mark/, 3) : 3;
  const iS = hasHeader ? colIndex(header, /section|subject/, 4) : 4;
  const seen = new Set<number>();
  body.forEach((cells, idx) => {
    const line = idx + 1 + (hasHeader ? 1 : 0);
    const number = parseQuestionRef(cells[iN] ?? "");
    if (number === null) return void errors.push(`Line ${line}: "${cells[iN] ?? ""}" is not a question number.`);
    const type = (cells[iT] ?? "").toUpperCase() as QType;
    if (!["MCQ", "MSQ", "NAT"].includes(type)) return void errors.push(`Line ${line} (Q${number}): type must be MCQ, MSQ or NAT.`);
    const key = parseKeyCell(type, cells[iK] ?? "");
    if (!key) return void errors.push(`Line ${line} (Q${number}): cannot read the answer "${cells[iK] ?? ""}".`);
    const marksRaw = cells[iM];
    const marks = marksRaw ? Number(marksRaw) : undefined;
    if (marksRaw && !(Number.isInteger(marks) && marks! >= 1 && marks! <= 4)) return void errors.push(`Line ${line} (Q${number}): marks must be 1 to 4.`);
    const secRaw = (cells[iS] ?? "").toUpperCase();
    const section: Section | undefined = secRaw === "GA" ? "GA" : /^CS/.test(secRaw) ? "CS" : undefined;
    if (seen.has(number)) return void errors.push(`Line ${line}: Q${number} appears twice; the later row is ignored.`);
    seen.add(number);
    rows.push({ number, type, key, ...(marks ? { marks } : {}), ...(section ? { section } : {}) });
  });
  return { rows, errors };
}

export interface TagCsvRow {
  number: number;
  subject: string;
  topic: string | null;
}

/** "Topic by question number" CSV: question number, subject, topic (topic may be empty). Names match case-insensitively. */
export function parseTagCsv(text: string): { rows: TagCsvRow[]; errors: string[] } {
  const all = parseRows(text);
  const errors: string[] = [];
  const rows: TagCsvRow[] = [];
  if (!all.length) return { rows, errors: ["The file is empty."] };
  const hasHeader = parseQuestionRef(all[0][0] ?? "") === null;
  const body = hasHeader ? all.slice(1) : all;
  const seen = new Set<number>();
  body.forEach((cells, idx) => {
    const line = idx + 1 + (hasHeader ? 1 : 0);
    const number = parseQuestionRef(cells[0] ?? "");
    if (number === null) return void errors.push(`Line ${line}: "${cells[0] ?? ""}" is not a question number.`);
    const subj = SUBJECTS.find((s) => s.name.toLowerCase() === (cells[1] ?? "").toLowerCase());
    if (!subj) return void errors.push(`Line ${line} (Q${number}): unknown subject "${cells[1] ?? ""}".`);
    const topicRaw = cells[2] ?? "";
    let topic: string | null = null;
    if (topicRaw) {
      const t = subj.topics.find((x) => x.name.toLowerCase() === topicRaw.toLowerCase());
      if (!t) return void errors.push(`Line ${line} (Q${number}): "${topicRaw}" is not a topic of ${subj.name}.`);
      topic = t.name;
    }
    if (seen.has(number)) return void errors.push(`Line ${line}: Q${number} appears twice; the later row is ignored.`);
    seen.add(number);
    rows.push({ number, subject: subj.name, topic });
  });
  return { rows, errors };
}

/** Render a key back to the text used in the key grid ("A", "A;C", "2 to 4", "MTA"). */
export function keyToText(key: AnswerKey | null | undefined): string {
  if (!key) return "";
  switch (key.kind) {
    case "mta":
      return "MTA";
    case "mcq":
      return [key.answer, ...(key.alt ?? [])].join(";");
    case "msq":
      return [key.answers.join(";"), ...(key.alt ?? []).map((a) => a.join(";"))].join(" or ");
    case "nat":
      return [`${key.min} to ${key.max}`, ...(key.alt ?? []).map((r) => `${r.min} to ${r.max}`)].join(" or ");
  }
}
