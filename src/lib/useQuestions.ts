"use client";

import { useCallback, useEffect, useState } from "react";
import type { AnswerKey } from "@/core/keyparse";
import type { PaperFormat, QType, Section } from "@/core/papers";
import type { Region } from "@/core/regions";

export interface PaperInfo {
  _id: string;
  kind: "official" | "custom";
  title: string;
  format: PaperFormat;
  sha256: string | null;
}
export interface QuestionRow {
  _id: string;
  number: number;
  label?: string;
  section: Section;
  marks: number;
  type: QType;
  regions: Region[];
  key: AnswerKey | null;
  subject: string | null;
  topic: string | null;
  tagSource?: "auto" | "manual";
  tagConfidence?: number;
  inSyllabus2027?: boolean;
}

/** Loads a paper and its questions from the server. */
export function useQuestions(paperId: string) {
  const [paper, setPaper] = useState<PaperInfo | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const [pr, qr] = await Promise.all([fetch("/api/papers"), fetch(`/api/papers/${encodeURIComponent(paperId)}/questions`)]);
      if (!pr.ok || !qr.ok) throw new Error("Could not load from the server");
      const p = ((await pr.json()).papers as PaperInfo[]).find((x) => x._id === paperId);
      if (!p) throw new Error("Unknown paper");
      setPaper(p);
      setQuestions((await qr.json()).questions as QuestionRow[]);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { paper, questions, setQuestions, error, loading, reload };
}
