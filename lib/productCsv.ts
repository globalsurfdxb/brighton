/**
 * Shared CSV format for product export / import. Both sides go through
 * `productToCells` / `cellsToProduct`, so an exported file re-imports as-is.
 *
 * Multi-value cells hold one entry per line:
 *   Key Specs                 label
 *   Technical Specifications  Group > Key: Value
 *   Gallery Images            https://…
 *   Photometric Images        Name: https://…
 *   Resources                 Tile > Title: https://…
 *   Configurations            Parameter: CODE=Label*; CODE=Label   (* = default,
 *                             "Parameter (not in code): …" = description only)
 *   Common Configurations     configuration name   (blank = all on, "None" = all off)
 *   Luminaires                CODE | Variant | W | Dimensions
 *   Efficacy                  Parameter=Option; Parameter=Option: lm/W
 *   Accessories               Group > CODE: Description
 *   Common Icons              https://…            (blank = all on, "None" = all off)
 *   Specific Icons            icon name or https://…
 *   Datasheet Image           https://… or file name
 *   Datasheet Hidden          datasheet field name (e.g. Disclaimer)
 *
 * Files exported before the Family / Area terms (Title, Product Code,
 * Category, Sub Category) still import: the old headers are recognised.
 *
 * Image / file cells (see FILE_COLUMNS) take a link or the name of a file in
 * the images ZIP uploaded with the CSV. Before rows are imported, every one
 * that isn't already in our storage is copied there and the cell is rewritten
 * to the stored link, so the database only ever holds our own links.
 */

export const CSV_COLUMNS = [
  "Family",
  "Code Prefix",
  "Area",
  "Category",
  "Status",
  "Featured",
  "Product URL",
  "Description",
  "Key Specs",
  "Configurations",
  "Common Configurations",
  "Luminaires",
  "Efficacy",
  "Accessories",
  "Technical Specifications",
  "Thumb Image",
  "Hover Image",
  "Gallery Images",
  "Photometric Images",
  "Resources",
  "Installation Guide",
  "Datasheet Image",
  "Datasheet Hidden",
  "Common Icons",
  "Specific Icons",
] as const;

/** Export-only columns; ignored on import. */
export const EXPORT_ONLY_COLUMNS = ["Product URL"];

/** The editable, string-per-column shape of one product row. */
export type ProductCells = {
  title: string;
  productCode: string;
  category: string;
  subCategory: string;
  status: string;
  featured: string;
  description: string;
  keySpecs: string;
  configurations: string;
  luminaires: string;
  efficacy: string;
  accessories: string;
  technicalSpecs: string;
  thumbImage: string;
  hoverImage: string;
  galleryImages: string;
  photometrics: string;
  resources: string;
  installationGuide: string;
  datasheetImage: string;
  datasheetHidden: string;
  commonConfigurations: string;
  commonIcons: string;
  specificIcons: string;
};

export const CELL_COLUMN: Record<keyof ProductCells, (typeof CSV_COLUMNS)[number]> = {
  title: "Family",
  productCode: "Code Prefix",
  category: "Area",
  subCategory: "Category",
  status: "Status",
  featured: "Featured",
  description: "Description",
  keySpecs: "Key Specs",
  configurations: "Configurations",
  luminaires: "Luminaires",
  efficacy: "Efficacy",
  accessories: "Accessories",
  technicalSpecs: "Technical Specifications",
  thumbImage: "Thumb Image",
  hoverImage: "Hover Image",
  galleryImages: "Gallery Images",
  photometrics: "Photometric Images",
  resources: "Resources",
  installationGuide: "Installation Guide",
  datasheetImage: "Datasheet Image",
  datasheetHidden: "Datasheet Hidden",
  commonConfigurations: "Common Configurations",
  commonIcons: "Common Icons",
  specificIcons: "Specific Icons",
};

export type ConfigLine = {
  category: string;
  inCode: boolean;
  options: { code: string; label: string; isDefault: boolean }[];
};

export type LuminaireRow = {
  code: string;
  label: string;
  wattage: number | null;
  dimensions: string;
  lumens: number | null;
};

export type AccessoryRow = { group: string; code: string; description: string };

