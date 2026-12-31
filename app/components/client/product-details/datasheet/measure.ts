export type FontKey = "poppins" | "poppinsBold" | "avantGarde";

const CHARS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~°±×Ø–—‘’“”•…µ²³½¼¾é";
const ADVANCES: Record<FontKey, number[]> = {
  poppins: [267,298,292,840,622,759,739,159,454,454,486,683,198,551,210,476,628,320,575,589,629,628,635,546,631,630,213,264,555,723,539,524,1013,674,613,772,707,513,504,778,692,246,530,599,432,861,703,786,579,788,608,587,541,675,676,976,621,584,541,423,658,423,629,733,257,676,676,607,676,620,329,676,640,246,248,515,246,1030,640,640,676,676,373,522,364,640,561,820,479,563,455,462,291,462,519,410,686,643,786,677,885,219,219,380,380,412,581,645,330,332,675,640,709,620],
  poppinsBold: [212,392,411,904,658,870,798,221,477,477,534,628,287,580,282,453,652,376,571,605,677,650,637,535,648,615,284,347,551,696,541,538,1080,737,659,762,727,541,547,762,731,295,578,697,477,918,752,786,624,788,652,615,591,705,730,1052,715,671,596,510,802,510,709,780,291,679,679,605,679,616,360,679,674,295,294,618,295,1059,674,637,679,679,428,558,406,674,626,866,588,632,496,499,291,499,636,463,629,637,786,695,930,314,314,541,541,501,760,705,383,374,821,786,891,616],
  avantGarde: [277,295,309,554,554,775,757,198,369,369,425,606,277,332,277,437,554,554,554,554,554,554,554,554,554,554,277,277,606,606,606,591,867,740,574,813,744,536,485,872,683,226,482,591,462,919,740,869,592,871,607,498,426,655,702,960,609,592,480,351,605,351,606,500,378,683,682,647,685,650,314,673,610,200,203,502,200,938,610,655,682,682,301,388,339,608,554,831,480,536,425,351,672,351,606,400,606,606,868,500,1000,351,351,502,484,606,1000,608,352,348,684,635,784,650],
};
const FALLBACK = 600;

const TABLES = Object.fromEntries(
  (Object.keys(ADVANCES) as FontKey[]).map((key) => {
    const table = new Map<string, number>();
    Array.from(CHARS).forEach((ch, i) => table.set(ch, ADVANCES[key][i]));
    return [key, table];
  }),
) as Record<FontKey, Map<string, number>>;

const SUBSTITUTES: Record<string, string> = {
  "Φ": "Ø",
  "φ": "Ø",
  "≈": "~",
  "≥": ">=",
  "≤": "<=",
  "λ": "PF",
  "\u00a0": " ",
};

export function pdfText(text: string): string {
  return Array.from(text ?? "")
    .map((ch) => SUBSTITUTES[ch] ?? ch)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export function textWidth(text: string, size: number, font: FontKey = "poppins"): number {
  const table = TABLES[font];
  let units = 0;
  for (const ch of text) units += table.get(ch) ?? FALLBACK;
  return (units * size) / 1000;
}

export function wrapText(text: string, size: number, width: number, font: FontKey = "poppins"): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ").filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, size, font) > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function fitSize(text: string, size: number, width: number, min: number, font: FontKey = "poppins"): number {
  let s = size;
  while (s > min && textWidth(text, s, font) > width) s = Math.max(min, s - 0.1);
  return s;
}
