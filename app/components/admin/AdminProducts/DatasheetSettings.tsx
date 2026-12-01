"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, Plus, RotateCcw, Save } from "lucide-react";
import { RiDeleteBinLine } from "react-icons/ri";
import AdminSectionCard from "../common/AdminSectionCard";
import AdminButton from "../common/AdminButton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_DATASHEET_TEXT,
  type DatasheetText,
} from "@/app/components/client/product-details/datasheet/datasheetContent";

const serialize = (t: DatasheetText) =>
  JSON.stringify({ ...t, formFields: t.formFields.map((f) => f.trim()).filter(Boolean) });

export default function DatasheetSettings() {
  const [saved, setSaved] = useState<DatasheetText | null>(null);
  const [form, setForm] = useState<DatasheetText>(DEFAULT_DATASHEET_TEXT);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState<Region | null>(null);

  useEffect(() => {
    fetch("/api/admin/products/datasheet-settings")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: DatasheetText) => {
        setSaved(data);
        setForm(data);
      })
      .catch(() => toast.error("Failed to load datasheet settings"));
  }, []);

  const dirty = !!saved && serialize(saved) !== serialize(form);
  const set = <K extends keyof DatasheetText>(key: K, value: DatasheetText[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setField = (i: number, value: string) =>
    set("formFields", form.formFields.map((f, j) => (j === i ? value : f)));
  const moveField = (i: number, to: number) => {
    const next = [...form.formFields];
    const [item] = next.splice(i, 1);
    next.splice(to, 0, item);
    set("formFields", next);
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/products/datasheet-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      const data: DatasheetText = await res.json();
      setSaved(data);
      setForm(data);
      toast.success("Datasheet settings saved");
    } catch {
      toast.error("Failed to save datasheet settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminSectionCard
      title="Datasheet"
      description="Shared text printed on every family's generated datasheet. Spec values come from each family's own data."
      actions={
        <div className="flex items-center gap-3">
          {dirty ? (
            <span className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-700 ring-1 ring-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Unsaved changes
            </span>
          ) : saved ? (
            <span className="flex items-center gap-1.5 text-xs text-description-color">
              <Check size={14} />
              All changes saved
            </span>
          ) : null}
          <AdminButton
            variant="outline"
            icon={RotateCcw}
            onClick={() => setForm(DEFAULT_DATASHEET_TEXT)}
            title="Fill the form with the original wording (not saved until you press Save)"
          >
            Defaults
          </AdminButton>
          <AdminButton icon={Save} onClick={save} disabled={!dirty || saving}>
            {saving ? "Saving…" : "Save"}
          </AdminButton>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-0 lg:self-start">
          <PageMap active={active} onSelect={setActive} text={form} />
          <p className="mt-2 text-center text-[11px] text-description-color">
            Where each text appears on the sheet
          </p>
        </aside>

        <div className="flex flex-col gap-5">
          <Group
            title="Header"
            hint="Top of every datasheet."
            active={active === "title"}
          >
            <Field label="Brand title" hint="Top right, next to the logo.">
              <Input
                value={form.documentTitle}
                onFocus={() => setActive("title")}
                onChange={(e) => set("documentTitle", e.target.value)}
                placeholder="Technical Data Sheet"
              />
            </Field>
          </Group>

          <Group
            title="Left Column"
            hint="Blank lines the specifier fills in, then the installation QR."
            active={active === "form" || active === "install"}
          >
            <Field
              label="Form labels"
              hint="Printed top to bottom with a writing line under each."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setActive("form");
                    set("formFields", [...form.formFields, ""]);
                  }}
                  className="flex items-center gap-1 rounded-full border border-secondary/70 px-2.5 py-1 text-xs text-primary hover:border-primary cursor-pointer"
                >
                  <Plus size={13} />
                  Add label
                </button>
              }
            >
              <div className="flex flex-col divide-y divide-secondary/40 overflow-hidden rounded-lg border border-secondary/60">
                {form.formFields.map((field, i) => (
                  <div
                    key={i}
                    className="group flex items-center gap-2 bg-white px-2 py-1.5 focus-within:bg-cream-background/50"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary/20 text-[11px] text-description-color">
                      {i + 1}
                    </span>
                    <input
                      value={field}
                      onFocus={() => setActive("form")}
                      onChange={(e) => setField(i, e.target.value)}
                      placeholder="Label"
                      className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm outline-none focus:bg-white focus:ring-1 focus:ring-primary/30"
                    />
                    <div className="flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <IconButton
                        label="Move up"
                        disabled={i === 0}
                        onClick={() => moveField(i, i - 1)}
                      >
                        <ArrowUp size={15} />
                      </IconButton>
                      <IconButton
                        label="Move down"
                        disabled={i === form.formFields.length - 1}
                        onClick={() => moveField(i, i + 1)}
                      >
                        <ArrowDown size={15} />
                      </IconButton>
                      <IconButton
                        label="Remove label"
                        danger
                        onClick={() =>
                          set(
                            "formFields",
                            form.formFields.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <RiDeleteBinLine size={15} />
                      </IconButton>
                    </div>
                  </div>
                ))}
                {form.formFields.length === 0 && (
                  <p className="px-3 py-4 text-sm text-description-color">
                    No labels — the left column starts with the QR code.
                  </p>
                )}
              </div>
            </Field>

            <Field
              label="Installation note"
              hint="Under the QR code. Shown only when a family has an installation guide."
              count={form.installationNote.length}
            >
              <Textarea
                rows={2}
                value={form.installationNote}
                onFocus={() => setActive("install")}
                onChange={(e) => set("installationNote", e.target.value)}
              />
            </Field>
          </Group>

          <Group
            title="Legal & Footer"
            hint="Small print on every datasheet."
            active={active === "disclaimer" || active === "footer"}
          >
            <Field
              label="Disclaimer"
              hint="Left column, bottom. Each family can hide it with the eye in its Datasheet popup."
              count={form.disclaimer.length}
            >
              <Textarea
                rows={5}
                value={form.disclaimer}
                onFocus={() => setActive("disclaimer")}
                onChange={(e) => set("disclaimer", e.target.value)}
              />
            </Field>
            <Field
              label="Footer note"
              hint="Centred along the bottom of the page."
              count={form.footerNote.length}
            >
              <Textarea
                rows={3}
                value={form.footerNote}
                onFocus={() => setActive("footer")}
                onChange={(e) => set("footerNote", e.target.value)}
              />
            </Field>
          </Group>
        </div>
      </div>
    </AdminSectionCard>
  );
}

type Region = "title" | "form" | "install" | "disclaimer" | "footer";

function Group({
  title,
  hint,
  active,
  children,
}: {
  title: string;
  hint?: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`overflow-hidden rounded-lg border bg-white transition-[border-color,box-shadow] duration-300 ${
        active
          ? "border-primary/40 shadow-[0_6px_18px_-12px_rgba(10,10,10,0.3)]"
          : "border-secondary/60"
      }`}
    >
      <header className="flex flex-col gap-0.5 border-b border-secondary/60 bg-cream-background/60 px-4 py-3">
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
        {hint && <p className="text-xs text-description-color">{hint}</p>}
      </header>
      <div className="flex flex-col gap-5 p-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  count,
  action,
  children,
}: {
  label: string;
  hint?: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label className="font-bold">{label}</Label>
        {action}
        {count !== undefined && (
          <span className="text-[11px] tabular-nums text-description-color">
            {count} characters
          </span>
        )}
      </div>
      {children}
      {hint && <span className="text-xs text-description-color">{hint}</span>}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  danger,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-30 cursor-pointer ${
        danger
          ? "text-red-400 hover:bg-red-50 hover:text-red-600"
          : "text-description-color hover:bg-secondary/20 hover:text-primary"
      }`}
    >
      {children}
    </button>
  );
}

function PageMap({
  active,
  onSelect,
  text,
}: {
  active: Region | null;
  onSelect: (r: Region) => void;
  text: DatasheetText;
}) {
  const zone = (r: Region) =>
    `absolute cursor-pointer rounded-[3px] border transition-colors duration-200 ${
      active === r
        ? "border-amber-400 bg-amber-200/60"
        : "border-transparent bg-secondary/25 hover:bg-secondary/40"
    }`;
  return (
    <div className="relative mx-auto aspect-[210/297] w-full max-w-[220px] rounded-md border border-secondary/70 bg-white shadow-[0_8px_24px_-16px_rgba(10,10,10,0.4)]">
      <span className="absolute left-[8%] top-[4.5%] text-[8px] font-bold tracking-[0.2em] text-primary">
        BRIGHTON
      </span>
      <button
        type="button"
        aria-label="Brand title"
        onClick={() => onSelect("title")}
        className={`${zone("title")} right-[7%] top-[3.5%] flex h-[4%] w-[40%] items-center justify-end overflow-hidden px-1`}
      >
        <span className="truncate text-[6px] text-description-color">
          {text.documentTitle}
        </span>
      </button>
      <button
        type="button"
        aria-label="Form labels"
        onClick={() => onSelect("form")}
        className={`${zone("form")} left-[7%] top-[12%] flex h-[22%] w-[26%] flex-col justify-around px-1`}
      >
        {text.formFields.slice(0, 6).map((f, i) => (
          <span key={i} className="block border-b border-secondary/70 pb-px text-left text-[5px] text-description-color">
            {f || "…"}
          </span>
        ))}
      </button>
      <button
        type="button"
        aria-label="Installation note"
        onClick={() => onSelect("install")}
        className={`${zone("install")} left-[7%] top-[37%] h-[13%] w-[26%]`}
      >
        <span className="absolute left-1 top-1 h-[55%] w-[55%] rounded-[2px] border border-dashed border-secondary" />
      </button>
      <button
        type="button"
        aria-label="Disclaimer"
        onClick={() => onSelect("disclaimer")}
        className={`${zone("disclaimer")} left-[7%] top-[53%] h-[22%] w-[26%]`}
      />
      <div className="absolute left-[37%] top-[11%] h-[78%] w-px bg-secondary/60" />
      <div className="absolute right-[7%] top-[12%] flex h-[74%] w-[52%] flex-col gap-[6%] p-1">
        <span className="h-[18%] rounded-[2px] bg-secondary/15" />
        <span className="h-[4%] w-1/2 rounded-[2px] bg-secondary/15" />
        <span className="flex-1 rounded-[2px] bg-[repeating-linear-gradient(to_bottom,rgba(0,0,0,0.06)_0_1px,transparent_1px_7px)]" />
      </div>
      <button
        type="button"
        aria-label="Footer note"
        onClick={() => onSelect("footer")}
        className={`${zone("footer")} bottom-[3%] left-[15%] h-[4%] w-[70%]`}
      />
    </div>
  );
}
