export type LumenTable = {
  keys: string[];
  entries: { options: string[]; efficacy: number }[];
};

type OptionLike = { code?: string; label?: string };

export const comboKey = (optionIds: string[]) => optionIds.join("|");

export function wattsOf(option?: OptionLike | null): number | null {
  if (!option) return null;
  for (const text of [option.label, option.code]) {
    const t = String(text ?? "").replace(",", ".");
    const multi = /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/i.exec(t);
    if (multi) return Number(multi[1]) * Number(multi[2]);
    const single = /^\s*(\d+(?:\.\d+)?)\s*w?\s*$/i.exec(t);
    if (single) return Number(single[1]);
  }
  return null;
}

export const lumensFrom = (watts: number, efficacy: number) =>
  Math.round((watts * efficacy) / 10) * 10;

export function efficacyFor(
  table: LumenTable | undefined | null,
  selections: Record<string, string | undefined>,
): number | null {
  if (!table?.keys?.length) return null;
  const ids = table.keys.map((k) => selections[String(k)]);
  if (ids.some((id) => !id)) return null;
  const key = comboKey(ids as string[]);
  const entry = table.entries?.find(
    (e) => comboKey(e.options.map(String)) === key,
  );
  return entry && Number.isFinite(entry.efficacy) && entry.efficacy > 0
    ? entry.efficacy
    : null;
}

export function datasheetLumens(
  table: LumenTable | undefined | null,
  selections: Record<string, string | undefined>,
  watts: number | null,
): string | undefined {
  if (!table?.keys?.length) return undefined;
  const efficacy = efficacyFor(table, selections);
  if (!efficacy || !watts) return "On request";
  return `${lumensFrom(watts, efficacy).toLocaleString("en-US")} lm`;
}
