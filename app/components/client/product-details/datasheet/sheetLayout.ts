import type { DatasheetData } from "./types";
import { fitSize, pdfText, textWidth, wrapText } from "./measure";

export const PAGE = { width: 595.28, height: 841.89 };

export const GRID = {
  header: { logo: { x: 28.5, y: 24.5, w: 137, h: 18.3 }, titleRight: 567, titleBaseline: 46, titleSize: 21 },
  left: { x: 28.5, width: 184.3 },
  divider: { x: 224.7, top: 61, height: 721 },
  fieldRules: [108.5, 137.6, 166.8, 195.5],
  fieldLabel: { size: 7.68, above: 12.2 },
  qr: { x: 28.5, y: 211.7, w: 57.9, h: 67.6 },
  disclaimer: { head: 301.1, headSize: 6, first: 315.4, size: 5.7, lead: 1.264, bottom: 782, min: 4.4 },
  col: { x: 237.4, right: 536.3, colon: 312.3, value: 326.7 },
  title: { baseline: 99.9, size: 11.57, min: 7 },
  code: { baseline: 112.8, size: 9.22, min: 6 },
  photo: { x: 237.4, y: 124, w: 130.5, h: 130.5 },
  drawing: { x: 376, y: 124, w: 160.3, h: 130.5 },
  icons: { y: 263.8, size: 17.2, pitch: 21.3 },
  specs: { top: 295.1, pitch: 14.168, baseline: 10.1, label: 7.2, value: 7.68, minValue: 5.5, minLabel: 5.2 },
  desc: { x: 326.6, width: 209.7, first: 12.2, label: 10.2, lead: 9.15, after: 7.1, maxLines: 7, min: 6.2 },
  photometric: { heading: 648, headingSize: 8, x: 237.4, y: 656.5, w: 298.9, h: 62.5, gap: 6 },
  note: { rule: 719.5, baseline: 726.5, size: 5 },
  footer: { baseline: 801, size: 5.4, lead: 7.2, width: 340 },
  limits: { withPhotometric: 634, withNote: 713, bare: 785 },
};

export type Line = { text: string; baseline: number; justify: boolean };

export type SpecLayout = {
  label: string;
  value: string;
  labelSize: number;
  valueSize: number;
  baseline: number;
  lines: string[];
  lead: number;
};

export type DatasheetLayout = {
  titleSize: number;
  codeSize: number;
  description: { labelBaseline: number; labelSize: number; size: number; lines: Line[] } | null;
  specs: SpecLayout[];
  rules: number[];
  disclaimer: { size: number; lines: Line[] } | null;
  footer: { lines: string[] } | null;
  iconPitch: number;
};

const justified = (lines: string[], size: number, width: number, slack: number) =>
  lines.map((text, i) => {
    const words = text.split(" ");
    if (i === lines.length - 1 || words.length < 2) return false;
    const gap = (width - textWidth(words.join(""), size)) / (words.length - 1);
    return gap <= textWidth(" ", size) * slack;
  });

