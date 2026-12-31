/**
 * Resolves the live configurator state into a `DatasheetData` payload.
 *
 * This is the only place that knows how a selection maps to a printed value.
 * It is a pure function of its inputs (no DOM, no globals) so it can be unit
 * tested and reused server-side unchanged.
 */

import {
  BRAND,
  resolveDatasheetText,
  type DatasheetText,
} from "./datasheetContent";
import type { DatasheetData, SpecRow } from "./types";
import { slugify } from "@/lib/utils/slugify";
import { wattsOf } from "@/lib/utils/lumens";

interface OptionLike {
  id: string;
  code: string;
  label: string;
  tooltip?: { label?: string; meta?: string };
}

interface AttributeLike {
  id: string;
  label: string;
}

export interface SelectedOption {
  attribute: AttributeLike;
  option: OptionLike;
}

export interface BuildDatasheetInput {
  product: { name: string; category: string; description: string };
  selectedOptions: SelectedOption[];
  productCode: string;
  summary: string;
  datasheetImage?: string;
  photometrics?: { src: string; aspect: number }[];
  installationGuideLink?: string;
  qrCodeImage?: string;
  icons?: string[];
  lumen?: string;
  hidden?: string[];
  iconGroups?: string[];
  markers?: boolean;
  text?: Partial<DatasheetText> | null;
  variants?: { wattage?: number | null; dimensions?: string }[];
  technicalSpecs?: { key: string; value: string }[];
}

const norm = (s: string) => s.trim().toLowerCase();

export function parseDimensions(
  text: string | undefined,
): DatasheetData["dimensions"] {
  if (!text) return null;
  const num = (re: RegExp) => {
    const m = re.exec(text);
    return m ? Number(m[1].replace(",", ".")) : null;
  };
  const diameter = num(/\b(?:D|Ø|Dia)\s*(\d+(?:[.,]\d+)?)/i);
  const height = num(/\bH\s*(\d+(?:[.,]\d+)?)/i);
  const cutout = num(/(?:cut-?out|\bC)\s*(?:C\s*)?(\d+(?:[.,]\d+)?)/i);
  return diameter && height
    ? { diameter, height, cutout: cutout ?? null }
    : null;
}

export function buildDatasheetData(input: BuildDatasheetInput): DatasheetData {
  const {
    product,
    selectedOptions,
    productCode,
    summary,
    datasheetImage,
    photometrics = [],
    installationGuideLink,
    qrCodeImage,
    icons,
    lumen,
    hidden = [],
    iconGroups = [],
    markers = false,
    variants = [],
    technicalSpecs = [],
  } = input;
  const text = resolveDatasheetText(input.text);
  const isHidden = (key: string) => hidden.includes(key);

  const wattageOption = selectedOptions.find(
    (s) => slugify(s.attribute.label) === "wattage",
  )?.option;
  const watts = wattsOf(wattageOption);
  const variant = watts
    ? variants.find((v) => v.wattage === watts)
    : variants.length === 1
      ? variants[0]
      : undefined;

  const specs: SpecRow[] = [];
  for (const s of selectedOptions) {
    specs.push({
      label: s.attribute.label,
      value: s.option.label || s.option.code,
    });
    if (slugify(s.attribute.label) === "wattage") {
      if (lumen) specs.push({ label: "Lumen", value: lumen });
      if (variant?.dimensions)
        specs.push({ label: "Dimensions", value: variant.dimensions });
    }
  }
  if (!wattageOption) {
    if (lumen) specs.push({ label: "Lumen", value: lumen });
    if (variant?.dimensions)
      specs.push({ label: "Dimensions", value: variant.dimensions });
  }
  const used = new Set(specs.map((r) => norm(r.label)));
  for (const t of technicalSpecs) {
    const label = t.key?.trim();
    const value = t.value?.trim();
    if (!label || !value || used.has(norm(label))) continue;
    used.add(norm(label));
    specs.push({ label, value });
  }

  const dimensions = parseDimensions(variant?.dimensions);

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      fileName: `${productCode}-datasheet`,
    },
    brand: { name: BRAND.name, documentTitle: text.documentTitle },
    product: {
      name: product.name,
      code: isHidden("Code") ? "" : productCode,
      summary: summary || `${product.name} configured datasheet`,
      description: isHidden("Description") ? "" : product.description,
      category: product.category,
    },
    formFields: text.formFields.map((label) => ({ label })),
    dimensions,
    specs: specs.filter((row) => !isHidden(row.label)),
    datasheetImage: isHidden("Datasheet image") ? "" : (datasheetImage ?? ""),
    showVisual:
      !isHidden("Datasheet image") && !!(datasheetImage || dimensions),
    photometrics: isHidden("Photometric") ? [] : photometrics,
    icons: icons ?? [],
    iconGroups,
    markers,
    installationGuideLink: isHidden("Installation QR")
      ? ""
      : (installationGuideLink ?? ""),
    qrCodeImage: isHidden("Installation QR") ? "" : (qrCodeImage ?? ""),
    disclaimer: isHidden("Disclaimer") ? "" : text.disclaimer,
    operatingNote: isHidden("Footer note") ? "" : text.footerNote,
    installationNote: text.installationNote,
  };
}
