"use client";

import { useEffect, useState } from "react";
import AdminPageActions from "@/app/components/admin/common/AdminPageActions";
import AdminButton from "@/app/components/admin/common/AdminButton";
import AdminLoadable from "@/app/components/admin/common/AdminLoadable";
import { ArrowLeft, Plus, Wand2 } from "lucide-react";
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
  RiDraggable,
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
  lumens: string;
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
  catalogPage: string;
  efficacy: string;
  variants: VariantRow[];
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
    commonConfigurations: { category: string; enabled: boolean }[];
  };
  thirdSection: {
    title: string;
    items: {
      title: string;
      items: { key: string; value: string }[];
    }[];
  };
  fourthSection: {
    title: string;
    items: { title: string; link: string; size: string }[];
  }[];
  datasheet: {
    image: string;
    photometric: string;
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
  catalogPage: "",
  efficacy: "",
  variants: [],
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
    items: [
      {
        title: "Electrical",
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
    photometric: "",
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
}: {
  title: string;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-secondary/60 bg-white">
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
function withGallerySlots(
  images: GalleryImage[],
  showThumb: boolean,
  showHover: boolean,
): GalleryImage[] {
  const show = { thumb: showThumb, hover: showHover };
  const kept = images.filter((img) => !img.source || show[img.source]);
  const missing = (["thumb", "hover"] as const).filter(
    (source) => show[source] && !kept.some((img) => img.source === source),
  );
  return [
    ...missing.map((source) => ({ image: "", imageAlt: "", source })),
    ...kept,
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
  const sensors = useSensors(useSensor(PointerSensor));
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onMove(from, to);
  };

  return (
    <DndContext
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
  const [isSaving, setIsSaving] = useState(false);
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
  const thumbImage = watch("thumbImage");
  const hoverImage = watch("hoverImage");
  useEffect(() => {
    const current = getValues("images");
    const next = withGallerySlots(
      current,
      showThumbInGallery,
      showHoverInGallery,
    );
    if (next.length !== current.length) imagesArray.replace(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showThumbInGallery, showHoverInGallery]);
  const resolveCategory = async () => {
    const res = await fetch("/api/admin/products/category");
    const all = await res.json();
    const found = all.find((c: any) => c.slug === params.category);
    if (found) {
      setCategoryId(found._id);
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
        catalogPage: toFormString(data.catalogPage),
        efficacy: toFormString(data.efficacy),
        variants: (data.variants ?? []).map((v: Partial<Record<keyof VariantRow, string | number>>) => ({
          code: v.code ?? "",
          label: v.label ?? "",
          wattage: toFormString(v.wattage),
          dimensions: v.dimensions ?? "",
          lumens: toFormString(v.lumens),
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
          data.showThumbInGallery ?? true,
          data.showHoverInGallery ?? true,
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
          })),
        },
        thirdSection: {
          title: data.thirdSection?.title ?? "",
          items:
            data.thirdSection?.items?.length > 0
              ? data.thirdSection.items
              : defaultValues.thirdSection.items,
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
          photometric: data.datasheet?.photometric ?? "",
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
    resolveCategory();
    fetchConfigCategories();
    fetchCommonSpecs();
    fetchIcons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.category]);

  useEffect(() => {
    if (!isNew) fetchProduct().finally(() => setLoading(false));
    else markClean();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const onSubmit = async (formData: ProductForm) => {
    setIsSaving(true);
    try {
      const payload = {
        ...formData,
        catalogPage: toNumberOrNull(formData.catalogPage),
        efficacy: toNumberOrNull(formData.efficacy),
        variants: formData.variants.map((v) => ({
          code: v.code.trim(),
          label: v.label.trim(),
          wattage: toNumberOrNull(v.wattage),
          dimensions: v.dimensions.trim(),
          lumens: toNumberOrNull(v.lumens),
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
              return { category: cc._id, enabled: found ? found.enabled : true };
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
          // drop a pick whose photometric image was since removed
          photometric: formData.photometrics.some(
            (p) => p.image && p.image === formData.datasheet.photometric,
          )
            ? formData.datasheet.photometric
            : "",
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
  const commonIcons = allIcons.filter((i) => i.isCommon);
  const nonCommonIcons = allIcons.filter((i) => !i.isCommon);

  const watchedConfigurations = watch("secondSection.configurations");
  const slotLabels: string[] = [];
  let slotCount = 0;
  let hasSizeSuffix = false;
  (watchedConfigurations ?? []).forEach((c, idx) => {
    const title =
      configCategories.find((cc) => cc._id === c?.category)?.title ?? "";
    if (c?.inCode === false) slotLabels[idx] = "";
    else if (slugify(title) === "size") {
      slotLabels[idx] = "/size";
      hasSizeSuffix = true;
    } else slotLabels[idx] = `X${++slotCount}`;
  });
  const codeTemplate =
    [
      `BR-${watch("productCode") || "XXX"}`,
      ...slotLabels.filter((s) => s.startsWith("X")),
    ].join("-") + (hasSizeSuffix ? "/size" : "");
  const watchedCommonSpecs = watch("specs.common");
  const watchedCommonIcons = watch("datasheet.icons.common");
  const watchedPhotometrics = watch("photometrics");
  const datasheetPhotometricOptions = (watchedPhotometrics ?? []).filter(
    (p) => p.image,
  );
  const watchedSpecificIcons = watch("datasheet.icons.specific");
  const watchedCommonConfigurations = watch(
    "secondSection.commonConfigurations",
  );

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

  const toggleCommonConfiguration = (categoryId: string, enabled: boolean) => {
    const current = getValues("secondSection.commonConfigurations") ?? [];
    const idx = current.findIndex((c) => c.category === categoryId);
    if (idx === -1) {
      setValue("secondSection.commonConfigurations", [
        ...current,
        { category: categoryId, enabled },
      ]);
    } else {
      const next = [...current];
      next[idx] = { ...next[idx], enabled };
      setValue("secondSection.commonConfigurations", next);
    }
  };

  return (
    <AdminLoadable loading={loading}>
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
                  {watch("productCode") || "XXX"} …). Ref. lm/W is the
                  client&apos;s efficacy at CRI 80 / 3000K and calculates
                  lumens for every luminaire row.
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
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-2">
                  <Label className="font-bold">Code Prefix</Label>
                  <Input {...register("productCode")} placeholder="e.g. SPI" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="font-bold">Catalogue Page</Label>
                  <Input
                    {...register("catalogPage")}
                    inputMode="numeric"
                    placeholder="e.g. 70"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="font-bold">Ref. lm/W</Label>
                  <Input
                    {...register("efficacy")}
                    inputMode="decimal"
                    placeholder="CRI 80 · 3000K"
                  />
                </div>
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
                <div className="flex items-center gap-2">
                  <Controller
                    name="showThumbInGallery"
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
                  <Label className="text-trim">Show in product images</Label>
                </div>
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
                <Input
                  {...register("hoverImageAlt")}
                  placeholder="Hover Image Alt"
                />
                <div className="flex items-center gap-2">
                  <Controller
                    name="showHoverInGallery"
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
                  <Label className="text-trim">Show in product images</Label>
                </div>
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
              hint="Product gallery. Drag to reorder."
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
                ids={imagesArray.fields.map((f) => f.id)}
                onMove={imagesArray.move}
                className="grid grid-cols-4 gap-4"
              >
                {imagesArray.fields.map((field, i) =>
                  field.source ? (
                    <SortableCard
                      key={field.id}
                      id={field.id}
                      className="flex flex-col gap-2 p-2 rounded-lg border border-dashed border-secondary/60 bg-secondary/5"
                    >
                      {(handle) => (
                        <>
                          <div className="flex items-center gap-2">
                            {handle}
                            <span className="text-sm font-bold">
                              {field.source === "thumb"
                                ? "Thumb Image"
                                : "Hover Image"}
                            </span>
                          </div>
                          <div className="relative aspect-square w-full overflow-hidden rounded-md bg-white">
                            <Image
                              src={
                                (field.source === "thumb"
                                  ? thumbImage
                                  : hoverImage) ||
                                "/assets/images/placeholder.png"
                              }
                              alt=""
                              fill
                              className="object-contain"
                            />
                          </div>
                          <p className="text-xs text-description-color">
                            Untick &quot;Show in product images&quot; above to
                            remove.
                          </p>
                        </>
                      )}
                    </SortableCard>
                  ) : (
                    <SortableCard
                      key={field.id}
                      id={field.id}
                      className="flex flex-col gap-2 p-2 rounded-lg border border-secondary/20"
                    >
                      {(handle) => (
                        <>
                          {handle}
                          <Controller
                            name={`images.${i}.image`}
                            control={control}
                            render={({ field }) => (
                              <ImageUploader
                                value={field.value}
                                onChange={field.onChange}
                              />
                            )}
                          />
                          <Input
                            {...register(`images.${i}.imageAlt`)}
                            placeholder="Image Alt"
                          />
                          <button
                            type="button"
                            onClick={() => imagesArray.remove(i)}
                            className="flex items-center justify-center gap-1 text-xs rounded-md py-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <RiDeleteBinLine size={14} />
                            Remove
                          </button>
                        </>
                      )}
                    </SortableCard>
                  ),
                )}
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
              hint="Includes the category and every one of its current options; the first option is the default. Untick to exclude it from this family."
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
                    return (
                      <button
                        key={cc._id}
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
                        {cc.inCode === false && (
                          <span className="text-[11px] opacity-70">
                            (not in code)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </FieldGroup>

            <FieldGroup
              title="Parameters"
              hint="Drag to reorder. The order sets the code slots X1, X2 … on the product page."
              actions={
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
              }
            >

              <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-3 flex flex-col gap-1">
                <span className="text-xs text-description-color">
                  Code template (as in the client&apos;s Code Legend)
                </span>
                <span className="font-mono text-sm">
                  {codeTemplate}
                </span>
                <span className="text-xs text-description-color">
                  Parameters marked &quot;In code&quot; fill slots X1, X2 … in
                  order. Others (e.g. IP) stay selectable but only change the
                  description. Size is printed as a suffix (/O1, /H400).
                  Common parameters (CRI, Control Type) are added
                  automatically and are not part of the code.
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
                    {(handle) => (
                    <>
                    <div className="flex items-center justify-between gap-3">
                      {handle}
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
                      <label className="flex items-center gap-2 shrink-0 cursor-pointer text-sm">
                        <Controller
                          name={`secondSection.configurations.${i}.inCode`}
                          control={control}
                          render={({ field }) => (
                            <input
                              type="checkbox"
                              className="size-4"
                              checked={field.value !== false}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          )}
                        />
                        In code
                      </label>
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
          <Label main>Luminaires (Variants)</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup
              title="Luminaires"
              hint="One row per luminaire on the client's Luminaires sheet. Leave lumens empty to calculate wattage × Ref. lm/W. Rows show as the Variants table on the product page."
              actions={
              <AdminButton
                icon={Plus}
                onClick={() =>
                  variantsArray.append({
                    code: "",
                    label: "",
                    wattage: "",
                    dimensions: "",
                    lumens: "",
                  })
                }
              >
                Add Luminaire
              </AdminButton>
              }
            >
            {variantsArray.fields.length > 0 && (
              <div className="grid grid-cols-[1.4fr_1.4fr_0.6fr_1.6fr_0.8fr_auto] gap-2 text-xs font-bold text-description-color">
                <span>Code</span>
                <span>Variant</span>
                <span>W</span>
                <span>Dimensions</span>
                <span>Lumens</span>
                <span className="w-9" />
              </div>
            )}
            {variantsArray.fields.map((field, i) => {
              const w = toNumberOrNull(watch(`variants.${i}.wattage`));
              const eff = toNumberOrNull(watch("efficacy"));
              const calc = w && eff ? Math.round((w * eff) / 10) * 10 : null;
              return (
                <div
                  key={field.id}
                  className="grid grid-cols-[1.4fr_1.4fr_0.6fr_1.6fr_0.8fr_auto] gap-2 items-center"
                >
                  <Input {...register(`variants.${i}.code`)} placeholder="BR-SPI 10 R S X X X X" />
                  <Input {...register(`variants.${i}.label`)} placeholder="10W" />
                  <Input {...register(`variants.${i}.wattage`)} inputMode="decimal" placeholder="10" />
                  <Input {...register(`variants.${i}.dimensions`)} placeholder="D 75 × H 100 mm" />
                  <Input
                    {...register(`variants.${i}.lumens`)}
                    inputMode="numeric"
                    placeholder={calc ? `${calc} (auto)` : "auto"}
                  />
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
                    sectionItemsArray.append({ title: "", items: [] })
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
        <AdminItemContainer>
          <Label main>Datasheet</Label>
          <div className="p-6 flex flex-col gap-5">
            <FieldGroup title="Datasheet Image">
              <Controller
                name="datasheet.image"
                control={control}
                render={({ field }) => (
                  <ImageUploader value={field.value} onChange={field.onChange} />
                )}
              />
            </FieldGroup>

            <FieldGroup
              title="Photometric"
              hint="Shown under the specifications on the generated datasheet PDF. Choose from this product's Photometric Images above."
            >
              <Controller
                name="datasheet.photometric"
                control={control}
                render={({ field }) => {
                  const selected = datasheetPhotometricOptions.find(
                    (p) => p.image === field.value,
                  );
                  return (
                    <div className="flex items-start gap-4">
                      <Select
                        value={selected ? field.value : NO_DEFAULT_OPTION}
                        onValueChange={(val) =>
                          field.onChange(val === NO_DEFAULT_OPTION ? "" : val)
                        }
                      >
                        <SelectTrigger className="cursor-pointer w-full max-w-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem
                            className="cursor-pointer"
                            value={NO_DEFAULT_OPTION}
                          >
                            No photometric on datasheet
                          </SelectItem>
                          {datasheetPhotometricOptions.map((p, i) => (
                            <SelectItem
                              className="cursor-pointer"
                              key={`${p.image}-${i}`}
                              value={p.image}
                            >
                              {p.name || `Photometric ${i + 1}`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selected ? (
                        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md border border-secondary/20 bg-white">
                          <Image
                            src={selected.image}
                            alt={selected.imageAlt || selected.name || ""}
                            fill
                            className="object-contain"
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                }}
              />
            </FieldGroup>

            <FieldGroup
              title="Installation Guide"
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
                hint="Managed under Products → Master Data → Icons. Untick to exclude from this family."
                actions={
                  <span className="text-xs text-description-color">
                    {commonIcons.filter((ci) => {
                      const entry = watchedCommonIcons?.find(
                        (c) => c.icon === ci._id,
                      );
                      return entry ? entry.enabled : true;
                    }).length}{" "}
                    of {commonIcons.length} enabled
                  </span>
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
                hint="Pick extra icons for this family only."
                actions={
                  <span className="text-xs text-description-color">
                    {watchedSpecificIcons?.length ?? 0} of{" "}
                    {nonCommonIcons.length} selected
                  </span>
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
        </AdminItemContainer>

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