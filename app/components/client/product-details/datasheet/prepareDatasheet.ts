"use client";

import { buildDatasheetData, type SelectedOption } from "./buildDatasheetData";
import type { DatasheetData } from "./types";
import type { DatasheetText } from "./datasheetContent";
import { datasheetLumens, wattsOf, type LumenTable } from "@/lib/utils/lumens";
import { slugify } from "@/lib/utils/slugify";

export type DatasheetSource = {
  product: { name: string; category: string; description: string };
  selectedOptions: SelectedOption[];
  productCode: string;
  summary: string;
  datasheetImage?: string;
  photometricImages?: string[];
  installationGuideLink?: string;
  icons?: { common: string[]; specific: string[] };
  lumens?: LumenTable | null;
  hidden?: string[];
  text?: Partial<DatasheetText> | null;
  variants?: { wattage?: number | null; dimensions?: string }[];
  technicalSpecs?: { key: string; value: string }[];
};

export function proxiedImageUrl(url: string): string {
  return url ? `/api/proxy-image?url=${encodeURIComponent(url)}` : url;
}

export function rasterizeIcon(url: string, size = 128): Promise<string> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const w = img.naturalWidth || size;
      const h = img.naturalHeight || size;
      const scale = Math.min(size / w, size / h);
      const dw = w * scale;
      const dh = h * scale;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(url);
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

export function rasterizeImage(
  url: string,
  max = 900,
): Promise<{ src: string; aspect: number } | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) return resolve(null);
      const scale = Math.min(1, max / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({ src: canvas.toDataURL("image/png"), aspect: w / h });
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function datasheetIcons(
  source: DatasheetSource,
): { src: string; group: string }[] {
  const hidden = source.hidden ?? [];
  const group = (name: string, list: string[] | undefined) =>
    hidden.includes(name)
      ? []
      : (list ?? []).filter(Boolean).map((src) => ({ src, group: name }));
  return [
    ...group("Common icons", source.icons?.common),
    ...group("Specific icons", source.icons?.specific),
  ];
}

export function datasheetLumenFor(source: DatasheetSource): string | undefined {
  const selections = Object.fromEntries(
    source.selectedOptions.map((s) => [s.attribute.id, s.option.id]),
  );
  const wattage = source.selectedOptions.find(
    (s) => slugify(s.attribute.label) === "wattage",
  )?.option;
  return datasheetLumens(source.lumens, selections, wattsOf(wattage));
}

export function datasheetPreviewData(source: DatasheetSource): DatasheetData {
  return buildDatasheetData({
    product: source.product,
    selectedOptions: source.selectedOptions,
    productCode: source.productCode,
    summary: source.summary,
    lumen: datasheetLumenFor(source),
    hidden: source.hidden,
    text: source.text,
    variants: source.variants,
    technicalSpecs: source.technicalSpecs,
  });
}

export async function prepareDatasheetData(
  source: DatasheetSource,
  options: { markers?: boolean } = {},
): Promise<DatasheetData> {
  const QRCode = await import("qrcode");
  const guide = source.installationGuideLink;
  const icons = datasheetIcons(source);
  const photometrics = (
    await Promise.all(
      (source.photometricImages ?? [])
        .filter(Boolean)
        .map((url) => rasterizeImage(proxiedImageUrl(url))),
    )
  ).filter((p): p is { src: string; aspect: number } => !!p);
  return buildDatasheetData({
    product: source.product,
    selectedOptions: source.selectedOptions,
    productCode: source.productCode,
    summary: source.summary,
    lumen: datasheetLumenFor(source),
    hidden: source.hidden,
    text: source.text,
    variants: source.variants,
    technicalSpecs: source.technicalSpecs,
    datasheetImage: source.datasheetImage
      ? proxiedImageUrl(source.datasheetImage)
      : undefined,
    photometrics,
    installationGuideLink: guide,
    qrCodeImage: guide
      ? await QRCode.toDataURL(guide, { margin: 1, width: 300 })
      : undefined,
    icons: await Promise.all(
      icons.map((icon) => rasterizeIcon(proxiedImageUrl(icon.src))),
    ),
    iconGroups: icons.map((icon) => icon.group),
    markers: options.markers,
  });
}