export type EfficacyLine = {
  options: { category: string; option: string }[];
  efficacy: number;
};

export type ImportProduct = {
  title: string;
  productCode: string;
  category: string;
  subCategory: string;
  isHidden: boolean;
  featured: boolean;
  description: string;
  keySpecs: string[];
  configurations: ConfigLine[];
  luminaires: LuminaireRow[];
  efficacy: EfficacyLine[];
  accessories: AccessoryRow[];
  specificIcons: string[];
  technicalSpecs: { title: string; items: { key: string; value: string }[] }[];
  thumbImage: string;
  hoverImage: string;
  galleryImages: string[];
  photometrics: { name: string; image: string }[];
  resources: { title: string; items: { title: string; link: string }[] }[];
  installationGuide: string;
  datasheetImage: string;
  datasheetHidden: string[];
  /** Enabled common entries (titles / icon links); null = all enabled. */
  commonConfigurations: string[] | null;
  commonIcons: string[] | null;
};

export type ImportResult = {
  row: number;
  title: string;
  status: "created" | "updated" | "unchanged" | "failed";
  /** Columns written, for updates. */
  changed?: (keyof ProductCells)[];
  message?: string;
  /** Files that couldn't be stored; their column was left as it was. */
  fileWarnings?: string[];
};

/** Columns an import file must have. */
export const REQUIRED_CELLS: (keyof ProductCells)[] = [
  "title",
  "productCode",
  "category",
];

export const norm = (value: unknown) =>
  String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

export const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

// ---------------------------------------------------------- file cells

/** File types each kind of file column accepts, by extension. */
export const FILE_TYPES = {
  image: ["jpg", "jpeg", "png", "webp", "gif", "avif", "svg"],
  // .lbx / .ies / .ldt are photometric data files
  document: ["pdf", "doc", "docx", "xls", "xlsx", "lbx", "ies", "ldt"],
} as const;
export type FileKind = keyof typeof FILE_TYPES;

/** Largest image / file an import stores, whether linked or from the ZIP. */
export const MAX_IMPORT_FILE_BYTES = 25 * 1024 * 1024;

/** Columns that hold files, and the kind of file each one takes. */
export const FILE_COLUMNS: Partial<Record<keyof ProductCells, FileKind>> = {
  thumbImage: "image",
  hoverImage: "image",
  galleryImages: "image",
  photometrics: "image",
  resources: "document",
  installationGuide: "document",
  datasheetImage: "image",
};

const FILE_EXT = new RegExp(
  `\\.(${[...FILE_TYPES.image, ...FILE_TYPES.document].join("|")})$`,
  "i",
);

/** Lower-case extension of a link or file name, without query / hash. */
export const fileExt = (ref: string) =>
  ref.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? "";

