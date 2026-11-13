import Dexie, { type Table } from "dexie";

/** Everything here stays on this device. Nothing in these tables is ever sent to the server. */
export interface PdfRec {
  paperId: string;
  sha256: string;
  name: string;
  size: number;
  pageCount: number;
  blob: Blob;
  linkedAt: number;
}
export interface CropRec {
  key: string;
  paperId: string;
  blob: Blob;
  width: number;
  height: number;
  createdAt: number;
}

class LocalDB extends Dexie {
  pdfs!: Table<PdfRec, string>;
  crops!: Table<CropRec, string>;
  constructor() {
    super("gate-local");
    this.version(1).stores({ pdfs: "paperId", crops: "key, paperId" });
  }
}

let db: LocalDB | null = null;
export function localDb(): LocalDB {
  return (db ??= new LocalDB());
}

export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    /* ignore */
  }
  return false;
}

export async function linkedPapers(): Promise<Map<string, PdfRec>> {
  const all = await localDb().pdfs.toArray();
  return new Map(all.map((r) => [r.paperId, r]));
}

export async function clearCropsFor(paperId: string): Promise<void> {
  await localDb().crops.where("paperId").equals(paperId).delete();
}
