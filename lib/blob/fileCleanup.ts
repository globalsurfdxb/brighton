import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import FileCleanup from "@/app/models/FileCleanup";
import {
  deleteFromBlob,
  getBlobNameFromUrl,
  listBlobPage,
} from "@/lib/azureBlob";
import { collectBlobUrls } from "./collectBlobUrls";
import { DEFAULT_SKIP_COLLECTIONS } from "./sweepOrphanBlobs";

const STEP_BUDGET_MS = 8_000;
const STEP_LOCK_MS = 60_000;
const STALE_JOB_MS = 3 * 60_000;
const CHECK_VALID_MS = 60 * 60_000;
const SCAN_BATCH = 200;
const DELETE_BATCH = 10;
const HISTORY_SIZE = 10;
const HISTORY_NAMES = 100;

export const graceHours = () => {
  const n = Number(process.env.BLOB_GC_GRACE_HOURS);
  return Number.isFinite(n) && n >= 0 ? n : 48;
};

type BlobInfo = { n: string; s: number; t: number };

export type CleanupStatus =
  | "running"
  | "done"
  | "stopped"
  | "failed"
  | "deleting"
  | "deleted";

type Job = {
  id: string;
  status: CleanupStatus;
  phase: "list" | "scan" | "done" | "delete";
  startedAt: number;
  updatedAt: number;
  lockUntil: number;
  message?: string;
  listToken?: string | null;
  blobs: BlobInfo[];
  collections: string[];
  collectionIndex: number;
  lastId?: unknown | null;
  scannedDocs: number;
  referenced: string[];
  result?: {
    checkedAt: number;
    durationMs: number;
    files: number;
    inUse: number;
    recent: number;
    unused: BlobInfo[];
    unusedBytes: number;
  };
  deleteStartedAt?: number;
  deleteIndex?: number;
  deleted?: string[];
  failed?: string[];
};

export type HistoryEntry = {
  id: string;
  at: string;
  kind: "check" | "delete" | "auto";
  status: "completed" | "stopped" | "skipped" | "failed";
  message?: string;
  durationMs?: number;
  files?: number;
  inUse?: number;
  recent?: number;
  unused?: number;
  unusedBytes?: number;
  deleted?: number;
  failed?: number;
  names?: string[];
};

export type PublicJob = {
  id: string;
  status: CleanupStatus;
  phase: Job["phase"];
  message?: string;
  startedAt: number;
  updatedAt: number;
  listed: number;
  collectionsDone: number;
  collectionsTotal: number;
  currentCollection?: string;
  scannedDocs: number;
  deleteDone: number;
  deleteTotal: number;
  deletedCount: number;
  failedCount: number;
  result?: {
    checkedAt: number;
    durationMs: number;
    files: number;
    inUse: number;
    recent: number;
    unusedBytes: number;
    unused: { name: string; size: number; lastModified: number; url: string }[];
  };
  expired: boolean;
};

export class CleanupError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = { autoDelete?: boolean; history?: HistoryEntry[]; job?: Job | null } & Record<string, any>;

async function loadDoc(): Promise<Doc> {
  await connectDB();
  return ((await FileCleanup.findOne({}).lean()) as Doc | null) ?? {};
}

async function saveJob(job: Job) {
  await FileCleanup.updateOne({}, { $set: { job } }, { upsert: true });
}

export async function recordHistory(entry: Omit<HistoryEntry, "id" | "at"> & { at?: string }) {
  try {
    await connectDB();
    await FileCleanup.updateOne(
      {},
      {
        $push: {
          history: {
            $each: [{ id: randomUUID(), at: new Date().toISOString(), ...entry }],
            $slice: -HISTORY_SIZE,
          },
        },
      },
      { upsert: true },
    );
  } catch (error) {
    console.error("File cleanup: could not save history", error);
  }
}

export async function isAutoDeleteOn(): Promise<boolean> {
  const doc = await loadDoc();
  return typeof doc.autoDelete === "boolean"
    ? doc.autoDelete
    : process.env.BLOB_GC_ENABLED === "true";
}

export async function setAutoDelete(enabled: boolean) {
  await connectDB();
  await FileCleanup.updateOne({}, { $set: { autoDelete: enabled } }, { upsert: true });
}

const blobUrl = (name: string) => {
  const account = process.env.AZURE_STORAGE_CONNECTION_STRING?.match(/AccountName=([^;]+)/)?.[1];
  const container = process.env.AZURE_STORAGE_CONTAINER_NAME || "uploads";
  return account
    ? `https://${account}.blob.core.windows.net/${container}/${encodeURIComponent(name)}`
    : "";
};

