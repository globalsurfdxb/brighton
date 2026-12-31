"use client";

import { useEffect, useRef, useState, useId } from "react";
import AdminPageActions from "@/app/components/admin/common/AdminPageActions";
import { AdminPageTitle } from "@/app/components/admin/common/AdminVisitLink";
import {
  DatasheetDataList,
  DatasheetPreview,
} from "@/app/components/admin/AdminProducts/DatasheetPreview";
import {
  datasheetPreviewData,
  type DatasheetSource,
} from "@/app/components/client/product-details/datasheet/prepareDatasheet";
import { buildProductCode } from "@/lib/utils/productCode";
import LumenTableEditor, {
  type LumenFormValue,
  type LumenParam,
} from "@/app/components/admin/AdminProducts/LumenTableEditor";
import AdminButton from "@/app/components/admin/common/AdminButton";
import AdminLoadable from "@/app/components/admin/common/AdminLoadable";
import { ArrowDown, ArrowLeft, ArrowUp, ListOrdered, Maximize2, Plus, Wand2 } from "lucide-react";
import AdminSubmitButton from "@/app/components/admin/common/AdminSubmitButton";
import { useUnsavedChanges } from "@/app/components/admin/common/useUnsavedChanges";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import {
  RiDeleteBinLine,
  RiAddLine,
  RiSearchLine,
  RiCheckLine,
  RiLoader4Line,
  RiSaveLine,
  RiDraggable,
  RiEyeLine,
  RiEyeOffLine,
  RiImageLine,
  RiArrowDownSLine,
} from "react-icons/ri";
import Image from "next/image";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ImageUploader } from "@/components/ui/image-uploader";
import { MultiImageUploader } from "@/components/ui/multi-image-uploader";
import { DOCUMENT_ACCEPT, FileUploader } from "@/components/ui/file-uploader";
import AdminItemContainer from "@/app/components/admin/common/AdminItemContainer";
import { mergeParameterOrder } from "@/lib/utils/parameterOrder";
import { slugify } from "@/lib/utils/slugify";

type ConfigCategory = {
  _id: string;
  title: string;
  previewType: string;
  isCommon?: boolean;
  inCode?: boolean;
};
type ConfigOption = { _id: string; label: string; code: string };
type SubCategoryOption = { _id: string; title: string };
type SpecOption = { _id: string; label: string };
type IconOption = { _id: string; image: string; isCommon?: boolean };

type GallerySource = "thumb" | "hover";
type GalleryImage = { image: string; imageAlt: string; source?: GallerySource };

type VariantRow = {
  code: string;
  label: string;
  wattage: string;
  dimensions: string;
};

const toNumberOrNull = (v: string | number | null | undefined) =>
  v === "" || v === null || v === undefined || Number.isNaN(Number(v))
    ? null
    : Number(v);

const toFormString = (v: unknown) =>
  v === null || v === undefined ? "" : String(v);

type ProductForm = {
  title: string;
  slug: string;
  category: string;
  subCategory: string;
  thumbImage: string;
  thumbImageAlt: string;
  hoverImage: string;
  hoverImageAlt: string;
  showThumbInGallery: boolean;
  showHoverInGallery: boolean;
  productCode: string;
  featured: boolean;
  variants: VariantRow[];
  lumens: LumenFormValue;
  accessories: { group: string; code: string; description: string }[];
  description: string;
  specs: {
    common: { spec: string; enabled: boolean }[];
    custom: { value: string }[];
  };
  images: GalleryImage[];
  photometrics: { image: string; imageAlt: string; name: string }[];
  secondSection: {
    title: string;
    description: string;
    configurations: {
      category: string;
      options: string[];
      defaultOption: string;
      inCode: boolean;
    }[];
    commonConfigurations: {
      category: string;
      enabled: boolean;
      inCode?: boolean;
      position?: number;
    }[];
  };
  thirdSection: {
    title: string;
    hideVariantsTitle: boolean;
    items: {
      title: string;
      hideTitle: boolean;
      items: { key: string; value: string }[];
    }[];
  };
  fourthSection: {
    title: string;
    items: { title: string; link: string; size: string }[];
  }[];
  datasheet: {
    image: string;
    hiddenFields: string[];
    photometric: string[];
    installationGuide: { link: string; size: string };
    icons: {
      common: { icon: string; enabled: boolean }[];
      specific: string[];
    };
  };
};

const defaultValues: ProductForm = {
  title: "",
  slug: "",
  category: "",
  subCategory: "",
  thumbImage: "",
  thumbImageAlt: "",
  hoverImage: "",
  hoverImageAlt: "",
  showThumbInGallery: true,
  showHoverInGallery: true,
  productCode: "",
  featured: false,
  variants: [],
  lumens: { keys: [], entries: [] },
  accessories: [],
  description: "",
  specs: { common: [], custom: [] },
  images: [
    { image: "", imageAlt: "", source: "thumb" },
    { image: "", imageAlt: "", source: "hover" },
  ],
  photometrics: [],
  secondSection: {
    title: "",
    description: "",
    configurations: [],
    commonConfigurations: [],
  },
  thirdSection: {
    title: "",
    hideVariantsTitle: false,
    items: [
      {
        title: "Electrical",
        hideTitle: false,
        items: [
          { key: "Wattage", value: "" },
          { key: "Voltage", value: "" },
          { key: "Current", value: "" },
          { key: "Power Factor", value: "" },
          { key: "THD", value: "" },
          { key: "Dimming", value: "" },
        ],
      },
      {
        title: "Photometric",
        hideTitle: false,
        items: [
          { key: "Beam Angle", value: "" },
          { key: "CCT", value: "" },
          { key: "CRI", value: "" },
          { key: "MacAdam", value: "" },
          { key: "Lumens", value: "" },
        ],
      },
      {
        title: "Protection",
        hideTitle: false,
        items: [
          { key: "IP Rating", value: "" },
          { key: "IK Rating", value: "" },
          { key: "Ambient Temperature", value: "" },
          { key: "Lifetime", value: "" },
          { key: "Warranty", value: "" },
        ],
      },
      {
        title: "General",
        hideTitle: false,
        items: [
          { key: "Materials", value: "" },
          { key: "Cutout", value: "" },
        ],
      },
    ],
  },
  fourthSection: [],
  datasheet: {
    image: "",
    hiddenFields: [],
    photometric: [],
    installationGuide: { link: "", size: "" },
    icons: { common: [], specific: [] },
  },
};

// sentinel for the "no default" choice — the actual stored value stays ""
const NO_DEFAULT_OPTION = "none";

const addIconBtnClass =
  "flex items-center justify-center h-9 w-9 shrink-0 rounded-lg border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 active:scale-95 transition-all cursor-pointer";
const deleteIconBtnClass =
  "flex items-center justify-center h-9 w-9 shrink-0 rounded-lg border border-red-200 bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 active:scale-95 transition-all cursor-pointer";
const deleteIconBtnClassSm =
  "flex items-center justify-center h-8 w-8 shrink-0 rounded-md border border-red-200 bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 active:scale-95 transition-all cursor-pointer";

function Divider({ className = "" }: { className?: string }) {
  return <div className={`h-px w-full bg-secondary ${className}`} />;
}

function FieldGroup({
  title,
  hint,
  actions,
  children,
  focusKey,
  focused,
}: {
  title: string;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  focusKey?: string;
  focused?: boolean;
}) {
  return (
    <section
      data-ds-key={focusKey}
      className={`overflow-hidden rounded-lg border bg-white scroll-my-6 transition-[border-color,box-shadow] duration-300 ${
        focused
          ? "border-amber-400 shadow-[0_0_0_3px_rgba(245,158,11,0.3)]"
          : "border-secondary/60"
      }`}
    >
      <header className="flex items-center justify-between gap-4 border-b border-secondary/60 bg-cream-background/60 px-4 py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-sm font-semibold text-primary">{title}</h3>
          {hint && (
            <p className="text-xs leading-relaxed text-description-color">
              {hint}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </header>
      <div className="flex flex-col gap-4 p-4">{children}</div>
    </section>
  );
}

/** Keep a thumb/hover slot in the gallery exactly when its checkbox is ticked. */
function withGallerySlots(images: GalleryImage[]): GalleryImage[] {
  const missing = (["thumb", "hover"] as const).filter(
    (source) => !images.some((img) => img.source === source),
  );
  return [
    ...missing.map((source) => ({ image: "", imageAlt: "", source })),
    ...images,
  ];
}

function SortableList({
  ids,
  onMove,
  className,
  children,
}: {
  ids: string[];
  onMove: (from: number, to: number) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor));
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onMove(from, to);
  };

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={className}>{children}</div>
      </SortableContext>
    </DndContext>
  );
}

/** Sortable card; `children` receives the drag handle to place in the card. */
function SortableCard({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });

  const handle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className="flex items-center justify-center h-8 w-8 shrink-0 rounded-md text-description-color hover:bg-secondary/20 cursor-grab active:cursor-grabbing touch-none"
      aria-label="Drag to reorder"
    >
      <RiDraggable size={18} />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={className}
    >
      {children(handle)}
    </div>
  );
}

