export type CodePart = { code?: string; isSize: boolean; inCode: boolean };

export function buildProductCode(prefix: string, parts: CodePart[]): string {
  const printed = parts.filter((p) => p.inCode && p.code !== "");
  const base = [
    "BR",
    prefix,
    ...printed.filter((p) => !p.isSize).map((p) => p.code || "X"),
  ].join("-");
  const suffix = printed.find((p) => p.isSize)?.code;
  return suffix ? `${base}/${suffix}` : base;
}