function toPublic(job: Job): PublicJob {
  const unused = job.result?.unused ?? [];
  return {
    id: job.id,
    status: job.status,
    phase: job.phase,
    message: job.message,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    listed: job.blobs.length || job.result?.files || 0,
    collectionsDone: Math.min(job.collectionIndex, job.collections.length),
    collectionsTotal: job.collections.length,
    currentCollection: job.collections[job.collectionIndex],
    scannedDocs: job.scannedDocs,
    deleteDone: job.deleteIndex ?? 0,
    deleteTotal: job.status === "deleting" || job.status === "deleted" ? unused.length : 0,
    deletedCount: job.deleted?.length ?? 0,
    failedCount: job.failed?.length ?? 0,
    result: job.result && {
      checkedAt: job.result.checkedAt,
      durationMs: job.result.durationMs,
      files: job.result.files,
      inUse: job.result.inUse,
      recent: job.result.recent,
      unusedBytes: job.result.unusedBytes,
      unused: unused.map((b) => ({ name: b.n, size: b.s, lastModified: b.t, url: blobUrl(b.n) })),
    },
    expired:
      job.status === "done" &&
      !!job.result &&
      Date.now() - job.result.checkedAt > CHECK_VALID_MS,
  };
}

export async function getCleanupState() {
  const doc = await loadDoc();
  return {
    autoDelete:
      typeof doc.autoDelete === "boolean"
        ? doc.autoDelete
        : process.env.BLOB_GC_ENABLED === "true",
    graceHours: graceHours(),
    history: [...(doc.history ?? [])].reverse(),
    job: doc.job ? toPublic(doc.job) : null,
  };
}

const isActive = (job?: Job | null) =>
  !!job &&
  (job.status === "running" || job.status === "deleting") &&
  Date.now() - job.updatedAt < STALE_JOB_MS;

export async function startCheck(): Promise<PublicJob> {
  const doc = await loadDoc();
  if (isActive(doc.job)) {
    throw new CleanupError("A check or delete is already in progress", 409);
  }
  const now = Date.now();
  const job: Job = {
    id: randomUUID(),
    status: "running",
    phase: "list",
    startedAt: now,
    updatedAt: now,
    lockUntil: 0,
    blobs: [],
    collections: [],
    collectionIndex: 0,
    scannedDocs: 0,
    referenced: [],
  };
  await saveJob(job);
  return toPublic(job);
}

export async function startDelete(jobId: string): Promise<PublicJob> {
  const doc = await loadDoc();
  const job = doc.job;
  if (!job || job.id !== jobId) throw new CleanupError("Run a new check first", 409);
  if (job.status !== "done" || !job.result) throw new CleanupError("The check has not finished", 409);
  if (!job.result.unused.length) throw new CleanupError("There are no unused files to delete");
  if (Date.now() - job.result.checkedAt > CHECK_VALID_MS) {
    throw new CleanupError("This check is more than an hour old. Run a new check first.", 409);
  }
  const now = Date.now();
  const next: Job = {
    ...job,
    status: "deleting",
    phase: "delete",
    updatedAt: now,
    lockUntil: 0,
    deleteStartedAt: now,
    deleteIndex: 0,
    deleted: [],
    failed: [],
  };
  await saveJob(next);
  return toPublic(next);
}

async function claim(jobId: string): Promise<Job | null> {
  await connectDB();
  const now = Date.now();
  const doc = (await FileCleanup.findOneAndUpdate(
    {
      "job.id": jobId,
      "job.status": { $in: ["running", "deleting"] },
      $or: [{ "job.lockUntil": { $lt: now } }, { "job.lockUntil": { $exists: false } }],
    },
    { $set: { "job.lockUntil": now + STEP_LOCK_MS } },
    { returnDocument: "after" },
  ).lean()) as Doc | null;
  return doc?.job ?? null;
}

async function listStep(job: Job, deadline: number) {
  while (Date.now() < deadline) {
    const page = await listBlobPage(job.listToken ?? undefined);
    for (const b of page.items) {
      job.blobs.push({ n: b.name, s: b.size, t: b.lastModified.getTime() });
    }
    job.listToken = page.next ?? null;
    if (!page.next) {
      const db = mongoose.connection.db;
      if (!db) throw new Error("Database is not connected");
      const names = await db.listCollections({}, { nameOnly: true }).toArray();
      job.collections = names
        .map((c) => c.name)
        .filter((n) => !DEFAULT_SKIP_COLLECTIONS.has(n) && !n.startsWith("system."))
        .sort();
      job.collectionIndex = 0;
      job.lastId = null;
      job.phase = "scan";
      return;
    }
  }
}

