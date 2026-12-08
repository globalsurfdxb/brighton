export type Ordered<F, C> =
  | { kind: "family"; item: F; index: number }
  | { kind: "common"; item: C; index: number };

export function mergeParameterOrder<F, C>(
  family: F[],
  common: C[],
  positionOf: (c: C) => number | undefined,
): Ordered<F, C>[] {
  const pinned = common
    .map((item, index) => ({ item, index, pos: positionOf(item) }))
    .sort(
      (a, b) =>
        (a.pos ?? Number.POSITIVE_INFINITY) -
          (b.pos ?? Number.POSITIVE_INFINITY) || a.index - b.index,
    );
  const total = family.length + common.length;
  const result: Ordered<F, C>[] = [];
  let f = 0;
  let c = 0;
  for (let slot = 0; slot < total; slot++) {
    const next = pinned[c];
    const takeCommon =
      next && (f >= family.length || (next.pos !== undefined && next.pos <= slot));
    if (takeCommon) {
      result.push({ kind: "common", item: next.item, index: next.index });
      c++;
    } else {
      result.push({ kind: "family", item: family[f], index: f });
      f++;
    }
  }
  return result;
}
