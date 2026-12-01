"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiExternalLinkLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLoader4Line,
} from "react-icons/ri";
import type { DatasheetSource } from "@/app/components/client/product-details/datasheet/prepareDatasheet";
import { MARKER_PREFIX } from "@/app/components/client/product-details/datasheet/markers";

type MarkerPoint = { id: string; x: number; y: number };
type Rendered = { image: Blob; markers: MarkerPoint[]; width: number; height: number };

const DEBOUNCE_MS = 400;
const RENDER_WIDTH = 2400;
const ZOOM = 2.5;
const VIEW_W = 0.5;
const VIEW_H = 0.32;
const VIEW_MARGIN = 12;

async function pdfToImage(blob: Blob): Promise<Rendered> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({
      scale: RENDER_WIDTH / page.getViewport({ scale: 1 }).width,
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!image) throw new Error("Could not draw datasheet preview");
    const text = await page.getTextContent();
    const markers: MarkerPoint[] = [];
    for (const item of text.items) {
      if (!("str" in item)) continue;
      const at = item.str.indexOf(MARKER_PREFIX);
      if (at === -1) continue;
      const token = item.str.slice(at + MARKER_PREFIX.length).split(/\s/)[0];
      let id: string;
      try {
        id = decodeURIComponent(token);
      } catch {
        continue;
      }
      const [x, y] = viewport.convertToViewportPoint(
        item.transform[4],
        item.transform[5],
      );
      markers.push({ id, x, y: y - 2 * viewport.scale });
    }
    return { image, markers, width: canvas.width, height: canvas.height };
  } finally {
    await task.destroy();
  }
}

function markerAt(
  markers: MarkerPoint[],
  x: number,
  y: number,
  height: number,
): string | null {
  const tol = height * 0.004;
  let best: MarkerPoint | null = null;
  for (const m of markers) {
    if (m.x > x + tol || m.y > y + tol) continue;
    if (!best || m.y > best.y + tol || (Math.abs(m.y - best.y) <= tol && m.x > best.x)) {
      best = m;
    }
  }
  if (!best || y - best.y > height * 0.12) return null;
  return best.id;
}