async function scanStep(job: Job, deadline: number) {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected");
  const referenced = new Set(job.referenced);
  while (Date.now() < deadline && job.collectionIndex < job.collections.length) {
    const collection = db.collection(job.collections[job.collectionIndex]);
    const filter = job.lastId == null ? {} : { _id: { $gt: job.lastId } };
    const docs = await collection
      .find(filter as Record<string, unknown>)
      .sort({ _id: 1 })
      .limit(SCAN_BATCH)
      .toArray();
    const urls = new Set<string>();
    for (const d of docs) collectBlobUrls(d, urls);
    for (const url of urls) {
      try {
        referenced.add(getBlobNameFromUrl(url));
      } catch {}
    }
    job.scannedDocs += docs.length;
    if (docs.length < SCAN_BATCH) {
      job.collectionIndex += 1;
      job.lastId = null;
    } else {
      job.lastId = docs[docs.length - 1]._id;
    }
  }
  job.referenced = [...referenced];
  if (job.collectionIndex >= job.collections.length) await finishCheck(job);
}

async function finishCheck(job: Job) {
  const referenced = new Set(job.referenced);
  const cutoff = Date.now() - graceHours() * 3_600_000;
  let inUse = 0;
  let recent = 0;
  const unused: BlobInfo[] = [];
  for (const b of job.blobs) {
    if (referenced.has(b.n)) inUse++;
    else if (b.t >= cutoff) recent++;
    else unused.push(b);
  }
  unused.sort((a, b) => a.t - b.t);
  const now = Date.now();
  job.result = {
    checkedAt: now,
    durationMs: now - job.startedAt,
    files: job.blobs.length,
    inUse,
    recent,
    unused,
    unusedBytes: unused.reduce((sum, b) => sum + b.s, 0),
  };
  if (job.blobs.length && inUse === 0) {
    job.status = "stopped";
    job.message =
      "Safety stop: no stored file is linked from the website content, so nothing can be deleted.";
    job.result.unused = [];
  } else {
    job.status = "done";
  }
  job.phase = "done";
  job.blobs = [];
  job.referenced = [];
  await recordHistory({
    kind: "check",
    status: job.status === "stopped" ? "stopped" : "completed",
    message: job.message,
    durationMs: job.result.durationMs,
    files: job.result.files,
    inUse,
    recent,
    unused: unused.length,
    unusedBytes: job.result.unusedBytes,
    names: unused.slice(0, HISTORY_NAMES).map((b) => b.n),
  });
}

async function deleteStep(job: Job, deadline: number) {
  const unused = job.result?.unused ?? [];
  job.deleted ??= [];
  job.failed ??= [];
  job.deleteIndex ??= 0;
  while (Date.now() < deadline && job.deleteIndex < unused.length) {
    const batch = unused.slice(job.deleteIndex, job.deleteIndex + DELETE_BATCH);
    const results = await Promise.allSettled(batch.map((b) => deleteFromBlob(b.n)));
    results.forEach((r, i) => {
      if (r.status === "fulfilled") job.deleted!.push(batch[i].n);
      else {
        job.failed!.push(batch[i].n);
        console.error("File cleanup: could not delete", batch[i].n, r.reason);
      }
    });
    job.deleteIndex += batch.length;
  }
  if (job.deleteIndex >= unused.length) {
    job.status = "deleted";
    job.phase = "done";
    await recordHistory({
      kind: "delete",
      status: "completed",
      durationMs: Date.now() - (job.deleteStartedAt ?? Date.now()),
      deleted: job.deleted.length,
      failed: job.failed.length,
      unusedBytes: unused
        .filter((b) => job.deleted!.includes(b.n))
        .reduce((sum, b) => sum + b.s, 0),
      names: job.deleted.slice(0, HISTORY_NAMES),
      message: job.failed.length ? `${job.failed.length} could not be deleted` : undefined,
    });
  }
}

export async function advanceJob(
  jobId: string,
  budgetMs = STEP_BUDGET_MS,
): Promise<PublicJob & { busy?: boolean }> {
  const job = await claim(jobId);
  if (!job) {
    const doc = await loadDoc();
    if (!doc.job || doc.job.id !== jobId) throw new CleanupError("This check no longer exists", 404);
    return { ...toPublic(doc.job), busy: isActive(doc.job) };
  }
  const deadline = Date.now() + budgetMs;
  try {
    if (job.phase === "list") await listStep(job, deadline);
    if (job.phase === "scan" && Date.now() < deadline) await scanStep(job, deadline);
    if (job.phase === "delete") await deleteStep(job, deadline);
  } catch (error) {
    console.error("File cleanup step failed", error);
    const deleting = job.phase === "delete";
    job.status = "failed";
    job.message = deleting ? "Deleting stopped because of an error" : "The check stopped because of an error";
    await recordHistory({
      kind: deleting ? "delete" : "check",
      status: "failed",
      message: job.message,
      deleted: deleting ? job.deleted?.length : undefined,
      names: deleting ? job.deleted?.slice(0, HISTORY_NAMES) : undefined,
    });
  }
  job.updatedAt = Date.now();
  job.lockUntil = 0;
  await saveJob(job);
  return toPublic(job);
}