export default function ProductDetailPage() {
  const router = useRouter();
  const params = useParams<{ category: string; id: string }>();
  const isNew = params.id === "new";
  const [loading, setLoading] = useState(!isNew);

  const { register, control, handleSubmit, reset, watch, setValue, getValues } =
    useForm<ProductForm>({ defaultValues });
  const { isDirty, markClean, changes } = useUnsavedChanges(control, getValues);
  const datasheetDirty = changes.some((c) => c.section === "Datasheet");
  const [isSaving, setIsSaving] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [datasheetOpen, setDatasheetOpen] = useState(false);
  const [datasheetFocus, setDatasheetFocus] = useState<string | null>(null);
  const datasheetFocusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusDatasheetField = (key: string) => {
    const el = document.querySelector<HTMLElement>(
      `[data-ds-key="${window.CSS.escape(key)}"]`,
    );
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    setDatasheetFocus(key);
    if (datasheetFocusTimer.current) clearTimeout(datasheetFocusTimer.current);
    datasheetFocusTimer.current = setTimeout(() => setDatasheetFocus(null), 2200);
  };
  const [areaTitle, setAreaTitle] = useState("");
  const [datasheetText, setDatasheetText] = useState<
    DatasheetSource["text"] | null
  >(null);
  const [previewSelection, setPreviewSelection] = useState<
    Record<string, string>
  >({});
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [subCategories, setSubCategories] = useState<SubCategoryOption[]>([]);
  const [configCategories, setConfigCategories] = useState<ConfigCategory[]>(
    [],
  );
  const [commonSpecs, setCommonSpecs] = useState<SpecOption[]>([]);
  const [allIcons, setAllIcons] = useState<IconOption[]>([]);
  const [optionsByCategory, setOptionsByCategory] = useState<
    Record<string, ConfigOption[]>
  >({});
  // per-config-row search term, keyed by the useFieldArray field id
  const [optionSearch, setOptionSearch] = useState<Record<string, string>>(
    {},
  );

  const customSpecsArray = useFieldArray({ control, name: "specs.custom" });
  const imagesArray = useFieldArray({ control, name: "images" });
  const photometricsArray = useFieldArray({ control, name: "photometrics" });
  const configArray = useFieldArray({
    control,
    name: "secondSection.configurations",
  });
  const sectionItemsArray = useFieldArray({
    control,
    name: "thirdSection.items",
  });
  const fourthSectionArray = useFieldArray({
    control,
    name: "fourthSection",
  });
  const variantsArray = useFieldArray({ control, name: "variants" });
  const accessoriesArray = useFieldArray({ control, name: "accessories" });

  const showThumbInGallery = watch("showThumbInGallery");
  const showHoverInGallery = watch("showHoverInGallery");
  const [hoverPickerOpen, setHoverPickerOpen] = useState(false);
  const thumbImage = watch("thumbImage");
  const hoverImage = watch("hoverImage");
  const datasheetImage = watch("datasheet.image");
  const datasheetUsesThumb = !!thumbImage && datasheetImage === thumbImage;
  const previousThumb = useRef(thumbImage);
  useEffect(() => {
    const before = previousThumb.current;
    previousThumb.current = thumbImage;
    if (before && before !== thumbImage && getValues("datasheet.image") === before) {
      setValue("datasheet.image", thumbImage ?? "", { shouldDirty: true });
    }
  }, [thumbImage, getValues, setValue]);
  const resolveCategory = async () => {
    const res = await fetch("/api/admin/products/category");
    const all = await res.json();
    const found = all.find((c: any) => c.slug === params.category);
    if (found) {
      setCategoryId(found._id);
      setAreaTitle(found.title ?? "");
      setValue("category", found._id);
      if (isNew) markClean();
      const subRes = await fetch(
        `/api/admin/products/subcategory?category=${found._id}`,
      );
      setSubCategories(await subRes.json());
    }
  };

  const fetchConfigCategories = async () => {
    const res = await fetch("/api/admin/products/config-category");
    setConfigCategories(await res.json());
  };

  const fetchCommonSpecs = async () => {
    const res = await fetch("/api/admin/products/spec");
    setCommonSpecs(await res.json());
  };

  const fetchIcons = async () => {
    const res = await fetch("/api/admin/products/icon");
    setAllIcons(await res.json());
  };

  const fetchOptionsForCategory = async (configCategoryId: string) => {
    if (optionsByCategory[configCategoryId]) return;
    const res = await fetch(
      `/api/admin/products/config-option?category=${configCategoryId}`,
    );
    const data = await res.json();
    setOptionsByCategory((prev) => ({ ...prev, [configCategoryId]: data }));
  };

  const fetchProduct = async () => {
    try {
      const res = await fetch(`/api/admin/products/${params.id}`);
      if (!res.ok) return toast.error("Failed to load family");
      const data = await res.json();
      reset({
        ...defaultValues,
        ...data,
        category: data.category?._id ?? data.category,
        subCategory: data.subCategory?._id ?? data.subCategory,
        showThumbInGallery: data.showThumbInGallery ?? true,
        showHoverInGallery: data.showHoverInGallery ?? true,
        lumens: {
          keys: (data.lumens?.keys ?? []).map(String),
          entries: (data.lumens?.entries ?? []).map(
            (e: { options?: unknown[]; efficacy?: number }) => ({
              options: (e.options ?? []).map(String),
              efficacy: e.efficacy != null ? String(e.efficacy) : "",
            }),
          ),
        },
        variants: (data.variants ?? []).map((v: Partial<Record<keyof VariantRow, string | number>>) => ({
          code: v.code ?? "",
          label: v.label ?? "",
          wattage: toFormString(v.wattage),
          dimensions: v.dimensions ?? "",
        })),
        accessories: (data.accessories ?? []).map((a: Partial<ProductForm["accessories"][number]>) => ({
          group: a.group ?? "",
          code: a.code ?? "",
          description: a.description ?? "",
        })),
        specs: {
          common: (data.specs?.common ?? []).map((c: any) => ({
            spec: c.spec?._id ?? c.spec,
            enabled: c.enabled,
          })),
          custom: (data.specs?.custom ?? []).map((v: string) => ({ value: v })),
        },
        images: withGallerySlots(
          (data.images ?? []).map((img: any) =>
            typeof img === "string"
              ? { image: img, imageAlt: "" }
              : {
                  image: img.image ?? "",
                  imageAlt: img.imageAlt ?? "",
                  ...(img.source ? { source: img.source } : {}),
                },
          ),
        ),
        photometrics: data.photometrics ?? [],
        secondSection: {
          title: data.secondSection?.title ?? "",
          description: data.secondSection?.description ?? "",
          configurations: (data.secondSection?.configurations ?? []).map(
            (c: any) => ({
              category: c.category?._id ?? c.category,
              options: (c.options ?? []).map((o: any) => o._id ?? o),
              defaultOption: c.defaultOption?._id ?? c.defaultOption ?? "",
              inCode: c.inCode ?? true,
            }),
          ),
          commonConfigurations: (
            data.secondSection?.commonConfigurations ?? []
          ).map((c: any) => ({
            category: c.category?._id ?? c.category,
            enabled: c.enabled,
            ...(typeof c.inCode === "boolean" ? { inCode: c.inCode } : {}),
            ...(typeof c.position === "number" ? { position: c.position } : {}),
          })),
        },
        thirdSection: {
          title: data.thirdSection?.title ?? "",
          hideVariantsTitle: data.thirdSection?.hideVariantsTitle ?? false,
          items: (data.thirdSection?.items?.length > 0
            ? data.thirdSection.items
            : defaultValues.thirdSection.items
          ).map((g: any) => ({ ...g, hideTitle: g.hideTitle ?? false })),
        },
        fourthSection: (Array.isArray(data.fourthSection)
          ? data.fourthSection
          : []
        ).map((tile: any) => ({
          title: tile.title ?? "",
          items: tile.items ?? [],
        })),
        datasheet: {
          image: data.datasheet?.image ?? "",
          hiddenFields: data.datasheet?.hiddenFields ?? [],
          photometric: ([] as string[])
            .concat(data.datasheet?.photometric ?? [])
            .filter(Boolean),
          installationGuide: {
            link: data.datasheet?.installationGuide?.link ?? "",
            size: data.datasheet?.installationGuide?.size ?? "",
          },
          icons: {
            common: (data.datasheet?.icons?.common ?? []).map((c: any) => ({
              icon: c.icon?._id ?? c.icon,
              enabled: c.enabled,
            })),
            specific: (data.datasheet?.icons?.specific ?? []).map(
              (v: any) => v?._id ?? v,
            ),
          },
        },
      });
      markClean();
      // preload options for already-selected config categories
      (data.secondSection?.configurations ?? []).forEach((c: any) => {
        const id = c.category?._id ?? c.category;
        if (id) fetchOptionsForCategory(id);
      });
    } catch (e) {
      console.error(e);
      toast.error("Failed to load family");
    }
  };

  useEffect(() => {
    fetch("/api/admin/products/datasheet-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then(setDatasheetText)
      .catch(() => setDatasheetText(null));
  }, []);

  useEffect(() => {
    resolveCategory();
    fetchConfigCategories();
    fetchCommonSpecs();
    fetchIcons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.category]);

  useEffect(() => {
    configCategories
      .filter((cc) => cc.isCommon)
      .forEach((cc) => fetchOptionsForCategory(cc._id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configCategories]);

  useEffect(() => {
    if (!isNew) fetchProduct().finally(() => setLoading(false));
    else markClean();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const onSubmit = async (formData: ProductForm) => {
    setIsSaving(true);
    try {
      const savedPositions = new Map<string, number>();
      orderedParams
        .filter(
          (o) =>
            o.kind === "common" ||
            !!formData.secondSection.configurations[o.index]?.category,
        )
        .forEach((o, position) => {
          if (o.kind === "common") savedPositions.set(o.item.id, position);
        });
      const lumenKeys = formData.lumens.keys;
      const payload = {
        ...formData,
        lumens: {
          keys: lumenKeys,
          entries: formData.lumens.entries
            .filter(
              (e) =>
                e.options.length === lumenKeys.length &&
                (toNumberOrNull(e.efficacy) ?? 0) > 0,
            )
            .map((e) => ({
              options: e.options,
              efficacy: toNumberOrNull(e.efficacy),
            })),
        },
        variants: formData.variants.map((v) => ({
          code: v.code.trim(),
          label: v.label.trim(),
          wattage: toNumberOrNull(v.wattage),
          dimensions: v.dimensions.trim(),
        })),
        accessories: formData.accessories.map((a) => ({
          group: a.group.trim(),
          code: a.code.trim(),
          description: a.description.trim(),
        })),
        secondSection: {
          ...formData.secondSection,
          // resolve against the live common-category list so newly marked
          // common categories that were never toggled still default to enabled
          commonConfigurations: configCategories
            .filter((cc) => cc.isCommon)
            .map((cc) => {
              const found = formData.secondSection.commonConfigurations.find(
                (c) => c.category === cc._id,
              );
              const position = savedPositions.get(cc._id) ?? found?.position;
              return {
                category: cc._id,
                enabled: found ? found.enabled : true,
                ...(typeof found?.inCode === "boolean" ? { inCode: found.inCode } : {}),
                ...(typeof position === "number" ? { position } : {}),
              };
            }),
        },
        specs: {
          // resolve against the live common-spec list so newly added ones
          // that were never toggled still default to enabled
          common: commonSpecs.map((cs) => {
            const found = formData.specs.common.find(
              (c) => c.spec === cs._id,
            );
            return { spec: cs._id, enabled: found ? found.enabled : true };
          }),
          custom: formData.specs.custom.map((s) => s.value),
        },
        datasheet: {
          image: formData.datasheet.image,
          hiddenFields: formData.datasheet.hiddenFields ?? [],
          // drop picks whose photometric image was since removed
          photometric: formData.photometrics
            .map((p) => p.image)
            .filter((image) => image && formData.datasheet.photometric?.includes(image)),
          installationGuide: formData.datasheet.installationGuide,
          icons: {
            // resolve against the live common-icon list so newly marked
            // common icons that were never toggled still default to enabled
            common: commonIcons.map((ci) => {
              const found = formData.datasheet.icons.common.find(
                (c) => c.icon === ci._id,
              );
              return { icon: ci._id, enabled: found ? found.enabled : true };
            }),
            specific: formData.datasheet.icons.specific,
          },
        },
      };

      const res = isNew
        ? await fetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/admin/products/${params.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) return toast.error(data.error || "Failed to save family");

      toast.success(isNew ? "Family added" : "Family updated");
      markClean();
      if (isNew && data?._id) {
        router.replace(
          `/4dm1n-br1ght0n/products/${params.category}/${data._id}`,
        );
      }
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  };

  const commonConfigCategories = configCategories.filter((cc) => cc.isCommon);
  const optionById = (categoryId: string, optionId: string) =>
    optionsByCategory[categoryId]?.find((o) => o._id === optionId);
  const watchedConfigurations = watch("secondSection.configurations");
  const watchedCommonConfigurations = watch(
    "secondSection.commonConfigurations",
  );
  const enabledCommons = commonConfigCategories
    .map((cc) => {
      const entry = watchedCommonConfigurations?.find(
        (c) => c.category === cc._id,
      );
      return {
        id: cc._id,
        title: cc.title,
        enabled: entry ? entry.enabled : true,
        inCode: entry?.inCode ?? cc.inCode ?? true,
        position: entry?.position,
      };
    })
    .filter((c) => c.enabled);
  const orderedParams = mergeParameterOrder(
    configArray.fields,
    enabledCommons,
    (c) => c.position,
  );
  const lumenParams: LumenParam[] = orderedParams.flatMap((o): LumenParam[] => {
    if (o.kind === "common")
      return [
        {
          id: o.item.id,
          title: o.item.title,
          options: optionsByCategory[o.item.id] ?? [],
        },
      ];
    const c = watchedConfigurations?.[o.index];
    if (!c?.category) return [];
    return [
      {
        id: c.category,
        title:
          configCategories.find((cc) => cc._id === c.category)?.title ?? "",
        options: (c.options ?? [])
          .map((id) => optionById(c.category, id))
          .filter((o): o is ConfigOption => !!o),
      },
    ];
  });
  const wattageParamId = configCategories.find(
    (cc) => slugify(cc.title) === "wattage",
  )?._id;

  const previewConfigs = lumenParams
    .filter((p) => p.options.length)
    .map((p) => {
      const family = (watch("secondSection.configurations") ?? []).find(
        (c) => c?.category === p.id,
      );
      const common = configCategories.find((cc) => cc._id === p.id);
      const commonEntry = watch("secondSection.commonConfigurations")?.find(
        (c) => c.category === p.id,
      );
      const inCode = family
        ? family.inCode !== false
        : (commonEntry?.inCode ?? common?.inCode ?? true);
      const chosen =
        p.options.find((o) => o._id === previewSelection[p.id]) ?? p.options[0];
      return { ...p, inCode, chosen, isSize: slugify(p.title) === "size" };
    });
  const datasheetSource: DatasheetSource = {
    product: {
      name: watch("title") ?? "",
      category: areaTitle,
      description: watch("description") ?? "",
    },
    selectedOptions: previewConfigs.map((c) => ({
      attribute: { id: c.id, label: c.title },
      option: { id: c.chosen._id, code: c.chosen.code ?? "", label: c.chosen.label ?? "" },
    })),
    productCode: buildProductCode(
      watch("productCode") ?? "",
      previewConfigs.map((c) => ({
        code: c.chosen.code ?? "",
        isSize: c.isSize,
        inCode: c.inCode,
      })),
    ),
    summary: previewConfigs
      .map((c) => c.chosen.label)
      .filter(Boolean)
      .join(" - "),
    datasheetImage: watch("datasheet.image") || undefined,
    photometricImages: (watch("photometrics") ?? [])
      .map((p) => p.image)
      .filter((image) => image && (watch("datasheet.photometric") ?? []).includes(image)),
    installationGuideLink: watch("datasheet.installationGuide.link") || undefined,
    icons: {
      common: allIcons
        .filter((i) => i.isCommon)
        .filter((i) => {
          const entry = watch("datasheet.icons.common")?.find(
            (c) => c.icon === i._id,
          );
          return entry ? entry.enabled : true;
        })
        .map((i) => i.image),
      specific: (watch("datasheet.icons.specific") ?? [])
        .map((id) => allIcons.find((i) => i._id === id)?.image ?? "")
        .filter(Boolean),
    },
    lumens: {
      keys: watch("lumens.keys") ?? [],
      entries: (watch("lumens.entries") ?? [])
        .map((e) => ({ options: e.options, efficacy: Number(e.efficacy) }))
        .filter((e) => Number.isFinite(e.efficacy) && e.efficacy > 0),
    },
    hidden: watch("datasheet.hiddenFields") ?? [],
    text: datasheetText,
    variants: (watch("variants") ?? []).map((v) => ({
      wattage: toNumberOrNull(v.wattage),
      dimensions: v.dimensions,
    })),
    technicalSpecs: (watch("thirdSection.items") ?? []).flatMap(
      (g) => g.items ?? [],
    ),
  };
  const fullPreview = datasheetPreviewData({ ...datasheetSource, hidden: [] });
  const datasheetRows = [
    { label: "Family", value: fullPreview.product.name },
    { label: "Code", value: fullPreview.product.code, hideKey: "Code" },
    {
      label: "Description",
      value: fullPreview.product.description,
      hideKey: "Description",
    },
    ...fullPreview.specs.map((row) => ({ ...row, hideKey: row.label })),
    {
      label: "Disclaimer",
      value: fullPreview.disclaimer,
      hideKey: "Disclaimer",
      muted: true,
    },
    {
      label: "Footer note",
      value: fullPreview.operatingNote,
      hideKey: "Footer note",
      muted: true,
    },
  ];
  const datasheetEye = (key: string) => {
    const shown = !(watch("datasheet.hiddenFields") ?? []).includes(key);
    return (
      <EyeToggle
        shown={shown}
        onToggle={() => toggleDatasheetField(key)}
        shownLabel="Shown on the datasheet — click to hide"
        hiddenLabel="Hidden from the datasheet — click to show"
      />
    );
  };
  const toggleDatasheetField = (key: string) => {
    const current = getValues("datasheet.hiddenFields") ?? [];
    setValue(
      "datasheet.hiddenFields",
      current.includes(key)
        ? current.filter((k) => k !== key)
        : [...current, key],
      { shouldDirty: true },
    );
  };
  const commonIcons = allIcons.filter((i) => i.isCommon);
  const nonCommonIcons = allIcons.filter((i) => !i.isCommon);

  let slotCount = 0;
  let hasSizeSuffix = false;
  const orderedSlots = orderedParams.map((o) => {
    const title =
      o.kind === "common"
        ? o.item.title
        : (configCategories.find(
            (cc) => cc._id === watchedConfigurations?.[o.index]?.category,
          )?.title ?? "");
    const inCode =
      o.kind === "common"
        ? o.item.inCode
        : watchedConfigurations?.[o.index]?.inCode !== false;
    if (!inCode) return "";
    if (slugify(title) === "size") {
      hasSizeSuffix = true;
      return "/size";
    }
    return `X${++slotCount}`;
  });
  const slotLabels: string[] = [];
  orderedParams.forEach((o, k) => {
    if (o.kind === "family") slotLabels[o.index] = orderedSlots[k];
  });
  const codeTemplate =
    [
      `BR-${watch("productCode") || "XXX"}`,
      ...orderedSlots.filter((s) => s.startsWith("X")),
    ].join("-") + (hasSizeSuffix ? "/size" : "");
  const moveOrderedParam = (from: number, to: number) => {
    const next = [...orderedParams];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    if (moved.kind === "family") {
      const familyTo = next
        .slice(0, to)
        .filter((o) => o.kind === "family").length;
      configArray.move(moved.index, familyTo);
    }
    const positions = new Map<string, number>();
    next.forEach((o, k) => {
      if (o.kind === "common") positions.set(o.item.id, k);
    });
    const current = getValues("secondSection.commonConfigurations") ?? [];
    const updated = current.map((c) =>
      positions.has(c.category)
        ? { ...c, position: positions.get(c.category) }
        : c,
    );
    positions.forEach((position, category) => {
      if (!updated.some((c) => c.category === category))
        updated.push({ category, enabled: true, position });
    });
    setValue("secondSection.commonConfigurations", updated, {
      shouldDirty: true,
    });
  };
  const watchedCommonSpecs = watch("specs.common");
  const watchedCommonIcons = watch("datasheet.icons.common");
  const watchedPhotometrics = watch("photometrics");
  const watchedImages = watch("images");
  const hoverChoices = (watchedImages ?? []).filter(
    (img) => !img.source && img.image,
  );
  const galleryPositions = (() => {
    const seen = new Set<string>();
    const positions = new Map<string, number>();
    imagesArray.fields.forEach((field, i) => {
      const src = field.source
        ? field.source === "thumb"
          ? showThumbInGallery !== false && thumbImage
          : showHoverInGallery !== false && hoverImage
        : watchedImages?.[i]?.image;
      if (!src || seen.has(src)) return;
      seen.add(src);
      positions.set(field.id, seen.size);
    });
    return positions;
  })();
  const galleryCards = imagesArray.fields
    .map((field, i) => ({ field, i }))
    .filter(
      ({ field }) =>
        !field.source || (field.source === "thumb" ? thumbImage : hoverImage),
    );
  const datasheetPhotometricOptions = (watchedPhotometrics ?? []).filter(
    (p) => p.image,
  );
  const watchedSpecificIcons = watch("datasheet.icons.specific");

  const toggleCommonSpec = (specId: string, enabled: boolean) => {
    const current = getValues("specs.common") ?? [];
    const idx = current.findIndex((c) => c.spec === specId);
    if (idx === -1) {
      setValue("specs.common", [...current, { spec: specId, enabled }]);
    } else {
      const next = [...current];
      next[idx] = { ...next[idx], enabled };
      setValue("specs.common", next);
    }
  };

  const toggleCommonIcon = (iconId: string, enabled: boolean) => {
    const current = getValues("datasheet.icons.common") ?? [];
    const idx = current.findIndex((c) => c.icon === iconId);
    if (idx === -1) {
      setValue("datasheet.icons.common", [
        ...current,
        { icon: iconId, enabled },
      ]);
    } else {
      const next = [...current];
      next[idx] = { ...next[idx], enabled };
      setValue("datasheet.icons.common", next);
    }
  };

  const toggleSpecificIcon = (iconId: string) => {
    const current = getValues("datasheet.icons.specific") ?? [];
    setValue(
      "datasheet.icons.specific",
      current.includes(iconId)
        ? current.filter((id) => id !== iconId)
        : [...current, iconId],
    );
  };

  const updateCommonConfiguration = (
    categoryId: string,
    patch: { enabled?: boolean; inCode?: boolean },
  ) => {
    const current = getValues("secondSection.commonConfigurations") ?? [];
    const idx = current.findIndex((c) => c.category === categoryId);
    const next =
      idx === -1
        ? [...current, { category: categoryId, enabled: true, ...patch }]
        : current.map((c, j) => (j === idx ? { ...c, ...patch } : c));
    setValue("secondSection.commonConfigurations", next, { shouldDirty: true });
  };
  const toggleCommonConfiguration = (categoryId: string, enabled: boolean) =>
    updateCommonConfiguration(categoryId, { enabled });

  return (
    <AdminLoadable loading={loading}>
    <AdminPageTitle title={watch("title") ?? ""} />
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
        {/* Key Details */}
        <AdminItemContainer expansion={false}>
          <div className="border-b border-secondary">
            <Label main>Family Details</Label>
          </div>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup title="Identity">
            <div className="grid grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Family Name</Label>
                <Input
                  {...register("title", { required: true })}
                  placeholder="e.g. Spiro"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Slug</Label>
                <div className="flex items-center gap-2">
                  <Input {...register("slug")} placeholder="Slug" />
                  <AdminButton
                    variant="outline"
                    icon={Wand2}
                    onClick={() => setValue("slug", slugify(watch("title")))}
                  >
                    Generate
                  </AdminButton>
                </div>
              </div>
            </div>
            </FieldGroup>

            <FieldGroup
              title="Classification & Code"
              hint={
                <>
                  Code prefix builds the ordering code (BR-
                  {watch("productCode") || "XXX"} …).
                </>
              }
            >
            <div className="grid grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Category</Label>
                <Controller
                  name="subCategory"
                  control={control}
                  render={({ field }) => (
                    <Select
                      key={subCategories.length > 0 ? "loaded" : "empty"}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="cursor-pointer">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {subCategories.map((sub) => (
                          <SelectItem
                            className="cursor-pointer"
                            key={sub._id}
                            value={sub._id}
                          >
                            {sub.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Code Prefix</Label>
                <Input {...register("productCode")} placeholder="e.g. SPI" />
              </div>
            </div>
            </FieldGroup>

            <FieldGroup title="Card Images">
            <div className="grid grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Thumb Image</Label>
                <Controller
                  name="thumbImage"
                  control={control}
                  render={({ field }) => (
                    <ImageUploader
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                <Input
                  {...register("thumbImageAlt")}
                  placeholder="Thumb Image Alt"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label className="font-bold">Hover Image</Label>
                <Controller
                  name="hoverImage"
                  control={control}
                  render={({ field }) => (
                    <ImageUploader
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                {hoverChoices.length ? (
                  <div className="overflow-hidden rounded-lg border border-secondary/20">
                    <button
                      type="button"
                      onClick={() => setHoverPickerOpen((open) => !open)}
                      aria-expanded={hoverPickerOpen}
                      className="flex w-full items-center gap-2 bg-secondary/5 px-3 py-2 text-left text-sm cursor-pointer transition-colors hover:bg-secondary/10"
                    >
                      <RiImageLine size={16} className="shrink-0" />
                      <span className="flex-1">
                        {hoverPickerOpen
                          ? "Hide Project Images"
                          : "Choose from Project Images"}
                      </span>
                      <span className="text-xs text-description-color">
                        {hoverChoices.length}
                      </span>
                      <RiArrowDownSLine
                        size={18}
                        className={`shrink-0 transition-transform ${hoverPickerOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {hoverPickerOpen ? (
                      <div className="flex flex-col gap-3 p-3">
                        <p className="text-xs text-description-color">
                          Click an image to use it as the hover image. Tiles are
                          cropped to the card shape, as on the website.
                        </p>
                        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                          {hoverChoices.map((img, i) => {
                            const selected = hoverImage === img.image;
                            return (
                              <button
                                key={`${img.image}-${i}`}
                                type="button"
                                onClick={() => {
                                  setValue("hoverImage", img.image, { shouldDirty: true });
                                  if (!getValues("hoverImageAlt"))
                                    setValue("hoverImageAlt", img.imageAlt ?? "", {
                                      shouldDirty: true,
                                    });
                                  setHoverPickerOpen(false);
                                }}
                                aria-pressed={selected}
                                aria-label={`Use ${img.imageAlt || `image ${i + 1}`} as hover image`}
                                className={`group relative aspect-[4/5] overflow-hidden rounded-lg bg-secondary/5 cursor-pointer transition-all ${
                                  selected
                                    ? "ring-2 ring-primary ring-offset-2"
                                    : "ring-1 ring-secondary/20 hover:-translate-y-0.5 hover:shadow-md hover:ring-secondary/50"
                                }`}
                              >
                                <Image
                                  src={img.image}
                                  alt={img.imageAlt || ""}
                                  fill
                                  sizes="160px"
                                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                {selected ? (
                                  <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-white shadow">
                                    <RiCheckLine size={14} />
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <Input
                  {...register("hoverImageAlt")}
                  placeholder="Hover Image Alt"
                />
              </div>
            </div>
            </FieldGroup>

            <FieldGroup title="Visibility">
              <div className="flex items-center gap-2">
                <Controller
                  name="featured"
                  control={control}
                  render={({ field }) => (
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                    />
                  )}
                />
                <Label className="font-bold text-trim">Featured</Label>
              </div>
            </FieldGroup>
          </div>
        </AdminItemContainer>

        {/* First section */}
        <AdminItemContainer>
          <Label main>Overview</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup title="Description">
              <Textarea
                {...register("description")}
                placeholder="Description"
              />
            </FieldGroup>

              <FieldGroup
                title="Product Specific Specs"
                hint="Specs unique to this family only. The product page shows the first 4 specs: these first, then common specs."
                actions={
                  <button
                    type="button"
                    onClick={() => customSpecsArray.append({ value: "" })}
                    className={addIconBtnClass}
                    aria-label="Add spec"
                  >
                    <RiAddLine size={18} />
                  </button>
                }
              >
                {customSpecsArray.fields.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4">
                    {customSpecsArray.fields.map((field, i) => (
                      <div
                        key={field.id}
                        className="flex items-center gap-2 border border-secondary rounded-lg p-2"
                      >
                        <Input
                          {...register(`specs.custom.${i}.value`)}
                          placeholder="Spec"
                        />
                        <button
                          type="button"
                          onClick={() => customSpecsArray.remove(i)}
                          className={deleteIconBtnClassSm}
                          aria-label="Remove spec"
                        >
                          <RiDeleteBinLine size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-description-color">
                    No product-specific specs added yet.
                  </p>
                )}
              </FieldGroup>

              {/* common specs — managed under Products > Master Data, enabled by default */}
              <FieldGroup
                title="Common Specs"
                hint="Managed under Products → Master Data. Untick to exclude from this family."
                actions={
                  <span className="text-xs text-description-color">
                    {commonSpecs.filter((cs) => {
                      const entry = watchedCommonSpecs?.find(
                        (c) => c.spec === cs._id,
                      );
                      return entry ? entry.enabled : true;
                    }).length}{" "}
                    of {commonSpecs.length} enabled
                  </span>
                }
              >
                {commonSpecs.length === 0 ? (
                  <p className="text-sm text-description-color">
                    No common specs added yet. Add some under Products →
                    Master Data.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {commonSpecs.map((cs) => {
                      const entry = watchedCommonSpecs?.find(
                        (c) => c.spec === cs._id,
                      );
                      const enabled = entry ? entry.enabled : true;
                      return (
                        <button
                          key={cs._id}
                          type="button"
                          onClick={() => toggleCommonSpec(cs._id, !enabled)}
                          className={`flex items-center gap-1.5 text-sm rounded-md px-3 py-1.5 border transition-all cursor-pointer ${
                            enabled
                              ? "bg-primary text-white border-primary"
                              : "border-secondary/60 text-description-color hover:border-primary/50"
                          }`}
                        >
                          {enabled && <RiCheckLine size={14} />}
                          {cs.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </FieldGroup>

            <FieldGroup
              title="Images"
              hint="Product gallery in website order. Numbers show the position; drag to reorder."
              actions={
                <button
                  type="button"
                  onClick={() => imagesArray.append({ image: "", imageAlt: "" })}
                  className={addIconBtnClass}
                  aria-label="Add image"
                >
                  <RiAddLine size={18} />
                </button>
              }
            >
              <MultiImageUploader
                onUpload={(urls) =>
                  urls.forEach((url) =>
                    imagesArray.append({ image: url, imageAlt: "" }),
                  )
                }
              />
              <SortableList
                ids={galleryCards.map(({ field }) => field.id)}
                onMove={(from, to) =>
                  imagesArray.move(galleryCards[from].i, galleryCards[to].i)
                }
                className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4"
              >
                {galleryCards.map(({ field, i }) => {
                  const slot = field.source;
                  const shown = slot
                    ? slot === "thumb"
                      ? showThumbInGallery !== false
                      : showHoverInGallery !== false
                    : true;
                  const src = slot
                    ? slot === "thumb"
                      ? thumbImage
                      : hoverImage
                    : watchedImages?.[i]?.image;
                  const position = galleryPositions.get(field.id) ?? 0;
                  return (
                    <SortableCard
                      key={field.id}
                      id={field.id}
                      className="group/card flex flex-col overflow-hidden rounded-xl border border-secondary/20 bg-white shadow-sm transition-shadow hover:shadow-md"
                    >
                      {(handle) => (
                        <>
                          <div className="relative aspect-square w-full bg-secondary/5">
                            {src ? (
                              <Image
                                src={src}
                                alt={slot ? "" : watchedImages?.[i]?.imageAlt || ""}
                                fill
                                sizes="(min-width: 1280px) 20vw, (min-width: 768px) 30vw, 45vw"
                                className={`object-cover transition-opacity ${shown ? "" : "opacity-40 grayscale"}`}
                              />
                            ) : (
                              <div className="absolute inset-0 overflow-auto p-2 pt-12">
                                <Controller
                                  name={`images.${i}.image`}
                                  control={control}
                                  render={({ field: image }) => (
                                    <ImageUploader
                                      value={image.value}
                                      onChange={image.onChange}
                                    />
                                  )}
                                />
                              </div>
                            )}
                            <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-white/90 shadow-sm backdrop-blur">
                                  {handle}
                                </span>
                                {position ? (
                                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/90 px-1.5 text-xs font-semibold shadow-sm backdrop-blur">
                                    {position}
                                  </span>
                                ) : null}
                                {slot ? (
                                  <span className="rounded-full bg-black/75 px-2 py-0.5 text-xs font-medium text-white shadow-sm backdrop-blur">
                                    {slot === "thumb" ? "Thumb image" : "Hover image"}
                                  </span>
                                ) : src && src === hoverImage ? (
                                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white shadow-sm">
                                    Hover
                                  </span>
                                ) : null}
                              </div>
                              {slot ? null : (
                                <button
                                  type="button"
                                  onClick={() => imagesArray.remove(i)}
                                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-red-500 shadow-sm backdrop-blur transition-all cursor-pointer hover:bg-red-500 hover:text-white md:opacity-0 md:group-hover/card:opacity-100 focus-visible:opacity-100"
                                  aria-label="Remove image"
                                  title="Remove image"
                                >
                                  <RiDeleteBinLine size={15} />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5 p-3">
                            {slot ? (
                              <>
                                <Controller
                                  name={slot === "thumb" ? "showThumbInGallery" : "showHoverInGallery"}
                                  control={control}
                                  render={({ field: show }) => (
                                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                                      <input
                                        type="checkbox"
                                        className="size-4"
                                        checked={show.value !== false}
                                        onChange={(e) => show.onChange(e.target.checked)}
                                      />
                                      Show in product images
                                    </label>
                                  )}
                                />
                                <p className="text-xs text-description-color">
                                  Changed under Card Images
                                </p>
                              </>
                            ) : (
                              <Input
                                {...register(`images.${i}.imageAlt`)}
                                placeholder="Alt text"
                                className="h-8 text-sm"
                              />
                            )}
                          </div>
                        </>
                      )}
                    </SortableCard>
                  );
                })}
              </SortableList>
            </FieldGroup>

            <FieldGroup
              title="Photometric Images"
              actions={
                <button
                  type="button"
                  onClick={() =>
                    photometricsArray.append({
                      image: "",
                      imageAlt: "",
                      name: "",
                    })
                  }
                  className={addIconBtnClass}
                  aria-label="Add photometric image"
                >
                  <RiAddLine size={18} />
                </button>
              }
            >
              {photometricsArray.fields.length > 0 ? (
                <SortableList
                  ids={photometricsArray.fields.map((f) => f.id)}
                  onMove={photometricsArray.move}
                  className="grid grid-cols-2 lg:grid-cols-4 gap-4"
                >
                  {photometricsArray.fields.map((field, i) => (
                    <SortableCard
                      key={field.id}
                      id={field.id}
                      className="flex flex-col gap-2 p-2 rounded-lg border border-secondary/20"
                    >
                      {(handle) => (
                        <>
                          {handle}
                          <Controller
                            name={`photometrics.${i}.image`}
                            control={control}
                            render={({ field }) => (
                              <ImageUploader
                                value={field.value}
                                onChange={field.onChange}
                              />
                            )}
                          />
                          <Input
                            {...register(`photometrics.${i}.name`)}
                            placeholder="Name"
                          />
                          <Input
                            {...register(`photometrics.${i}.imageAlt`)}
                            placeholder="Image Alt"
                          />
                          <button
                            type="button"
                            onClick={() => photometricsArray.remove(i)}
                            className="flex items-center justify-center gap-1 text-xs rounded-md py-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <RiDeleteBinLine size={14} />
                            Remove
                          </button>
                        </>
                      )}
                    </SortableCard>
                  ))}
                </SortableList>
              ) : (
                <p className="text-sm text-description-color">
                  No photometric images added yet.
                </p>
              )}
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Code Legend &amp; Configurator</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup title="Heading">
            <div className="flex flex-col gap-2">
              <Label className="font-bold">Title</Label>
              <Input {...register("secondSection.title")} placeholder="Title" />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="font-bold">Description</Label>
              <Textarea
                {...register("secondSection.description")}
                placeholder="Description"
              />
            </div>
            </FieldGroup>

            {/* common config categories — managed under Products > Configuration, enabled by default */}
            <FieldGroup
              title="Common Configurations"
              hint="Includes the category and every one of its current options; click a name to exclude it from this family; the eye sets whether it prints in the code."
              actions={
                <span className="text-xs text-description-color">
                  {
                    commonConfigCategories.filter((cc) => {
                      const entry = watchedCommonConfigurations?.find(
                        (c) => c.category === cc._id,
                      );
                      return entry ? entry.enabled : true;
                    }).length
                  }{" "}
                  of {commonConfigCategories.length} enabled
                </span>
              }
            >
              {commonConfigCategories.length === 0 ? (
                <p className="text-sm text-description-color">
                  No common config categories added yet. Add some under
                  Products → Configuration.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {commonConfigCategories.map((cc) => {
                    const entry = watchedCommonConfigurations?.find(
                      (c) => c.category === cc._id,
                    );
                    const enabled = entry ? entry.enabled : true;
                    const inCode = entry?.inCode ?? cc.inCode ?? true;
                    return (
                      <div key={cc._id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          toggleCommonConfiguration(cc._id, !enabled)
                        }
                        className={`flex items-center gap-1.5 text-sm rounded-md px-3 py-1.5 border transition-all cursor-pointer ${
                          enabled
                            ? "bg-primary text-white border-primary"
                            : "border-secondary/60 text-description-color hover:border-primary/50"
                        }`}
                      >
                        {enabled && <RiCheckLine size={14} />}
                        {cc.title}
                      </button>
                      {enabled && (
                        <EyeToggle
                          shown={inCode}
                          onToggle={() =>
                            updateCommonConfiguration(cc._id, { inCode: !inCode })
                          }
                          shownLabel="In code — click to hide from code"
                          hiddenLabel="Not in code (description only) — click to add to code"
                        />
                      )}
                      </div>
                    );
                  })}
                </div>
              )}
            </FieldGroup>

            <FieldGroup
              title="Parameters"
              hint="Use Order to set the sequence of parameters and common configurations. The order sets the code slots X1, X2 … on the product page and datasheet. A closed eye keeps a parameter out of the code but in the description and datasheet."
              actions={
                <div className="flex items-center gap-2">
                <AdminButton
                  variant="outline"
                  icon={ListOrdered}
                  onClick={() => setOrderOpen(true)}
                  disabled={orderedParams.length < 2}
                >
                  Order
                </AdminButton>
                <AdminButton
                  icon={Plus}
                  onClick={() =>
                    configArray.append({
                      category: "",
                      options: [],
                      defaultOption: "",
                      inCode: true,
                    })
                  }
                >
                  Add Parameter
                </AdminButton>
                </div>
              }
            >

              <Dialog open={orderOpen} onOpenChange={setOrderOpen}>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Parameter order</DialogTitle>
                    <DialogDescription>
                      Move parameters and common configurations up or down, or
                      drag a row. The order sets the code slots X1, X2 … and the
                      sequence on the product page and datasheet.
                    </DialogDescription>
                  </DialogHeader>
                  <SortableList
                    ids={orderedParams.map((o) =>
                      o.kind === "family" ? o.item.id : `common:${o.item.id}`,
                    )}
                    onMove={moveOrderedParam}
                    className="flex flex-col gap-2"
                  >
                    {orderedParams.map((o, i) => {
                      const sortId =
                        o.kind === "family" ? o.item.id : `common:${o.item.id}`;
                      const title =
                        o.kind === "common"
                          ? o.item.title
                          : configCategories.find(
                              (cc) =>
                                cc._id ===
                                watchedConfigurations?.[o.index]?.category,
                            )?.title || "Untitled parameter";
                      const last = i === orderedParams.length - 1;
                      return (
                        <SortableCard
                          key={sortId}
                          id={sortId}
                          className="flex items-center gap-2 rounded-lg border border-secondary/60 bg-white px-2 py-1.5"
                        >
                          {(handle) => (
                            <>
                              {handle}
                              <span className="w-12 shrink-0 text-center font-mono text-xs text-description-color">
                                {orderedSlots[i] || "—"}
                              </span>
                              <span className="flex-1 truncate text-sm">
                                {title}
                              </span>
                              {o.kind === "common" && (
                                <span className="shrink-0 rounded-md border border-secondary/60 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-description-color">
                                  Common
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => moveOrderedParam(i, i - 1)}
                                disabled={i === 0}
                                aria-label={`Move ${title} up`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-description-color hover:bg-secondary/20 hover:text-primary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                              >
                                <ArrowUp size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveOrderedParam(i, i + 1)}
                                disabled={last}
                                aria-label={`Move ${title} down`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-description-color hover:bg-secondary/20 hover:text-primary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                              >
                                <ArrowDown size={16} />
                              </button>
                            </>
                          )}
                        </SortableCard>
                      );
                    })}
                  </SortableList>
                  <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2 font-mono text-sm">
                    {codeTemplate}
                  </div>
                  <div className="flex justify-end">
                    <AdminButton onClick={() => setOrderOpen(false)}>
                      Done
                    </AdminButton>
                  </div>
                </DialogContent>
              </Dialog>

              <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-3 flex flex-col gap-1">
                <span className="text-xs text-description-color">
                  Code template (as in the client&apos;s Code Legend)
                </span>
                <span className="font-mono text-sm">
                  {codeTemplate}
                </span>
                <span className="text-xs text-description-color">
                  Parameters and common configurations with the eye open fill
                  slots X1, X2 … in the sequence set under Order. Closed-eye
                  parameters stay selectable and appear in the description and
                  datasheet, but not in the code. Size is printed as a suffix
                  (/O1, /H400).
                </span>
              </div>

              <SortableList
                ids={configArray.fields.map((f) => f.id)}
                onMove={configArray.move}
                className="flex flex-col gap-4"
              >
              {configArray.fields.map((field, i) => {
                const selectedConfigCategory = watch(
                  `secondSection.configurations.${i}.category`,
                );
                const selectedOptions =
                  watch(`secondSection.configurations.${i}.options`) ?? [];
                const availableOptions = selectedConfigCategory
                  ? (optionsByCategory[selectedConfigCategory] ?? [])
                  : [];
                const searchTerm = optionSearch[field.id] ?? "";
                const filteredOptions = searchTerm
                  ? availableOptions.filter((opt) =>
                      `${opt.code} ${opt.label}`
                    .toLowerCase()
                    .includes(searchTerm.toLowerCase()),
                    )
                  : availableOptions;

                // categories already picked in OTHER rows — hide them from
                // this row's dropdown so the same category can't be added twice
                const usedElsewhere = new Set(
                  (watchedConfigurations ?? [])
                    .filter((_, idx) => idx !== i)
                    .map((c) => c?.category)
                    .filter(Boolean),
                );
                const selectableConfigCategories = configCategories.filter(
                  (cc) =>
                    cc._id === selectedConfigCategory ||
                    (!cc.isCommon && !usedElsewhere.has(cc._id)),
                );

                return (
                  <SortableCard
                    key={field.id}
                    id={field.id}
                    className="flex flex-col gap-4 rounded-lg border border-secondary/60 bg-cream-background/30 p-5"
                  >
                    {() => (
                    <>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`w-10 shrink-0 text-center rounded-md border px-2 py-1.5 font-mono text-xs ${
                          slotLabels[i]
                            ? "border-primary/40 text-primary"
                            : "border-secondary/60 text-description-color"
                        }`}
                        title={
                          slotLabels[i]
                            ? "Code slot"
                            : "Not in code"
                        }
                      >
                        {slotLabels[i] || "—"}
                      </span>
                      <div className="flex-1">
                        <Controller
                          name={`secondSection.configurations.${i}.category`}
                          control={control}
                          render={({ field }) => (
                            <Select
                              value={field.value}
                              onValueChange={(val) => {
                                field.onChange(val);
                                fetchOptionsForCategory(val);
                                setValue(
                                  `secondSection.configurations.${i}.options`,
                                  [],
                                );
                                setValue(
                                  `secondSection.configurations.${i}.defaultOption`,
                                  "",
                                );
                              }}
                            >
                              <SelectTrigger className="cursor-pointer">
                                <SelectValue placeholder="Select config category" />
                              </SelectTrigger>
                              <SelectContent>
                                {selectableConfigCategories.length > 0 ? (
                                  selectableConfigCategories.map((cc) => (
                                    <SelectItem
                                      className="cursor-pointer"
                                      key={cc._id}
                                      value={cc._id}
                                    >
                                      {cc.title}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <div className="px-2 py-1.5 text-sm text-description-color">
                                    All categories already added
                                  </div>
                                )}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>
                      <Controller
                        name={`secondSection.configurations.${i}.inCode`}
                        control={control}
                        render={({ field }) => (
                          <EyeToggle
                            shown={field.value !== false}
                            onToggle={() => field.onChange(field.value === false)}
                            shownLabel="In code — click to hide from code"
                            hiddenLabel="Not in code (description only) — click to add to code"
                          />
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => configArray.remove(i)}
                        className={deleteIconBtnClass}
                        aria-label="Remove configuration"
                      >
                        <RiDeleteBinLine size={18} />
                      </button>
                    </div>

                    {selectedConfigCategory && (
                      <>
                        <Divider />

                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-3">
                            <Label className="text-sm">Options</Label>
                            <span className="text-xs text-description-color">
                              {selectedOptions.length} selected
                            </span>
                          </div>

                          {availableOptions.length > 5 && (
                            <div className="relative">
                              <RiSearchLine
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-description-color"
                              />
                              <Input
                                value={searchTerm}
                                onChange={(e) =>
                                  setOptionSearch((prev) => ({
                                    ...prev,
                                    [field.id]: e.target.value,
                                  }))
                                }
                                placeholder="Search options..."
                                className="pl-9"
                              />
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                            {filteredOptions.length > 0 ? (
                              filteredOptions.map((opt) => {
                                const isChecked = selectedOptions.includes(
                                  opt._id,
                                );
                                return (
                                  <button
                                    key={opt._id}
                                    type="button"
                                    onClick={() => {
                                      const next = isChecked
                                        ? selectedOptions.filter(
                                            (o) => o !== opt._id,
                                          )
                                        : [...selectedOptions, opt._id];
                                      setValue(
                                        `secondSection.configurations.${i}.options`,
                                        next,
                                      );

                                      // clear the default back to "no default"
                                      // if the option it pointed to was removed
                                      const currentDefault = watch(
                                        `secondSection.configurations.${i}.defaultOption`,
                                      );
                                      if (isChecked && currentDefault === opt._id) {
                                        setValue(
                                          `secondSection.configurations.${i}.defaultOption`,
                                          "",
                                        );
                                      }
                                    }}
                                    className={`text-sm rounded-md px-3 py-1.5 border transition-all cursor-pointer ${
                                      isChecked
                                        ? "bg-primary text-white border-primary"
                                        : "border-secondary/60 hover:border-primary/50"
                                    }`}
                                  >
                                    {opt.code && opt.code !== opt.label && (
                                      <span className="font-mono opacity-70 mr-1.5">
                                        {opt.code}
                                      </span>
                                    )}
                                    {opt.label}
                                  </button>
                                );
                              })
                            ) : (
                              <p className="text-sm text-description-color py-1">
                                No options match “{searchTerm}”.
                              </p>
                            )}
                          </div>
                        </div>

                        {selectedOptions.length > 0 && (
                          <div className="flex flex-col gap-2">
                            <Label className="text-sm">Default Option</Label>
                            <Controller
                              name={`secondSection.configurations.${i}.defaultOption`}
                              control={control}
                              render={({ field }) => (
                                <Select
                                  value={field.value || NO_DEFAULT_OPTION}
                                  onValueChange={(val) =>
                                    field.onChange(
                                      val === NO_DEFAULT_OPTION ? "" : val,
                                    )
                                  }
                                >
                                  <SelectTrigger className="cursor-pointer">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem
                                      className="cursor-pointer"
                                      value={NO_DEFAULT_OPTION}
                                    >
                                      No default option needed
                                    </SelectItem>
                                    {availableOptions
                                      .filter((o) =>
                                        selectedOptions.includes(o._id),
                                      )
                                      .map((o) => (
                                        <SelectItem
                                          className="cursor-pointer"
                                          key={o._id}
                                          value={o._id}
                                        >
                                          {o.code && o.code !== o.label
                                            ? `${o.code} · ${o.label}`
                                            : o.label}
                                        </SelectItem>
                                      ))}
                                  </SelectContent>
                                </Select>
                              )}
                            />
                          </div>
                        )}
                      </>
                    )}
                    </>
                    )}
                  </SortableCard>
                );
              })}
              </SortableList>
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Lumens</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup
              title="Efficacy Table"
              hint="Lumens are printed only on the generated datasheet: selected wattage × the efficacy of the selected combination (e.g. CRI 80 + 2700K = 85 lm/W → 10W gives 850 lm)."
            >
              <Controller
                name="lumens"
                control={control}
                render={({ field }) => (
                  <LumenTableEditor
                    params={lumenParams}
                    wattageParamId={wattageParamId}
                    value={field.value ?? { keys: [], entries: [] }}
                    onChange={field.onChange}
                  />
                )}
              />
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Luminaires (Variants)</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup
              title="Luminaires"
              hint="One row per luminaire on the client's Luminaires sheet. Rows show as the Variants table on the product page; the eye shows or hides its “Variants” title."
              actions={
              <div className="flex items-center gap-2">
              <Controller
                name="thirdSection.hideVariantsTitle"
                control={control}
                render={({ field }) => (
                  <EyeToggle
                    shown={!field.value}
                    onToggle={() => field.onChange(!field.value)}
                    shownLabel="Title shown on product page — click to hide"
                    hiddenLabel="Title hidden on product page — click to show"
                  />
                )}
              />
              <AdminButton
                icon={Plus}
                onClick={() =>
                  variantsArray.append({
                    code: "",
                    label: "",
                    wattage: "",
                    dimensions: "",
                  })
                }
              >
                Add Luminaire
              </AdminButton>
              </div>
              }
            >
            {variantsArray.fields.length > 0 && (
              <div className="grid grid-cols-[1.4fr_1.6fr_0.6fr_1.8fr_auto] gap-2 text-xs font-bold text-description-color">
                <span>Code</span>
                <span>Variant</span>
                <span>W</span>
                <span>Dimensions</span>
                <span className="w-9" />
              </div>
            )}
            {variantsArray.fields.map((field, i) => {
              return (
                <div
                  key={field.id}
                  className="grid grid-cols-[1.4fr_1.6fr_0.6fr_1.8fr_auto] gap-2 items-center"
                >
                  <Input {...register(`variants.${i}.code`)} placeholder="BR-SPI 10 R S X X X X" />
                  <Input {...register(`variants.${i}.label`)} placeholder="10W" />
                  <Input {...register(`variants.${i}.wattage`)} inputMode="decimal" placeholder="10" />
                  <Input {...register(`variants.${i}.dimensions`)} placeholder="D 75 × H 100 mm" />
                  <button
                    type="button"
                    onClick={() => variantsArray.remove(i)}
                    className={deleteIconBtnClass}
                    aria-label="Remove luminaire"
                  >
                    <RiDeleteBinLine size={18} />
                  </button>
                </div>
              );
            })}
            {variantsArray.fields.length === 0 && (
              <p className="text-sm text-description-color">
                No luminaires added yet.
              </p>
            )}
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Accessories</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup
              title="Accessories"
              hint="Items sold separately, from the client's Accessories sheet (drivers, reflectors, kits)."
              actions={
              <AdminButton
                icon={Plus}
                onClick={() =>
                  accessoriesArray.append({ group: "", code: "", description: "" })
                }
              >
                Add Accessory
              </AdminButton>
              }
            >
            {accessoriesArray.fields.length > 0 && (
              <div className="grid grid-cols-[1fr_1.2fr_2.4fr_auto] gap-2 text-xs font-bold text-description-color">
                <span>Group</span>
                <span>Code</span>
                <span>Description</span>
                <span className="w-9" />
              </div>
            )}
            {accessoriesArray.fields.map((field, i) => (
              <div
                key={field.id}
                className="grid grid-cols-[1fr_1.2fr_2.4fr_auto] gap-2 items-center"
              >
                <Input {...register(`accessories.${i}.group`)} placeholder="Drivers" />
                <Input {...register(`accessories.${i}.code`)} placeholder="BR-SPI-DR-DALI-10" />
                <Input {...register(`accessories.${i}.description`)} placeholder="Description" />
                <button
                  type="button"
                  onClick={() => accessoriesArray.remove(i)}
                  className={deleteIconBtnClass}
                  aria-label="Remove accessory"
                >
                  <RiDeleteBinLine size={18} />
                </button>
              </div>
            ))}
            {accessoriesArray.fields.length === 0 && (
              <p className="text-sm text-description-color">
                No accessories added yet.
              </p>
            )}
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Technical Specification</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup title="Heading">
              <Input {...register("thirdSection.title")} placeholder="Title" />
            </FieldGroup>

            <FieldGroup
              title="Items"
              actions={
                <AdminButton
                  icon={Plus}
                  onClick={() =>
                    sectionItemsArray.append({ title: "", hideTitle: false, items: [] })
                  }
                >
                  Add Item
                </AdminButton>
              }
            >
              {sectionItemsArray.fields.map((field, i) => (
                <ThirdSectionItem
                  key={field.id}
                  control={control}
                  register={register}
                  index={i}
                  onRemove={() => sectionItemsArray.remove(i)}
                />
              ))}
              {sectionItemsArray.fields.length === 0 && (
                <p className="text-sm text-description-color">
                  No items added yet.
                </p>
              )}
            </FieldGroup>
          </div>
        </AdminItemContainer>

        <AdminItemContainer>
          <Label main>Downloads</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup
              title="Tiles"
              actions={
                <AdminButton
                  icon={Plus}
                  onClick={() =>
                    fourthSectionArray.append({ title: "", items: [] })
                  }
                >
                  Add Tile
                </AdminButton>
              }
            >
              {fourthSectionArray.fields.map((field, i) => (
                <FourthSectionTile
                  key={field.id}
                  control={control}
                  register={register}
                  setValue={setValue}
                  getValues={getValues}
                  watch={watch}
                  index={i}
                  onRemove={() => fourthSectionArray.remove(i)}
                />
              ))}
            {fourthSectionArray.fields.length === 0 && (
              <p className="text-sm text-description-color">
                No tiles added yet.
              </p>
            )}
            </FieldGroup>
          </div>
        </AdminItemContainer>

        {/* Datasheet */}
        <button
          type="button"
          onClick={() => setDatasheetOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border border-secondary/60 bg-white text-left shadow-[0_1px_2px_rgba(10,10,10,0.04)] transition-[border-color,box-shadow] duration-300 hover:border-secondary hover:bg-cream-background/40 hover:shadow-[0_6px_18px_-12px_rgba(10,10,10,0.2)] cursor-pointer"
        >
          <div className="min-w-0 flex-1 pointer-events-none">
            <Label main>Datasheet</Label>
          </div>
          <span
            aria-hidden
            className="mr-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-secondary/70 bg-white text-description-color"
          >
            <Maximize2 className="h-4 w-4" />
          </span>
        </button>

        <Dialog open={datasheetOpen} onOpenChange={setDatasheetOpen}>
          <DialogContent
            className="flex h-[99vh] max-h-[99vh] w-[99vw] max-w-[99vw] flex-col gap-0 overflow-hidden p-0"
            closeClassName="top-[10px] border-white/30 bg-white/10 text-white shadow-none hover:border-white hover:bg-white hover:text-primary focus-visible:ring-white/30"
          >
            <DialogHeader className="h-14 shrink-0 flex-row items-center gap-3 space-y-0 border-b-0 bg-primary px-5 py-0 pb-0 pr-16">
              <DialogTitle className="text-base text-white">
                Datasheet{watch("title") ? ` — ${watch("title")}` : ""}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Edit and preview this family&apos;s datasheet.
              </DialogDescription>
              <div className="ml-auto flex items-center gap-3">
                {datasheetDirty ? (
                  <span className="flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1 text-xs text-amber-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    Unsaved changes
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs text-white/50">
                    <RiCheckLine size={14} />
                    All changes saved
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSubmit(onSubmit)}
                  disabled={!isDirty || isSaving}
                  title="Saves the family, including any other unsaved edits on this page"
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13.5px] font-medium text-primary transition-[background-color,transform,opacity] duration-200 hover:bg-white/85 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                >
                  {isSaving ? (
                    <RiLoader4Line className="animate-spin" size={16} />
                  ) : (
                    <RiSaveLine size={16} />
                  )}
                  {isSaving ? "Saving…" : "Save"}
                </button>
              </div>
            </DialogHeader>
          <div className="flex min-h-0 flex-1 gap-4 p-3">
          <div className="min-w-0 flex-1 overflow-y-auto pr-2">
          <div className="flex flex-col gap-5 [&>*]:shrink-0">
            <FieldGroup
              title="Preview Selection"
              hint="Pick the options the preview is generated with. Visitors make their own selection on the website; this only drives the preview."
            >
              {previewConfigs.length === 0 ? (
                <p className="text-sm text-description-color">
                  Add parameters to the configurator to preview a configured
                  datasheet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {previewConfigs.map((c) => (
                    <div key={c.id} className="flex flex-col gap-1.5">
                      <Label className="text-xs text-description-color">
                        {c.title}
                      </Label>
                      <Select
                        value={c.chosen._id}
                        onValueChange={(val) =>
                          setPreviewSelection((prev) => ({ ...prev, [c.id]: val }))
                        }
                      >
                        <SelectTrigger className="cursor-pointer w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {c.options.map((o) => (
                            <SelectItem
                              className="cursor-pointer"
                              key={o._id}
                              value={o._id}
                            >
                              {o.label || o.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </FieldGroup>

            <FieldGroup
              title="On the Datasheet"
              hint="Built from this family's selected options, Lumens, Luminaires and Technical Specification panels. Use the eye to hide a field. Shared text (disclaimer, footer, labels) is edited under Products → Master Data → Datasheet."
            >
              <DatasheetDataList
                rows={datasheetRows}
                hidden={watch("datasheet.hiddenFields") ?? []}
                onToggle={toggleDatasheetField}
                focusKey={datasheetFocus}
              />
            </FieldGroup>

            <FieldGroup
              title="Datasheet Image"
              focusKey="Datasheet image"
              focused={datasheetFocus === "Datasheet image"}
              hint="Shown beside the dimension drawing. Tick “Use the thumb image” to show the card's thumb image. The eye hides the image and the drawing from the datasheet."
              actions={datasheetEye("Datasheet image")}
            >
              <div className="flex items-center gap-2">
                <input
                  id="datasheet-use-thumb"
                  type="checkbox"
                  className="size-4"
                  checked={datasheetUsesThumb}
                  disabled={!thumbImage}
                  onChange={(e) =>
                    setValue(
                      "datasheet.image",
                      e.target.checked ? thumbImage : "",
                      { shouldDirty: true },
                    )
                  }
                />
                <Label htmlFor="datasheet-use-thumb" className="text-trim">
                  Use the thumb image
                  {!thumbImage && " (upload a thumb image under Card Images first)"}
                </Label>
              </div>
              {datasheetUsesThumb ? (
                <div className="flex h-48 items-center justify-center rounded-lg border border-secondary/60 bg-cream-background/40 p-3">
                  <img
                    src={thumbImage}
                    alt="Thumb image used on the datasheet"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <Controller
                  name="datasheet.image"
                  control={control}
                  render={({ field }) => (
                    <ImageUploader value={field.value} onChange={field.onChange} />
                  )}
                />
              )}
            </FieldGroup>

            <FieldGroup
              title="Photometric"
              focusKey="Photometric"
              focused={datasheetFocus === "Photometric"}
              actions={datasheetEye("Photometric")}
              hint="Shown side by side under the specifications on the generated datasheet PDF. Tick one or more of this product's Photometric Images above."
            >
              <Controller
                name="datasheet.photometric"
                control={control}
                render={({ field }) => {
                  const chosen = field.value ?? [];
                  const toggle = (image: string) =>
                    field.onChange(
                      datasheetPhotometricOptions
                        .map((p) => p.image)
                        .filter((img) =>
                          img === image ? !chosen.includes(img) : chosen.includes(img),
                        ),
                    );
                  if (!datasheetPhotometricOptions.length) {
                    return (
                      <p className="text-sm text-secondary/60">
                        Upload Photometric Images above to choose them here.
                      </p>
                    );
                  }
                  return (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {datasheetPhotometricOptions.map((p, i) => {
                        const on = chosen.includes(p.image);
                        return (
                          <label
                            key={`${p.image}-${i}`}
                            className={`flex cursor-pointer flex-col gap-2 rounded-md border p-2 ${
                              on ? "border-primary ring-1 ring-primary" : "border-secondary/20"
                            }`}
                          >
                            <div className="relative h-20 w-full overflow-hidden rounded bg-white">
                              <Image
                                src={p.image}
                                alt={p.imageAlt || p.name || ""}
                                fill
                                className="object-contain"
                              />
                            </div>
                            <span className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                className="size-4"
                                checked={on}
                                onChange={() => toggle(p.image)}
                              />
                              {p.name || `Photometric ${i + 1}`}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  );
                }}
              />
            </FieldGroup>

            <FieldGroup
              title="Installation Guide"
              focusKey="Installation QR"
              focused={datasheetFocus === "Installation QR"}
              actions={datasheetEye("Installation QR")}
              hint="Used by the QR code on the generated datasheet PDF — the QR only appears when a guide is uploaded here."
            >
              <Controller
                name="datasheet.installationGuide.link"
                control={control}
                render={({ field }) => (
                  <FileUploader
                    value={field.value}
                    onChange={(url, _fileName, size) => {
                      field.onChange(url);
                      setValue("datasheet.installationGuide.size", size);
                    }}
                  />
                )}
              />
              {watch("datasheet.installationGuide.size") ? (
                <span className="text-xs text-description-color">
                  {watch("datasheet.installationGuide.size")}
                </span>
              ) : null}
            </FieldGroup>

              {/* common icons — managed under Products > Master Data > Icons, enabled by default */}
              <FieldGroup
                title="Common Icons"
                focusKey="Common icons"
                focused={datasheetFocus === "Common icons"}
                hint="Managed under Products → Master Data → Icons. Untick to exclude from this family."
                actions={
                  <div className="flex items-center gap-3">
                  <span className="text-xs text-description-color">
                    {commonIcons.filter((ci) => {
                      const entry = watchedCommonIcons?.find(
                        (c) => c.icon === ci._id,
                      );
                      return entry ? entry.enabled : true;
                    }).length}{" "}
                    of {commonIcons.length} enabled
                  </span>
                  {datasheetEye("Common icons")}
                  </div>
                }
              >
                {commonIcons.length === 0 ? (
                  <p className="text-sm text-description-color">
                    No common icons added yet. Add some under Products →
                    Master Data → Icons.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {commonIcons.map((ci) => {
                      const entry = watchedCommonIcons?.find(
                        (c) => c.icon === ci._id,
                      );
                      const enabled = entry ? entry.enabled : true;
                      return (
                        <button
                          key={ci._id}
                          type="button"
                          onClick={() => toggleCommonIcon(ci._id, !enabled)}
                          className={`relative flex items-center justify-center h-14 w-14 rounded-lg border transition-all cursor-pointer ${
                            enabled
                              ? "border-primary ring-1 ring-primary"
                              : "border-secondary/40 opacity-50 hover:opacity-80"
                          }`}
                        >
                          {ci.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ci.image}
                              alt=""
                              className="w-8 h-8 object-contain"
                            />
                          )}
                          {enabled && (
                            <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center h-4 w-4 rounded-full bg-primary text-white">
                              <RiCheckLine size={11} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </FieldGroup>

              {/* product-specific icons, picked from the non-common master list */}
              <FieldGroup
                title="Product Specific Icons"
                focusKey="Specific icons"
                focused={datasheetFocus === "Specific icons"}
                hint="Pick extra icons for this family only."
                actions={
                  <div className="flex items-center gap-3">
                  <span className="text-xs text-description-color">
                    {watchedSpecificIcons?.length ?? 0} of{" "}
                    {nonCommonIcons.length} selected
                  </span>
                  {datasheetEye("Specific icons")}
                  </div>
                }
              >
                {nonCommonIcons.length === 0 ? (
                  <p className="text-sm text-description-color">
                    No non-common icons added yet. Add some under Products →
                    Master Data → Icons.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {nonCommonIcons.map((ci) => {
                      const selected = !!watchedSpecificIcons?.includes(
                        ci._id,
                      );
                      return (
                        <button
                          key={ci._id}
                          type="button"
                          onClick={() => toggleSpecificIcon(ci._id)}
                          className={`relative flex items-center justify-center h-14 w-14 rounded-lg border transition-all cursor-pointer ${
                            selected
                              ? "border-primary ring-1 ring-primary"
                              : "border-secondary/40 opacity-50 hover:opacity-80"
                          }`}
                        >
                          {ci.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ci.image}
                              alt=""
                              className="w-8 h-8 object-contain"
                            />
                          )}
                          {selected && (
                            <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center h-4 w-4 rounded-full bg-primary text-white">
                              <RiCheckLine size={11} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </FieldGroup>
          </div>
          </div>
          <div className="h-full shrink-0 aspect-[210/297]">
            {datasheetOpen && (
              <DatasheetPreview
                source={datasheetSource}
                className="h-full w-full"
                onPick={focusDatasheetField}
              />
            )}
          </div>
          </div>
          </DialogContent>
        </Dialog>

        <AdminPageActions isDirty={isDirty} changes={changes} className="z-50">
          <AdminButton
            variant="outline"
            icon={ArrowLeft}
            onClick={() => router.back()}
          >
            Back
          </AdminButton>
          <AdminSubmitButton saving={isSaving} />
        </AdminPageActions>
      </form>
    </div>
    </AdminLoadable>
  );
}

function EyeToggle({
  shown,
  onToggle,
  shownLabel,
  hiddenLabel,
}: {
  shown: boolean;
  onToggle: () => void;
  shownLabel: string;
  hiddenLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={shown ? shownLabel : hiddenLabel}
      aria-label={shown ? shownLabel : hiddenLabel}
      aria-pressed={shown}
      className="flex items-center justify-center h-9 w-9 shrink-0 rounded-lg border border-secondary/40 bg-white hover:bg-secondary/10 active:scale-95 transition-all cursor-pointer"
    >
      {shown ? (
        <RiEyeLine className="text-green-600" size={18} />
      ) : (
        <RiEyeOffLine className="text-gray-500" size={18} />
      )}
    </button>
  );
}

function ThirdSectionItem({
  control,
  register,
  index,
  onRemove,
}: {
  control: any;
  register: any;
  index: number;
  onRemove: () => void;
}) {
  const subItems = useFieldArray({
    control,
    name: `thirdSection.items.${index}.items`,
  });

  return (
    <div className="border border-secondary/30 rounded-lg p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Input
          {...register(`thirdSection.items.${index}.title`)}
          placeholder="Item Title"
        />
        <Controller
          name={`thirdSection.items.${index}.hideTitle`}
          control={control}
          render={({ field }) => (
            <EyeToggle
              shown={!field.value}
              onToggle={() => field.onChange(!field.value)}
              shownLabel="Title shown on product page — click to hide"
              hiddenLabel="Title hidden on product page — click to show"
            />
          )}
        />
        <button
          type="button"
          onClick={onRemove}
          className={deleteIconBtnClass}
          aria-label="Remove item"
        >
          <RiDeleteBinLine size={18} />
        </button>
      </div>

      <Divider />

      <div className="flex flex-col gap-2">
        {subItems.fields.map((f, j) => (
          <div key={f.id} className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <Input
              {...register(`thirdSection.items.${index}.items.${j}.key`)}
              placeholder="Key"
            />
            <Input
              {...register(`thirdSection.items.${index}.items.${j}.value`)}
              placeholder="Value"
            />
            <button
              type="button"
              onClick={() => subItems.remove(j)}
              className={deleteIconBtnClassSm}
              aria-label="Remove key/value"
            >
              <RiDeleteBinLine size={16} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => subItems.append({ key: "", value: "" })}
          className="flex items-center gap-1.5 text-sm text-primary self-start mt-1 hover:underline cursor-pointer"
        >
          <RiAddLine size={16} />
          Add key/value
        </button>
      </div>
    </div>
  );
}

function FourthSectionTile({
  control,
  register,
  setValue,
  getValues,
  watch,
  index,
  onRemove,
}: {
  control: any;
  register: any;
  setValue: any;
  getValues: any;
  watch: any;
  index: number;
  onRemove: () => void;
}) {
  const itemsArray = useFieldArray({
    control,
    name: `fourthSection.${index}.items`,
  });

  return (
    <div className="border border-secondary/30 rounded-lg p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Input
          {...register(`fourthSection.${index}.title`)}
          placeholder="Tile Title"
        />
        <button
          type="button"
          onClick={onRemove}
          className={deleteIconBtnClass}
          aria-label="Remove tile"
        >
          <RiDeleteBinLine size={18} />
        </button>
      </div>

      <Divider />

      <div className="flex items-center justify-between">
        <Label className="text-sm">Items</Label>
        <button
          type="button"
          onClick={() =>
            itemsArray.append({ title: "", link: "", size: "" })
          }
          className={addIconBtnClass}
          aria-label="Add item"
        >
          <RiAddLine size={18} />
        </button>
      </div>

      <SortableList
        ids={itemsArray.fields.map((f) => f.id)}
        onMove={itemsArray.move}
        className="grid grid-cols-2 gap-4"
      >
        {itemsArray.fields.map((field, j) => (
          <SortableCard key={field.id} id={field.id}>
            {(handle) => (
              <FourthSectionItem
                dragHandle={handle}
                control={control}
                register={register}
                setValue={setValue}
                getValues={getValues}
                watch={watch}
                tileIndex={index}
                itemIndex={j}
                onRemove={() => itemsArray.remove(j)}
              />
            )}
          </SortableCard>
        ))}
      </SortableList>
      {itemsArray.fields.length === 0 && (
        <p className="text-sm text-description-color">
          No items added yet.
        </p>
      )}
    </div>
  );
}

// Resource tiles also carry photometric files (.lbx, .ies, .ldt), which browsers
// report with no MIME type, so match them by extension.
const RESOURCE_ACCEPT: Record<string, string[]> = {
  ...DOCUMENT_ACCEPT,
  "application/octet-stream": [".lbx", ".ies", ".ldt"],
};

function FourthSectionItem({
  dragHandle,
  control,
  register,
  setValue,
  getValues,
  watch,
  tileIndex,
  itemIndex,
  onRemove,
}: {
  dragHandle: React.ReactNode;
  control: any;
  register: any;
  setValue: any;
  getValues: any;
  watch: any;
  tileIndex: number;
  itemIndex: number;
  onRemove: () => void;
}) {
  const path = `fourthSection.${tileIndex}.items.${itemIndex}` as const;
  const size = watch(`${path}.size`);

  return (
    <div className="border border-secondary/30 rounded-lg p-4 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between gap-3">
        {dragHandle}
        <Input
          {...register(`${path}.title`)}
          placeholder="Item Title"
        />
        <button
          type="button"
          onClick={onRemove}
          className={deleteIconBtnClassSm}
          aria-label="Remove item"
        >
          <RiDeleteBinLine size={16} />
        </button>
      </div>

      <Controller
        name={`${path}.link`}
        control={control}
        render={({ field }) => (
          <FileUploader
            value={field.value}
            accept={RESOURCE_ACCEPT}
            onChange={(url, fileName, fileSize) => {
              field.onChange(url);
              setValue(`${path}.size`, fileSize);
              if (!getValues(`${path}.title`)) {
                setValue(`${path}.title`, fileName);
              }
            }}
          />
        )}
      />
      {size ? (
        <span className="text-xs text-description-color">{size}</span>
      ) : null}
    </div>
  );
}