export function DatasheetPreview({
  source,
  className = "w-full aspect-[210/297]",
  onPick,
}: {
  source: DatasheetSource;
  className?: string;
  onPick?: (id: string) => void;
}) {
  const key = useMemo(() => JSON.stringify(source), [source]);
  const [preview, setPreview] = useState<{
    image: string;
    pdf: string;
    markers: MarkerPoint[];
    width: number;
    height: number;
  } | null>(null);
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const run = useRef(0);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const id = ++run.current;
    const timer = setTimeout(async () => {
      setState("working");
      try {
        const [{ prepareDatasheetData }, { renderDatasheetBlob }] =
          await Promise.all([
            import("@/app/components/client/product-details/datasheet/prepareDatasheet"),
            import("@/app/components/client/product-details/datasheet/generateDatasheet"),
          ]);
        const data = await prepareDatasheetData(JSON.parse(key), { markers: true });
        const pdfBlob = await renderDatasheetBlob(data);
        const rendered = await pdfToImage(pdfBlob);
        if (id !== run.current) return;
        urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
        const cleanPdf = await renderDatasheetBlob({ ...data, markers: false });
        if (id !== run.current) return;
        const next = {
          image: URL.createObjectURL(rendered.image),
          pdf: URL.createObjectURL(cleanPdf),
          markers: rendered.markers,
          width: rendered.width,
          height: rendered.height,
        };
        urlsRef.current = [next.image, next.pdf];
        setPreview(next);
        setState("idle");
      } catch (error) {
        console.error("Datasheet preview failed", error);
        if (id === run.current) setState("error");
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [key]);

  useEffect(
    () => () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  const onMove = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setLens({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    });
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-lg border border-secondary/60 bg-white ${className}`}
    >
      {preview ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview.image}
            alt="Datasheet preview"
            draggable={false}
            onMouseMove={onMove}
            onMouseLeave={() => setLens(null)}
            onClick={(e) => {
              if (!onPick) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const id = markerAt(
                preview.markers,
                ((e.clientX - rect.left) / rect.width) * preview.width,
                ((e.clientY - rect.top) / rect.height) * preview.height,
                preview.height,
              );
              if (id) onPick(id);
            }}
            className={`absolute inset-0 h-full w-full select-none object-contain ${onPick ? "cursor-pointer" : "cursor-zoom-in"}`}
          />
          {lens &&
            (() => {
              const vw = lens.w * VIEW_W;
              const vh = lens.h * VIEW_H;
              const boxW = vw / ZOOM;
              const boxH = vh / ZOOM;
              const bx = Math.min(Math.max(lens.x - boxW / 2, 0), lens.w - boxW);
              const by = Math.min(Math.max(lens.y - boxH / 2, 0), lens.h - boxH);
              const inTopRight =
                lens.x > lens.w - vw - VIEW_MARGIN * 2 &&
                lens.y < vh + VIEW_MARGIN * 2;
              return (
                <>
                  <div
                    aria-hidden
                    className="pointer-events-none absolute rounded-sm border border-primary/70 bg-primary/5"
                    style={{ left: bx, top: by, width: boxW, height: boxH }}
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute overflow-hidden rounded-lg border border-secondary bg-white shadow-[0_12px_36px_-8px_rgba(0,0,0,0.35)]"
                    style={{
                      width: vw,
                      height: vh,
                      top: VIEW_MARGIN,
                      ...(inTopRight
                        ? { left: VIEW_MARGIN }
                        : { right: VIEW_MARGIN }),
                      backgroundImage: `url(${preview.image})`,
                      backgroundRepeat: "no-repeat",
                      backgroundSize: `${lens.w * ZOOM}px ${lens.h * ZOOM}px`,
                      backgroundPosition: `${-bx * ZOOM}px ${-by * ZOOM}px`,
                    }}
                  />
                </>
              );
            })()}
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-description-color">
          {state === "error" ? "Preview failed" : "Rendering preview…"}
        </div>
      )}
      <div className="absolute bottom-2 right-2 flex items-center gap-2 rounded-full bg-white/90 px-2 py-1 text-xs text-description-color shadow-sm">
        {state === "working" && (
          <span className="flex items-center gap-1">
            <RiLoader4Line className="animate-spin" size={14} />
            Updating…
          </span>
        )}
        {state === "error" && <span className="text-red-500">Preview failed</span>}
        {preview && (
          <a
            href={preview.pdf}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-full px-1.5 py-0.5 hover:bg-secondary/20"
            title="Open PDF in a new tab"
          >
            <RiExternalLinkLine size={14} />
            PDF
          </a>
        )}
      </div>
    </div>
  );
}

export type DatasheetRow = {
  label: string;
  value: string;
  muted?: boolean;
  hideKey?: string;
};

export function DatasheetDataList({
  rows,
  hidden,
  onToggle,
  focusKey,
}: {
  rows: DatasheetRow[];
  hidden: string[];
  onToggle: (key: string) => void;
  focusKey?: string | null;
}) {
  return (
    <dl className="divide-y divide-secondary/40 rounded-lg border border-secondary/60 text-sm">
      {rows.map((row, i) => {
        const off = !!row.hideKey && hidden.includes(row.hideKey);
        const key = row.hideKey ?? row.label;
        const focused = focusKey === key;
        return (
          <div
            key={`${row.label}-${i}`}
            data-ds-key={key}
            className={`grid scroll-my-24 grid-cols-[150px_1fr_auto] items-center gap-3 px-3 py-1.5 transition-[background-color,box-shadow] duration-300 ${
              focused
                ? "relative z-10 bg-amber-50 shadow-[inset_3px_0_0_#f59e0b,0_0_0_2px_rgba(245,158,11,0.35)]"
                : off
                  ? "bg-secondary/10"
                  : ""
            }`}
          >
            <dt className={`text-description-color ${off ? "line-through opacity-60" : ""}`}>
              {row.label}
            </dt>
            <dd
              className={`${row.muted ? "text-description-color italic" : ""} ${off ? "line-through opacity-50" : ""}`}
            >
              {row.value || "—"}
            </dd>
            {row.hideKey ? (
              <button
                type="button"
                onClick={() => onToggle(row.hideKey!)}
                title={off ? "Hidden from the datasheet — click to show" : "Shown on the datasheet — click to hide"}
                aria-label={off ? `Show ${row.label} on the datasheet` : `Hide ${row.label} from the datasheet`}
                aria-pressed={!off}
                className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-secondary/20 cursor-pointer"
              >
                {off ? (
                  <RiEyeOffLine className="text-gray-500" size={16} />
                ) : (
                  <RiEyeLine className="text-green-600" size={16} />
                )}
              </button>
            ) : (
              <span className="w-7" />
            )}
          </div>
        );
      })}
    </dl>
  );
}