function specBlock(data: DatasheetData, scale: number, description: string) {
  const S = GRID.specs;
  const D = GRID.desc;
  const C = GRID.col;
  const pitch = S.pitch * scale;
  const valueWidth = C.right - C.value - 1;
  const labelWidth = C.colon - C.x - 4;
  let y = S.top;
  const rules: number[] = [];
  let block: DatasheetLayout["description"] = null;

  if (description || data.specs.length) rules.push(y);

  if (description) {
    let size = S.value * scale;
    let lines = wrapText(description, size, D.width);
    while (lines.length > D.maxLines && size > D.min * scale) {
      size -= 0.15;
      lines = wrapText(description, size, D.width);
    }
    const over = lines.length > D.maxLines;
    const lead = over ? (D.maxLines * D.lead * scale) / lines.length : D.lead * scale;
    const first = y + D.first * scale;
    const just = justified(lines, size, D.width, 2.2);
    block = {
      labelBaseline: y + D.label * scale,
      labelSize: fitSize("Product Description", S.label * scale, labelWidth, S.minLabel * scale),
      size,
      lines: lines.map((text, i) => ({ text, baseline: first + i * lead, justify: just[i] })),
    };
    y += D.first * scale + ((over ? D.maxLines : lines.length) - 1) * D.lead * scale + D.after * scale;
    rules.push(y);
  }

  const specs: SpecLayout[] = data.specs.map((row) => {
    const label = pdfText(row.label);
    const value = pdfText(row.value);
    const valueSize = fitSize(value, S.value * scale, valueWidth, S.minValue * scale);
    const lines = textWidth(value, valueSize) > valueWidth ? wrapText(value, valueSize, valueWidth) : [value];
    const lead = valueSize * 1.25;
    const spec = {
      label,
      value,
      labelSize: fitSize(label, S.label * scale, labelWidth, S.minLabel * scale),
      valueSize,
      baseline: y + S.baseline * scale,
      lines,
      lead,
    };
    y += pitch + (lines.length - 1) * lead;
    rules.push(y);
    return spec;
  });

  return { description: block, specs, rules, bottom: y };
}

function disclaimerBlock(text: string): DatasheetLayout["disclaimer"] {
  const D = GRID.disclaimer;
  const width = GRID.left.width;
  const paragraphs = text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map(pdfText)
    .filter(Boolean);
  if (!paragraphs.length) return null;
  let size = D.size;
  let wrapped: string[][] = [];
  for (;;) {
    wrapped = paragraphs.map((p) => wrapText(p, size, width));
    const count = wrapped.reduce((n, p) => n + p.length, 0);
    const end = D.first + (count - 1 + paragraphs.length - 1) * size * D.lead;
    if (end <= D.bottom || size <= D.min) break;
    size -= 0.1;
  }
  const lead = size * D.lead;
  const lines: Line[] = [];
  let baseline = D.first;
  for (const para of wrapped) {
    const just = justified(para, size, width, 3);
    para.forEach((text, i) => {
      lines.push({ text, baseline, justify: just[i] });
      baseline += lead;
    });
    baseline += lead;
  }
  return { size, lines };
}

export function layoutPhotometrics(items: { aspect: number }[]) {
  const P = GRID.photometric;
  const aspects = items.map((i) => (i.aspect > 0 ? i.aspect : 1));
  const natural = aspects.reduce((w, a) => w + a * P.h, 0) + P.gap * Math.max(0, aspects.length - 1);
  const scale = natural > P.w ? (P.w - P.gap * Math.max(0, aspects.length - 1)) / (natural - P.gap * Math.max(0, aspects.length - 1)) : 1;
  const h = P.h * scale;
  let x = P.x;
  return aspects.map((a) => {
    const box = { x, y: P.y + (P.h - h) / 2, w: a * h, h };
    x += box.w + P.gap;
    return box;
  });
}

export function layoutDatasheet(data: DatasheetData): DatasheetLayout {
  const width = GRID.col.right - GRID.col.x;
  const description = pdfText(data.product.description);
  const limit = data.photometrics.length
    ? GRID.limits.withPhotometric
    : data.qrCodeImage
      ? GRID.limits.withNote
      : GRID.limits.bare;

  let block = specBlock(data, 1, description);
  for (let scale = 0.98; block.bottom > limit && scale >= 0.5; scale -= 0.02) {
    block = specBlock(data, scale, description);
  }

  const footer = pdfText(data.operatingNote);
  const iconRoom = width / Math.max(1, data.icons.length);

  return {
    titleSize: fitSize(pdfText(data.product.name), GRID.title.size, width, GRID.title.min),
    codeSize: fitSize(pdfText(data.product.code), GRID.code.size, width, GRID.code.min),
    description: block.description,
    specs: block.specs,
    rules: block.rules,
    disclaimer: data.disclaimer ? disclaimerBlock(data.disclaimer) : null,
    footer: footer ? { lines: wrapText(footer, GRID.footer.size, GRID.footer.width, "avantGarde") } : null,
    iconPitch: Math.min(GRID.icons.pitch, iconRoom),
  };
}
