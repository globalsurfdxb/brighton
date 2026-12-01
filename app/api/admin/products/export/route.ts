import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { ConfigCategory, ConfigOption, Icon, Product } from "@/app/models/product";
import { verifyAdmin } from "@/lib/verifyAdmin";
import { slugify } from "@/lib/utils/slugify";
import {
  CELL_COLUMN,
  CSV_COLUMNS,
  productToCells,
  toCsv,
  type CommonRefs,
} from "@/lib/productCsv";

// multi-value cells put one entry per line (Excel wraps them inside the cell)
function productRow(p: any, origin: string, refs: CommonRefs): string[] {
  const cells = productToCells(p, refs);
  const byColumn = new Map<string, string>(
    (Object.keys(CELL_COLUMN) as (keyof typeof cells)[]).map((key) => [
      CELL_COLUMN[key],
      cells[key],
    ]),
  );
  byColumn.set(
    "Product URL",
    `${origin}/v2/lighting/${p.slug || slugify(p.title ?? "")}`,
  );
  return CSV_COLUMNS.map((col) => byColumn.get(col) ?? "");
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdmin(req))) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { ids } = await req.json();
  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ message: "No families selected" }, { status: 400 });
  }

  await connectDB();
  const [allConfigs, allOptions, commonIcons] = await Promise.all([
    ConfigCategory.find().sort({ order: 1, _id: 1 }).lean<any[]>(),
    ConfigOption.find().lean<any[]>(),
    Icon.find({ isCommon: true }).sort({ _id: -1 }).lean<any[]>(),
  ]);
  const commonConfigs = allConfigs.filter((c) => c.isCommon);
  const configById = new Map(allConfigs.map((c) => [String(c._id), c]));
  const optionById = new Map(allOptions.map((o) => [String(o._id), o]));
  const resolve = (map: Map<string, any>) => (ref: any) =>
    ref && typeof ref === "object" && "title" in ref
      ? ref
      : ref && typeof ref === "object" && "code" in ref
        ? ref
        : map.get(String(ref?._id ?? ref));
  const products = await Product.find({ _id: { $in: ids } })
    .populate("category")
    .populate("subCategory")
    .populate("specs.common.spec")
    .populate("secondSection.configurations.category")
    .populate("secondSection.configurations.options")
    .populate("secondSection.configurations.defaultOption")
    .populate("datasheet.icons.specific")
    .lean();

  // keep the order the admin saw in the list
  const byId = new Map(products.map((p: any) => [String(p._id), p]));
  const rows = ids
    .map((id: string) => byId.get(id))
    .filter(Boolean)
    .map((p: any) =>
      productRow(p, req.nextUrl.origin, {
        commonConfigs,
        commonIcons,
        configCategory: resolve(configById),
        configOption: resolve(optionById),
      }),
    );

  return new NextResponse(toCsv([[...CSV_COLUMNS], ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="families-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
