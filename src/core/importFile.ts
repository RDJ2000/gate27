import { z } from "zod";

/**
 * The file written by `npm run extract` and read by the in-app importer.
 * It holds metadata only (regions, keys, tags, hash). Question text and images are never in it.
 */
export const KeySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mcq"), answer: z.string().regex(/^[A-D]$/), alt: z.array(z.string().regex(/^[A-D]$/)).max(3).optional() }),
  z.object({
    kind: z.literal("msq"),
    answers: z.array(z.string().regex(/^[A-D]$/)).min(1).max(4),
    alt: z.array(z.array(z.string().regex(/^[A-D]$/)).min(1).max(4)).max(6).optional(),
  }),
  z.object({
    kind: z.literal("nat"),
    min: z.number().finite(),
    max: z.number().finite(),
    alt: z.array(z.object({ min: z.number().finite(), max: z.number().finite() })).max(6).optional(),
  }),
  z.object({ kind: z.literal("mta") }),
]);

const Region = z.object({ page: z.number().int().min(1).max(500), x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().gt(0).max(1), h: z.number().gt(0).max(1) });

export const ImportQuestion = z.object({
  number: z.number().int().min(1).max(200),
  label: z.string().max(12).optional(),
  section: z.enum(["GA", "CS"]),
  marks: z.number().int().min(1).max(4),
  type: z.enum(["MCQ", "MSQ", "NAT"]),
  regions: z.array(Region).max(6),
  key: KeySchema.nullable(),
  subject: z.string().max(60).nullable(),
  topic: z.string().max(80).nullable(),
  tagConfidence: z.number().min(0).max(1).optional(),
});

export const ImportFile = z.object({
  version: z.literal(1),
  paperId: z.string().min(1).max(40),
  format: z.enum(["ga-cs", "q65"]),
  filename: z.string().min(1).max(200),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  pageCount: z.number().int().min(1).max(500),
  questions: z.array(ImportQuestion).min(1).max(200),
  issues: z.array(z.string().max(300)).max(200).optional(),
});

export type ImportFileT = z.infer<typeof ImportFile>;
export type ImportQuestionT = z.infer<typeof ImportQuestion>;