/** A file name (or path) inside the images ZIP, e.g. "BR-1020/thumb.jpg". */
export const isFileName = (value: string) => {
  const v = value.trim();
  return !/[:*?"<>|\r\n]/.test(v) && FILE_EXT.test(v);
};

/** A link, or a file name to look up in the images ZIP. */
export const isFileRef = (value: string) => isLink(value) || isFileName(value);

export const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round(bytes / Math.pow(k, i))} ${sizes[i]}`;
}

// ---------------------------------------------------------------- CSV text

export function toCsvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: unknown[][]): string {
  // BOM so Excel opens UTF-8 (°, ±, etc.) correctly
  return "﻿" + rows.map((r) => r.map(toCsvCell).join(",")).join("\r\n");
}

/** RFC 4180 parser: quoted cells may contain commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** CSV text → one ProductCells per data row, matched by header name. */
export function csvToCells(text: string): {
  rows: ProductCells[];
  missingColumns: string[];
} {
  const [header = [], ...data] = parseCsv(text);
  const index = new Map(header.map((h, i) => [norm(h), i]));
  const legacy = index.has(norm("Sub Category")) && !index.has(norm("Area"));
  const columnIndex = (key: keyof ProductCells) => {
    const names =
      legacy && key === "category"
        ? ["Category"]
        : legacy && key === "subCategory"
          ? ["Sub Category"]
          : [CELL_COLUMN[key], ...(LEGACY_HEADERS[key] ?? [])];
    for (const name of names) {
      const i = index.get(norm(name));
      if (i !== undefined) return i;
    }
    return undefined;
  };
  const keys = Object.keys(CELL_COLUMN) as (keyof ProductCells)[];
  const missingColumns = keys
    .filter((key) => columnIndex(key) === undefined)
    .map((key) => CELL_COLUMN[key]);

  const rows = data.map((cells) => {
    const row = {} as ProductCells;
    keys.forEach((key) => {
      const i = columnIndex(key);
      row[key] = i === undefined ? "" : (cells[i] ?? "").trim();
    });
    return row;
  });
  return { rows, missingColumns };
}

const LEGACY_HEADERS: Partial<Record<keyof ProductCells, string[]>> = {
  title: ["Title"],
  productCode: ["Product Code"],
};

// ------------------------------------------------- family structure cells

export const numberOrNull = (value: string) => {
  const v = value.trim().replace(",", ".");
  return v === "" || Number.isNaN(Number(v)) ? null : Number(v);
};

const NOT_IN_CODE = /\s*\(not in code\)\s*$/i;

export function formatConfigLine(line: ConfigLine): string {
  const options = line.options
    .map((o) => `${o.code}${o.label && o.label !== o.code ? `=${o.label}` : ""}${o.isDefault ? "*" : ""}`)
    .join("; ");
  return `${line.category}${line.inCode ? "" : " (not in code)"}: ${options}`;
}

export function parseConfigLine(text: string): ConfigLine | null {
  const i = text.indexOf(":");
  if (i === -1) return null;
  const name = text.slice(0, i).trim();
  const options = text
    .slice(i + 1)
    .split(";")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((token) => {
      const isDefault = token.endsWith("*");
      const body = isDefault ? token.slice(0, -1).trim() : token;
      const eq = body.indexOf("=");
      return eq === -1
        ? { code: body, label: "", isDefault }
        : { code: body.slice(0, eq).trim(), label: body.slice(eq + 1).trim(), isDefault };
    })
    .filter((o) => o.code);
  if (!name || !options.length) return null;
  return { category: name.replace(NOT_IN_CODE, ""), inCode: !NOT_IN_CODE.test(name), options };
}

export function formatLuminaire(v: LuminaireRow): string {
  return [v.code, v.label, v.wattage ?? "", v.dimensions]
    .map((x) => String(x).trim())
    .join(" | ")
    .replace(/(\s\|\s*)+$/, "");
}

export function parseLuminaire(text: string): LuminaireRow | null {
  const [code = "", label = "", watt = "", dimensions = "", lumens = ""] = text
    .split("|")
    .map((x) => x.trim());
  if (!code && !label) return null;
  return {
    code,
    label,
    wattage: numberOrNull(watt),
    dimensions,
    lumens: numberOrNull(lumens),
  };
}

export function formatEfficacyLine(line: EfficacyLine): string {
  return `${line.options.map((o) => `${o.category}=${o.option}`).join("; ")}: ${line.efficacy}`;
}

export function parseEfficacyLine(text: string): EfficacyLine | null {
  const i = text.lastIndexOf(":");
  if (i === -1) return null;
  const efficacy = numberOrNull(text.slice(i + 1));
  const options = text
    .slice(0, i)
    .split(";")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const eq = pair.indexOf("=");
      return eq === -1
        ? null
        : { category: pair.slice(0, eq).trim(), option: pair.slice(eq + 1).trim() };
    });
  if (!efficacy || efficacy <= 0 || !options.length || options.some((o) => !o?.category || !o.option))
    return null;
  return { options: options as EfficacyLine["options"], efficacy };
}

export function formatAccessory(a: AccessoryRow): string {
  return `${a.group ? `${a.group} > ` : ""}${a.code}${a.description ? `: ${a.description}` : ""}`;
}

export function parseAccessory(text: string): AccessoryRow | null {
  const [group, rest] = splitFirst(text, " > ");
  const i = rest.indexOf(":");
  const code = (i === -1 ? rest : rest.slice(0, i)).trim();
  if (!code) return null;
  return { group, code, description: i === -1 ? "" : rest.slice(i + 1).trim() };
}

/** "…/1791360624204-IP65.svg" → "IP65" */
export const iconName = (image: string) =>
  decodeURIComponent(String(image ?? "").split(/[?#]/)[0].split("/").pop() ?? "")
    .replace(/^\d+-/, "")
    .replace(/\.[a-z0-9]+$/i, "");

/** Icon referenced by link or by name, from a list of icons. */
export function findIcon<T extends { image: string }>(icons: T[], ref: string) {
  const r = ref.trim();
  return (
    icons.find((i) => i.image === r) ??
    icons.find((i) => norm(iconName(i.image)) === norm(iconName(r)))
  );
}

// ------------------------------------------------------ product ⇄ cells

export type CommonRefs = {
  /** Resolves a specs.common entry's spec (populated doc or bare id) to its label. */
  specLabel?: (spec: any) => string | undefined;
  /** Master lists of common config categories / icons, in display order. */
  commonConfigs?: { _id: unknown; title: string }[];
  commonIcons?: { _id: unknown; image: string }[];
  /** Resolve a configuration's category / option / an icon (populated doc or bare id). */
  configCategory?: (ref: any) => { _id: unknown; title: string } | undefined;
  configOption?: (ref: any) => { _id: unknown; code: string; label: string } | undefined;
  icon?: (ref: any) => { _id: unknown; image: string } | undefined;
};

const populated = (ref: any) => (ref && typeof ref === "object" && !("_bsontype" in ref) ? ref : undefined);

/** Enabled common entries as cell text; missing entries count as enabled. */
function commonCell<T extends { _id: unknown }>(
  entries: any[] | undefined,
  key: string,
  list: T[],
  label: (item: T) => string,
): string {
  if (!list.length) return "";
  const enabled = list.filter((item) => {
    const entry = (entries ?? []).find(
      (e) => String(e[key]?._id ?? e[key]) === String(item._id),
    );
    return entry ? entry.enabled : true;
  });
  return enabled.length ? enabled.map(label).join("\n") : "None";
}

/** Product document → cells. */
export function productToCells(
  p: any,
  {
    specLabel = (spec) => spec?.label,
    commonConfigs = [],
    commonIcons = [],
    configCategory = populated,
    configOption = populated,
    icon = populated,
  }: CommonRefs = {},
): ProductCells {
  const configurations = (p.secondSection?.configurations ?? []).flatMap((c: any) => {
    const category = configCategory(c.category);
    if (!category?.title) return [];
    const defaultId = String(c.defaultOption?._id ?? c.defaultOption ?? "");
    const options = (c.options ?? []).flatMap((ref: any) => {
      const o = configOption(ref);
      return o
        ? [{ code: o.code ?? "", label: o.label ?? "", isDefault: String(o._id) === defaultId }]
        : [];
    });
    return [formatConfigLine({ category: category.title, inCode: c.inCode !== false, options })];
  });

  const keySpecs = [
    ...(p.specs?.custom ?? []),
    ...(p.specs?.common ?? [])
      .filter((c: any) => c.enabled && c.spec)
      .map((c: any) => ({ label: specLabel(c.spec), order: c.spec?.order ?? 0 }))
      .filter((c: any) => c.label)
      .sort((a: any, b: any) => a.order - b.order)
      .map((c: any) => c.label),
  ];

  const technicalSpecs = (p.thirdSection?.items ?? []).flatMap((group: any) =>
    (group.items ?? [])
      .filter((i: any) => i.key || i.value)
      .map((i: any) =>
        [group.title, `${i.key}: ${i.value}`].filter(Boolean).join(" > "),
      ),
  );

  const sources: Record<string, string> = {
    thumb: p.showThumbInGallery !== false ? p.thumbImage : "",
    hover: p.showHoverInGallery !== false ? p.hoverImage : "",
  };
  const images: any[] = p.images ?? [];
  // same ordering rule as the detail page: unsaved products lead with thumb/hover
  const ordered = images.some((img) => img.source)
    ? images
    : [{ source: "thumb" }, { source: "hover" }, ...images];
  const galleryImages = ordered
    .map((img) => (img.source ? sources[img.source] : img.image))
    .filter(Boolean);

  const photometrics = (p.photometrics ?? [])
    .filter((ph: any) => ph.image)
    .map((ph: any) => (ph.name ? `${ph.name}: ${ph.image}` : ph.image));

  const resources = (p.fourthSection ?? []).flatMap((tile: any) =>
    (tile.items ?? [])
      .filter((item: any) => item.link)
      .map((item: any) => `${tile.title} > ${item.title}: ${item.link}`),
  );

  return {
    title: p.title ?? "",
    productCode: p.productCode ?? "",
    category: p.category?.title ?? "",
    subCategory: p.subCategory?.title ?? "",
    status: p.isHidden ? "Hidden" : "Visible",
    featured: p.featured ? "Yes" : "No",
    description: p.description ?? "",
    keySpecs: keySpecs.join("\n"),
    configurations: configurations.join("\n"),
    luminaires: (p.variants ?? [])
      .map((v: any) =>
        formatLuminaire({
          code: v.code ?? "",
          label: v.label ?? "",
          wattage: v.wattage ?? null,
          dimensions: v.dimensions ?? "",
          lumens: null,
        }),
      )
      .join("\n"),
    efficacy: (() => {
      const keys = (p.lumens?.keys ?? []).map((k: any) => configCategory(k));
      if (!keys.length || keys.some((k: any) => !k?.title)) return "";
      return (p.lumens?.entries ?? [])
        .flatMap((e: any) => {
          const opts = (e.options ?? []).map((o: any) => configOption(o));
          if (opts.length !== keys.length || opts.some((o: any) => !o) || !e.efficacy)
            return [];
          return [
            formatEfficacyLine({
              options: keys.map((k: any, i: number) => ({
                category: k.title,
                option: opts[i].label || opts[i].code,
              })),
              efficacy: e.efficacy,
            }),
          ];
        })
        .join("\n");
    })(),
    accessories: (p.accessories ?? [])
      .map((a: any) => formatAccessory({ group: a.group ?? "", code: a.code ?? "", description: a.description ?? "" }))
      .join("\n"),
    technicalSpecs: technicalSpecs.join("\n"),
    thumbImage: p.thumbImage ?? "",
    hoverImage: p.hoverImage ?? "",
    galleryImages: galleryImages.join("\n"),
    photometrics: photometrics.join("\n"),
    resources: resources.join("\n"),
    installationGuide: p.datasheet?.installationGuide?.link ?? "",
    datasheetImage: p.datasheet?.image ?? "",
    datasheetHidden: (p.datasheet?.hiddenFields ?? []).join("\n"),
    commonConfigurations: commonCell(
      p.secondSection?.commonConfigurations,
      "category",
      commonConfigs,
      (c) => c.title,
    ),
    commonIcons: commonCell(
      p.datasheet?.icons?.common,
      "icon",
      commonIcons,
      (i) => i.image,
    ),
    specificIcons: (p.datasheet?.icons?.specific ?? [])
      .flatMap((ref: any) => {
        const i = icon(ref);
        return i?.image ? [iconName(i.image)] : [];
      })
      .join("\n"),
  };
}

/** Split "a > b" on the first separator; `before` is "" when absent. */
function splitFirst(value: string, sep: string): [string, string] {
  const i = value.indexOf(sep);
  return i === -1
    ? ["", value.trim()]
    : [value.slice(0, i).trim(), value.slice(i + sep.length).trim()];
}

/** Trailing link or file name of a "Label: https://…" / "Label: file.pdf" line. */
function splitLink(line: string): { label: string; link: string } | null {
  const value = line.trim();
  if (isFileRef(value)) return { label: "", link: value };
  const url = value.match(/^(.*?):\s*(https?:\/\/\S+)$/i);
  if (url) return { label: url[1].trim(), link: url[2] };
  const file = value.match(/^(.*):\s*([^:]+)$/);
  return file && isFileName(file[2])
    ? { label: file[1].trim(), link: file[2].trim() }
    : null;
}

/** Every file reference (link or ZIP file name) in a file column's cell. */
export function fileRefs(key: keyof ProductCells, value: string): string[] {
  if (!FILE_COLUMNS[key]) return [];
  return lines(value).flatMap((line) => {
    const ref = splitLink(line)?.link;
    return ref ? [ref] : [];
  });
}

/** Rewrite the file references in a cell; a null replacement drops the line. */
export function replaceFileRefs(
  key: keyof ProductCells,
  value: string,
  replace: (ref: string) => string | null,
): string {
  if (!FILE_COLUMNS[key]) return value;
  return lines(value)
    .flatMap((line) => {
      const ref = splitLink(line)?.link;
      if (!ref) return [line];
      const next = replace(ref);
      // the reference is always the end of the line
      return next === null ? [] : [line.slice(0, line.lastIndexOf(ref)) + next];
    })
    .join("\n");
}

/** Blank = all enabled (null), "None" = none enabled. */
export function parseCommon(cell: string): string[] | null {
  if (!cell.trim()) return null;
  if (norm(cell) === "none") return [];
  return lines(cell);
}

/** Cells → structured product, plus warnings for values that were dropped. */
export function cellsToProduct(cells: ProductCells): {
  product: ImportProduct;
  warnings: string[];
} {
  const warnings: string[] = [];
  const linkOrEmpty = (value: string, label: string) => {
    if (!value || isFileRef(value)) return value;
    warnings.push(`${label}: "${value}" is not a link or file name, left empty`);
    return "";
  };

  const technicalSpecs: ImportProduct["technicalSpecs"] = [];
  lines(cells.technicalSpecs).forEach((line) => {
    const [group, rest] = splitFirst(line, " > ");
    const [key, value] = rest.includes(":")
      ? [rest.slice(0, rest.indexOf(":")).trim(), rest.slice(rest.indexOf(":") + 1).trim()]
      : [rest, ""];
    let target = technicalSpecs.find((g) => g.title === group);
    if (!target) {
      target = { title: group, items: [] };
      technicalSpecs.push(target);
    }
    target.items.push({ key, value });
  });

  const galleryImages = lines(cells.galleryImages).filter((line) => {
    if (isFileRef(line)) return true;
    warnings.push(`Gallery: "${line}" is not a link or file name, skipped`);
    return false;
  });

  const photometrics = lines(cells.photometrics).flatMap((line) => {
    const parsed = splitLink(line);
    if (parsed) return [{ name: parsed.label, image: parsed.link }];
    warnings.push(`Photometric: "${line}" has no link or file name, skipped`);
    return [];
  });

  const resources: ImportProduct["resources"] = [];
  lines(cells.resources).forEach((line) => {
    const parsed = splitLink(line);
    if (!parsed) {
      warnings.push(`Resource: "${line}" has no link or file name, skipped`);
      return;
    }
    const [tile, title] = splitFirst(parsed.label, " > ");
    const tileTitle = tile || "Resources";
    let target = resources.find((t) => t.title === tileTitle);
    if (!target) {
      target = { title: tileTitle, items: [] };
      resources.push(target);
    }
    target.items.push({
      title: title || parsed.link.split("/").pop() || "File",
      link: parsed.link,
    });
  });

  const configurations = lines(cells.configurations).flatMap((line) => {
    const parsed = parseConfigLine(line);
    if (parsed) return [parsed];
    warnings.push(`Configuration: "${line}" is not "Parameter: CODE=Label; …", skipped`);
    return [];
  });
  configurations.forEach((c) => {
    if (c.options.filter((o) => o.isDefault).length > 1)
      warnings.push(`Configuration ${c.category}: more than one default (*), the first is used`);
  });
  const luminaires = lines(cells.luminaires).flatMap((line) => {
    const parsed = parseLuminaire(line);
    if (parsed) return [parsed];
    warnings.push(`Luminaire: "${line}" is empty, skipped`);
    return [];
  });
  const efficacy = lines(cells.efficacy).flatMap((line) => {
    const parsed = parseEfficacyLine(line);
    if (parsed) return [parsed];
    warnings.push(`Efficacy: "${line}" is not "Parameter=Option; …: lm/W", skipped`);
    return [];
  });
  const efficacyKeys = efficacy[0]?.options.map((o) => norm(o.category)).join("|");
  const efficacyRows = efficacy.filter((e) => {
    if (e.options.map((o) => norm(o.category)).join("|") === efficacyKeys) return true;
    warnings.push(`Efficacy: "${formatEfficacyLine(e)}" uses different parameters from the first line, skipped`);
    return false;
  });
  const accessories = lines(cells.accessories).flatMap((line) => {
    const parsed = parseAccessory(line);
    if (parsed) return [parsed];
    warnings.push(`Accessory: "${line}" has no code, skipped`);
    return [];
  });

  return {
    product: {
      title: cells.title.trim(),
      productCode: cells.productCode.trim(),
      category: cells.category.trim(),
      subCategory: cells.subCategory.trim(),
      isHidden: norm(cells.status) === "hidden",
      featured: ["yes", "true", "1"].includes(norm(cells.featured)),
      description: cells.description.trim(),
      keySpecs: lines(cells.keySpecs),
      configurations,
      luminaires,
      efficacy: efficacyRows,
      accessories,
      specificIcons: lines(cells.specificIcons),
      technicalSpecs,
      thumbImage: linkOrEmpty(cells.thumbImage.trim(), "Thumb image"),
      hoverImage: linkOrEmpty(cells.hoverImage.trim(), "Hover image"),
      galleryImages,
      photometrics,
      resources,
      installationGuide: linkOrEmpty(
        cells.installationGuide.trim(),
        "Installation guide",
      ),
      datasheetImage: linkOrEmpty(cells.datasheetImage.trim(), "Datasheet image"),
      datasheetHidden: lines(cells.datasheetHidden),
      commonConfigurations: parseCommon(cells.commonConfigurations),
      commonIcons: parseCommon(cells.commonIcons),
    },
    warnings,
  };
}

// ------------------------------------------------------------ changes

/** Compare cells the way the import reads them, so formatting isn't a change. */
function comparable(
  key: keyof ProductCells,
  value: string,
  common: { configTitles: string[]; iconImages: string[] },
): string {
  if (key === "status") return norm(value) === "hidden" ? "hidden" : "visible";
  if (key === "featured")
    return ["yes", "true", "1"].includes(norm(value)) ? "yes" : "no";
  // whitespace-insensitive but case-sensitive, so "spin" → "Spin" is a change
  const tidy = (l: string) => l.replace(/\s+/g, " ");
  // spec order follows the master list, so compare as a set
  if (key === "keySpecs") return lines(value).map(tidy).sort().join("\n");
  // names match case-insensitively on import; blank = all enabled
  if (key === "commonConfigurations")
    return (parseCommon(value) ?? common.configTitles).map(norm).sort().join("\n");
  if (key === "commonIcons")
    return (parseCommon(value) ?? common.iconImages).sort().join("\n");
  if (key === "configurations")
    return lines(value)
      .map((l) => {
        const c = parseConfigLine(l);
        return c
          ? formatConfigLine({ ...c, category: norm(c.category), options: c.options.map((o) => ({ ...o, code: norm(o.code), label: tidy(o.label) })) })
          : tidy(l);
      })
      .join("\n");
  if (key === "luminaires")
    return lines(value).map((l) => { const v = parseLuminaire(l); return v ? formatLuminaire(v) : tidy(l); }).join("\n");
  if (key === "accessories")
    return lines(value).map((l) => { const a = parseAccessory(l); return a ? formatAccessory(a) : tidy(l); }).join("\n");
  if (key === "specificIcons") return lines(value).map((l) => norm(iconName(l))).sort().join("\n");
  if (key === "datasheetHidden") return lines(value).map(tidy).sort().join("\n");
  if (key === "efficacy")
    return lines(value)
      .map((l) => {
        const e = parseEfficacyLine(l);
        return e
          ? formatEfficacyLine({ ...e, options: e.options.map((o) => ({ category: norm(o.category), option: norm(o.option) })) })
          : tidy(l);
      })
      .sort()
      .join("\n");
  return lines(value).map(tidy).join("\n");
}

/**
 * Columns whose value differs between the current product and the import
 * row. Only these are written when updating an existing product.
 */
export function changedCells(
  before: ProductCells,
  after: ProductCells,
  common: { configTitles: string[]; iconImages: string[] },
  columns: (keyof ProductCells)[],
): (keyof ProductCells)[] {
  return columns.filter(
    (key) =>
      comparable(key, before[key], common) !== comparable(key, after[key], common),
  );
}
