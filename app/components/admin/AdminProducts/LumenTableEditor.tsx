"use client";

import { RiCheckLine } from "react-icons/ri";
import { Input } from "@/components/ui/input";
import { comboKey, lumensFrom, wattsOf } from "@/lib/utils/lumens";

type Option = { _id: string; code?: string; label?: string };

export type LumenParam = { id: string; title: string; options: Option[] };

export type LumenFormValue = {
  keys: string[];
  entries: { options: string[]; efficacy: string }[];
};

const MAX_ROWS = 300;

function cartesian(lists: Option[][]): Option[][] {
  return lists.reduce<Option[][]>(
    (rows, list) => rows.flatMap((row) => list.map((o) => [...row, o])),
    [[]],
  );
}

const optionText = (o: Option) => o.label || o.code || "—";

export default function LumenTableEditor({
  params,
  wattageParamId,
  value,
  onChange,
}: {
  params: LumenParam[];
  wattageParamId?: string;
  value: LumenFormValue;
  onChange: (next: LumenFormValue) => void;
}) {
  const keys = value.keys.filter((k) => params.some((p) => p.id === k));
  const keyParams = keys.map((k) => params.find((p) => p.id === k)!);
  const wattageInKeys = !!wattageParamId && keys.includes(wattageParamId);
  const wattages = wattageInKeys
    ? []
    : (params.find((p) => p.id === wattageParamId)?.options ?? []).filter(
        (o) => wattsOf(o),
      );

  const rows = keyParams.length ? cartesian(keyParams.map((p) => p.options)) : [];
  const efficacyByKey = new Map(
    value.entries.map((e) => [comboKey(e.options), e.efficacy]),
  );

  const toggleKey = (id: string) =>
    onChange({
      ...value,
      keys: keys.includes(id) ? keys.filter((k) => k !== id) : [...keys, id],
    });

  const setEfficacy = (optionIds: string[], efficacy: string) => {
    const key = comboKey(optionIds);
    const others = value.entries.filter((e) => comboKey(e.options) !== key);
    onChange({
      ...value,
      entries: efficacy.trim()
        ? [...others, { options: optionIds, efficacy }]
        : others,
    });
  };

  const filled = rows.filter((row) => {
    const n = Number(efficacyByKey.get(comboKey(row.map((o) => o._id))));
    return Number.isFinite(n) && n > 0;
  }).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Efficacy depends on</span>
        {params.length === 0 ? (
          <p className="text-sm text-description-color">
            Add parameters to the configurator first.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {params.map((p) => {
              const on = keys.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleKey(p.id)}
                  className={`flex items-center gap-1.5 text-sm rounded-md px-3 py-1.5 border transition-all cursor-pointer ${
                    on
                      ? "bg-primary text-white border-primary"
                      : "border-secondary/60 text-description-color hover:border-primary/50"
                  }`}
                >
                  {on && <RiCheckLine size={14} />}
                  {p.title}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {keyParams.length === 0 ? (
        <p className="text-sm text-description-color">
          Off: the datasheet shows no lumen value for this family. Pick the
          parameters the efficacy depends on (e.g. CRI and CCT) to fill the
          table.
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-description-color">
          Select options for {keyParams.map((p) => p.title).join(" and ")} in
          the configurator to build the table.
        </p>
      ) : rows.length > MAX_ROWS ? (
        <p className="text-sm text-red-500">
          {rows.length} combinations is too many to enter. Pick fewer
          parameters.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-secondary/60">
            <table className="w-full text-sm">
              <thead className="bg-secondary/10 text-left text-xs text-description-color">
                <tr>
                  {keyParams.map((p) => (
                    <th key={p.id} className="px-3 py-2 font-semibold">
                      {p.title}
                    </th>
                  ))}
                  <th className="px-3 py-2 font-semibold">Efficacy lm/W</th>
                  {wattageInKeys ? (
                    <th className="px-3 py-2 font-semibold text-right">Lumens</th>
                  ) : (
                    wattages.map((w) => (
                      <th key={w._id} className="px-3 py-2 font-semibold text-right">
                        {optionText(w)}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const ids = row.map((o) => o._id);
                  const raw = efficacyByKey.get(comboKey(ids)) ?? "";
                  const efficacy = Number(raw);
                  const valid = raw !== "" && Number.isFinite(efficacy) && efficacy > 0;
                  const rowWatts = wattageInKeys
                    ? wattsOf(row[keys.indexOf(wattageParamId!)])
                    : null;
                  return (
                    <tr key={comboKey(ids)} className="border-t border-secondary/40">
                      {row.map((o, j) => (
                        <td key={j} className="px-3 py-1.5 whitespace-nowrap">
                          {optionText(o)}
                        </td>
                      ))}
                      <td className="px-3 py-1.5 w-32">
                        <Input
                          value={raw}
                          inputMode="decimal"
                          placeholder="—"
                          onChange={(e) => setEfficacy(ids, e.target.value)}
                          className={raw && !valid ? "border-red-400" : ""}
                        />
                      </td>
                      {wattageInKeys ? (
                        <td className="px-3 py-1.5 text-right tabular-nums text-description-color">
                          {valid && rowWatts
                            ? lumensFrom(rowWatts, efficacy).toLocaleString("en-US")
                            : "—"}
                        </td>
                      ) : (
                        wattages.map((w) => (
                          <td
                            key={w._id}
                            className="px-3 py-1.5 text-right tabular-nums text-description-color"
                          >
                            {valid
                              ? lumensFrom(wattsOf(w)!, efficacy).toLocaleString("en-US")
                              : "—"}
                          </td>
                        ))
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-description-color">
            {filled} of {rows.length} combinations filled. Lumens = wattage ×
            efficacy, rounded to the nearest 10 lm, and appear only on the
            generated datasheet. Combinations left empty print &quot;On
            request&quot;.
          </p>
        </>
      )}
    </div>
  );
}
