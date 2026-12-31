"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  AlertTriangle,
  ChevronDown,
  FileX2,
  HardDrive,
  Info,
  Loader2,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import SettingsSection from "./SettingsSection";
import PasswordInput from "./PasswordInput";
import AdminButton from "@/app/components/admin/common/AdminButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";

type Status = "running" | "done" | "stopped" | "failed" | "deleting" | "deleted";

type Job = {
  id: string;
  status: Status;
  phase: "list" | "scan" | "done" | "delete";
  message?: string;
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
  busy?: boolean;
};

type HistoryEntry = {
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

type State = {
  autoDelete: boolean;
  graceHours: number;
  history: HistoryEntry[];
  job: Job | null;
};

const API = "/api/admin/settings/file-cleanup";
const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg|avif)$/i;

const formatBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (value: string | number) =>
  new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatDuration = (ms?: number | null) =>
  ms == null ? "" : ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms / 60_000)} min`;

const displayName = (name: string) => name.replace(/^\d{10,}-/, "");

const KIND_LABEL: Record<HistoryEntry["kind"], string> = {
  check: "Check",
  delete: "Delete",
  auto: "Automatic",
};

const STATUS_STYLE: Record<HistoryEntry["status"], { label: string; className: string }> = {
  completed: { label: "Completed", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  stopped: { label: "Safety stop", className: "bg-amber-50 text-amber-700 ring-amber-200" },
  skipped: { label: "Skipped", className: "bg-cream-background text-description-color ring-secondary/70" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 ring-red-200" },
};

const summary = (entry: HistoryEntry) => {
  if (entry.status === "skipped" || entry.status === "failed") return entry.message ?? "";
  if (entry.kind === "check") {
    return entry.status === "stopped"
      ? entry.message ?? ""
      : `${entry.unused ?? 0} unused (${formatBytes(entry.unusedBytes)}) · ${entry.inUse ?? 0} in use · ${entry.files ?? 0} files`;
  }
  const parts = [`${entry.deleted ?? 0} deleted`];
  if (entry.kind === "auto" && entry.files != null) parts.push(`${entry.files} files checked`);
  if (entry.failed) parts.push(`${entry.failed} could not be deleted`);
  if (entry.message && entry.kind === "auto") parts.push(entry.message);
  return parts.join(" · ");
};

const progressOf = (job: Job) => {
  if (job.phase === "list") return { value: 8, label: `Listing stored files… ${job.listed}` };
  if (job.phase === "scan") {
    const share = job.collectionsTotal ? job.collectionsDone / job.collectionsTotal : 0;
    return {
      value: 10 + Math.round(share * 88),
      label: `Checking content${job.currentCollection ? `: ${job.currentCollection}` : ""} (${job.collectionsDone}/${job.collectionsTotal}) · ${job.scannedDocs} records`,
    };
  }
  if (job.phase === "delete") {
    return {
      value: job.deleteTotal ? Math.round((job.deleteDone / job.deleteTotal) * 100) : 0,
      label: `Deleting ${job.deleteDone} of ${job.deleteTotal}`,
    };
  }
  return { value: 100, label: "" };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request(method: string, body?: unknown) {
  const res = await fetch(API, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

export default function FileCleanupSettings() {
  const [state, setState] = useState<State | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [toggling, setToggling] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [openEntry, setOpenEntry] = useState<string | null>(null);
  const driving = useRef(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const data: State = await request("GET");
      if (!mounted.current) return data;
      setState(data);
      setJob(data.job);
      return data;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load the file cleanup");
      return null;
    }
  }, []);

  const drive = useCallback(
    async (jobId: string) => {
      if (driving.current) return;
      driving.current = true;
      try {
        while (mounted.current) {
          const { job: next }: { job: Job } = await request("POST", { action: "step", jobId });
          if (!mounted.current) break;
          setJob(next);
          if (next.status !== "running" && next.status !== "deleting") {
            if (next.status === "done") toast.success(`Check finished: ${next.result?.unused.length ?? 0} unused files`);
            if (next.status === "deleted") {
              toast.success(
                `${next.deletedCount} file${next.deletedCount === 1 ? "" : "s"} deleted${next.failedCount ? `, ${next.failedCount} failed` : ""}`,
              );
            }
            if (next.status === "stopped") toast.warning(next.message ?? "The check stopped");
            if (next.status === "failed") toast.error(next.message ?? "The cleanup failed");
            break;
          }
          if (next.busy) await sleep(1500);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "The cleanup stopped");
      } finally {
        driving.current = false;
        if (mounted.current) load();
      }
    },
    [load],
  );

  useEffect(() => {
    mounted.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().then((data) => {
      const active = data?.job;
      if (active && (active.status === "running" || active.status === "deleting")) drive(active.id);
    });
    return () => {
      mounted.current = false;
    };
  }, [load, drive]);

  const toggle = async () => {
    if (!state) return;
    setToggling(true);
    try {
      const data = await request("PATCH", { autoDelete: !state.autoDelete });
      setState((prev) => (prev ? { ...prev, autoDelete: data.autoDelete } : prev));
      toast.success(data.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the setting");
    } finally {
      setToggling(false);
    }
  };

  const check = async () => {
    try {
      const { job: started }: { job: Job } = await request("POST", { action: "check" });
      setJob(started);
      drive(started.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The check could not start");
    }
  };

  const openConfirm = (open: boolean) => {
    setConfirmOpen(open);
    if (!open) {
      setPassword("");
      setPasswordError("");
      setPasswordVisible(false);
    }
  };

  const remove = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!job || confirming) return;
    if (!password) {
      setPasswordError("Enter the admin password");
      return;
    }
    setConfirming(true);
    try {
      const { job: started }: { job: Job } = await request("POST", {
        action: "delete",
        jobId: job.id,
        password,
      });
      openConfirm(false);
      setJob(started);
      drive(started.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Deleting could not start";
      if (message === "Password is incorrect") setPasswordError(message);
      else {
        openConfirm(false);
        toast.error(message);
      }
    } finally {
      setConfirming(false);
    }
  };

  const active = job?.status === "running" || job?.status === "deleting";
  const result = job?.result;
  const unused = result?.unused ?? [];
  const canDelete = job?.status === "done" && !!unused.length && !job.expired && !active;
  const progress = job && active ? progressOf(job) : null;

  return (
    <SettingsSection
      icon={HardDrive}
      title="Unused Files"
      description="Find and delete uploaded images and documents that no page, product, project or other content uses any more."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <AdminButton variant="outline" icon={Search} disabled={!state || active} onClick={check}>
            {job?.status === "running" ? "Checking" : "Check unused files"}
          </AdminButton>
          <AdminButton
            icon={Trash2}
            disabled={!canDelete}
            onClick={() => setConfirmOpen(true)}
            className="bg-red-600 hover:bg-red-700"
            title={job?.expired ? "This check is more than an hour old. Run a new check first." : undefined}
          >
            {job?.status === "deleting" ? "Deleting" : canDelete ? `Delete ${unused.length} unused` : "Delete unused"}
          </AdminButton>
        </div>
      }
    >
      <div className="flex items-start justify-between gap-6 rounded-xl border border-secondary/60 bg-cream-background/50 px-5 py-4">
        <div className="flex flex-col gap-1">
          <span id="auto-delete-label" className="text-[14px] font-medium text-primary">
            Delete unused files automatically
          </span>
          <p className="text-[13px] leading-relaxed text-description-color">
            When on, unused files are deleted once a week (Sunday, 6:00 AM UAE time). When off, the weekly run only
            records that it was skipped.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!state?.autoDelete}
          aria-labelledby="auto-delete-label"
          disabled={!state || toggling}
          onClick={toggle}
          className={cn(
            "relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            state?.autoDelete ? "bg-primary" : "bg-secondary",
          )}
        >
          <span
            className={cn(
              "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
              state?.autoDelete ? "translate-x-5.5" : "translate-x-0.5",
            )}
          />
        </button>
      </div>

      <div className="flex gap-3 rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3 text-[13px] leading-relaxed text-description-color">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p>
          A file counts as used while any content links to it, so an image used in two places is kept until both
          are removed. Files uploaded in the last {state?.graceHours ?? 48} hours are always kept. Deleted files
          cannot be restored.
        </p>
      </div>

      {progress && (
        <div className="flex flex-col gap-2 rounded-xl border border-secondary/60 px-4 py-3.5">
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-primary">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span className="truncate">{progress.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-description-color">{progress.value}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary/50">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${progress.value}%` }}
            />
          </div>
          <p className="text-[12px] text-description-color">
            Runs in short steps. If this page is closed, it continues from where it stopped when Settings is opened
            again.
          </p>
        </div>
      )}

      {job && !active && (job.status === "stopped" || job.status === "failed") && job.message && (
        <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {job.message}
        </div>
      )}

      {result && job?.status !== "deleted" && job?.status !== "stopped" && (
        <div className="flex flex-col gap-3 rounded-xl border border-secondary/60 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-description-color">
              <span>
                <b className="text-primary">{result.files}</b> stored files
              </span>
              <span>
                <b className="text-primary">{result.inUse}</b> in use
              </span>
              <span>
                <b className="text-primary">{result.recent}</b> new (kept)
              </span>
              <span>
                <b className="text-primary">{unused.length}</b> unused ({formatBytes(result.unusedBytes)})
              </span>
            </div>
            <span className="text-[12px] text-description-color">
              Checked {formatDate(result.checkedAt)} · {formatDuration(result.durationMs)}
            </span>
          </div>
          {job?.expired && (
            <p className="flex items-center gap-1.5 text-[12.5px] text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" /> More than an hour old. Run a new check before deleting.
            </p>
          )}
          {unused.length ? (
            <ul className="max-h-[320px] overflow-y-auto rounded-lg border border-secondary/50 text-[12.5px]">
              {unused.map((file) => (
                <li
                  key={file.name}
                  className="flex items-center gap-3 border-b border-secondary/40 px-3 py-2 last:border-0"
                >
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-secondary/50 bg-white text-description-color">
                    {IMAGE_RE.test(file.name) && file.url ? (
                      <Image src={file.url} alt="" fill unoptimized sizes="36px" className="object-contain" />
                    ) : (
                      <FileX2 className="h-4 w-4" />
                    )}
                  </span>
                  <a
                    href={file.url || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 truncate font-mono text-primary hover:underline"
                    title={file.name}
                  >
                    {displayName(file.name)}
                  </a>
                  <span className="shrink-0 text-description-color">
                    {formatBytes(file.size)} · {formatDate(file.lastModified)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-emerald-700">No unused files. Nothing to delete.</p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-[14px] font-medium text-primary">History</span>
        {state?.history.length ? (
          <ul className="divide-y divide-secondary/50 rounded-xl border border-secondary/60">
            {state.history.map((entry) => {
              const style = STATUS_STYLE[entry.status] ?? STATUS_STYLE.completed;
              const open = openEntry === entry.id;
              const hasNames = !!entry.names?.length;
              return (
                <li key={entry.id} className="text-[13px]">
                  <button
                    type="button"
                    disabled={!hasNames}
                    onClick={() => setOpenEntry(open ? null : entry.id)}
                    className="flex w-full cursor-pointer flex-col gap-1.5 px-4 py-3 text-left disabled:cursor-default sm:flex-row sm:items-center sm:gap-4"
                  >
                    <span
                      className={cn(
                        "w-fit shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium ring-1 ring-inset",
                        style.className,
                      )}
                    >
                      {style.label}
                    </span>
                    <span className="w-[84px] shrink-0 font-medium text-primary">{KIND_LABEL[entry.kind]}</span>
                    <span className="shrink-0 text-description-color">
                      {formatDate(entry.at)}
                      {entry.durationMs != null ? ` · ${formatDuration(entry.durationMs)}` : ""}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-description-color sm:text-right">
                      {summary(entry)}
                    </span>
                    {hasNames && (
                      <ChevronDown
                        className={cn("h-4 w-4 shrink-0 text-description-color transition-transform", open && "rotate-180")}
                      />
                    )}
                  </button>
                  {open && hasNames && (
                    <ul className="mx-4 mb-3 max-h-48 overflow-y-auto rounded-lg bg-cream-background/60 px-3 py-2 font-mono text-[12px] text-description-color">
                      {entry.names!.map((name) => (
                        <li key={name} className="truncate py-0.5" title={name}>
                          {displayName(name)}
                        </li>
                      ))}
                      {(entry.kind === "check" ? entry.unused : entry.deleted) &&
                      (entry.kind === "check" ? entry.unused! : entry.deleted!) > entry.names!.length ? (
                        <li className="py-0.5">
                          and {(entry.kind === "check" ? entry.unused! : entry.deleted!) - entry.names!.length} more
                        </li>
                      ) : null}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-description-color">{state ? "No checks yet." : "Loading…"}</p>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={(open) => !confirming && openConfirm(open)}>
        <DialogContent className="max-w-[420px] gap-0 overflow-hidden rounded-2xl p-0">
          <form onSubmit={remove} noValidate>
            <div className="flex flex-col items-center px-7 pb-6 pt-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600 ring-8 ring-red-50/50">
                <Trash2 className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <DialogTitle className="mt-5 text-[19px]">
                Delete {unused.length} unused file{unused.length === 1 ? "" : "s"}?
              </DialogTitle>
              <DialogDescription className="mt-2.5 max-w-[34ch] leading-relaxed">
                {formatBytes(result?.unusedBytes)} will be removed from storage. This cannot be undone.
              </DialogDescription>
              <div className="mt-6 flex w-full flex-col gap-2 text-left">
                <label htmlFor="cleanup-password" className="text-[13px] font-medium text-description-color">
                  Admin password
                </label>
                <PasswordInput
                  id="cleanup-password"
                  autoFocus
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  visible={passwordVisible}
                  onToggle={() => setPasswordVisible((v) => !v)}
                  invalid={!!passwordError}
                  disabled={confirming}
                />
                {passwordError && (
                  <p role="alert" className="text-[12.5px] text-red-600">
                    {passwordError}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-secondary/50 bg-cream-background/50 px-6 py-4">
              <button
                type="button"
                onClick={() => openConfirm(false)}
                disabled={confirming}
                className="h-11 cursor-pointer rounded-full border border-secondary/70 bg-white text-sm font-medium text-primary transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirming || !password}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-red-600 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirming && <Loader2 className="h-4 w-4 animate-spin" />}
                {confirming ? "Checking…" : "Delete files"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </SettingsSection>
  );
}
